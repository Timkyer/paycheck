import { Router, Request, Response } from "express";
import OpenAI from "openai";

const router = Router();

// ----------------------------------------------------------------
// PDF text extraction — completely safe, never throws
// ----------------------------------------------------------------
async function tryPdfParse(base64: string): Promise<string> {
  try {
    let buffer: Buffer;
    try {
      buffer = Buffer.from(base64, "base64");
    } catch (e: any) {
      console.log("[PARSE] pdf-parse: base64 decode failed:", e?.message);
      return "";
    }

    console.log("[PARSE] pdf-parse: buffer size =", buffer.length);

    let PDFParse: any;
    try {
      const mod = await import("pdf-parse");
      PDFParse = (mod as any).PDFParse;
      if (!PDFParse) {
        console.log("[PARSE] pdf-parse: PDFParse class not found. Keys:", Object.keys(mod));
        return "";
      }
    } catch (e: any) {
      console.log("[PARSE] pdf-parse: import failed:", e?.message);
      return "";
    }

    let result: any;
    try {
      const parser = new PDFParse(new Uint8Array(buffer));
      result = await parser.getText();
    } catch (e: any) {
      console.log("[PARSE] pdf-parse: getText failed:", e?.message);
      return "";
    }

    const raw = typeof result === "string" ? result : result?.text || "";
    const text = raw.replace(/--\s*\d+\s*of\s*\d+\s*--/g, "").trim();
    console.log("[PARSE] pdf-parse: extracted", text.length, "chars");
    return text;
  } catch (e: any) {
    console.log("[PARSE] pdf-parse: unexpected error:", e?.message);
    return "";
  }
}

// ----------------------------------------------------------------
// Vision OCR — completely safe, never throws
// ----------------------------------------------------------------
async function tryVisionOCR(base64: string, mimeType: string): Promise<string> {
  try {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      console.log("[PARSE] vision: no OPENAI_API_KEY, skipping");
      return "";
    }

    const openai = new OpenAI({ apiKey: key });
    const model = process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";
    const mime = mimeType === "application/pdf" ? "image/png" : mimeType || "image/png";

    console.log("[PARSE] vision: calling", model, "with mime", mime);

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content: "Du bist ein OCR-System. Extrahiere den gesamten Text aus dem Bild. Gib NUR den Text zur\u00FCck. Keine Beschreibung. Behalte Abschnitte und Zeilenumbr\u00FCche bei.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Extrahiere den kompletten Text." },
            { type: "image_url", image_url: { url: `data:${mime};base64,${base64}`, detail: "high" } },
          ],
        },
      ],
      max_tokens: 4000,
      temperature: 0.1,
    });

    const text = (completion.choices?.[0]?.message?.content || "").trim();
    console.log("[PARSE] vision: extracted", text.length, "chars");
    return text;
  } catch (e: any) {
    console.log("[PARSE] vision: error:", e?.message);
    return "";
  }
}

// ----------------------------------------------------------------
// Text cleanup + quality check
// ----------------------------------------------------------------
function clean(raw: string): string {
  try {
    let out = raw;
    out = out.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, " ");
    out = out.replace(/ {3,}/g, " ");
    out = out.replace(/(\n\s*){3,}/g, "\n\n");
    return out.trim();
  } catch {
    return raw.trim();
  }
}

function isUsable(text: string): boolean {
  if (!text || text.length < 40) return false;
  try {
    const printable = text.replace(/[^\x20-\x7E\u00A0-\uFFFF]/g, "").length;
    if (printable / text.length < 0.6) return false;
    if (/(%PDF-|endobj|endstream|\/Type\s*\/|\/Font\s)/i.test(text.slice(0, 500))) return false;
  } catch {
    return text.length >= 40;
  }
  return true;
}

// ----------------------------------------------------------------
// Route — every step wrapped, never crashes
// ----------------------------------------------------------------
router.post("/document", async (req: Request, res: Response) => {
  const tried: string[] = [];
  let text = "";
  let method = "none";
  let imageBase64: string | undefined;

  try {
    const body = req.body || {};
    const base64: string = typeof body.base64 === "string" ? body.base64 : "";
    const mimeType: string = typeof body.mimeType === "string" ? body.mimeType.toLowerCase() : "";
    const filename: string = typeof body.filename === "string" ? body.filename.toLowerCase() : "";

    console.log("[PARSE] === upload: file=" + filename + " mime=" + mimeType + " base64len=" + base64.length + " ===");

    if (!base64 || base64.length < 10) {
      console.log("[PARSE] REJECTED: no base64 data");
      return res.json({ success: false, text: "", method: "none", error: "Keine Datei empfangen." });
    }

    const isPdf = mimeType === "application/pdf" || filename.endsWith(".pdf");
    const isImage = mimeType.startsWith("image/") || /\.(jpg|jpeg|png|webp|bmp|tiff?)$/.test(filename);

    if (isImage) imageBase64 = base64;

    // ---- PDF ----
    if (isPdf) {
      // Step 1: try text extraction
      tried.push("pdf-parse");
      const pdfText = clean(await tryPdfParse(base64));
      if (isUsable(pdfText)) {
        text = pdfText;
        method = "pdf-parse";
        console.log("[PARSE] pdf-parse SUCCESS:", text.length, "chars");
      } else {
        console.log("[PARSE] pdf-parse: not usable (" + pdfText.length + " chars), trying OCR...");
      }

      // Step 2: OCR fallback
      if (!text) {
        tried.push("vision-ocr");
        const ocrText = clean(await tryVisionOCR(base64, mimeType));
        if (isUsable(ocrText)) {
          text = ocrText;
          method = "vision-ocr";
          console.log("[PARSE] vision-ocr SUCCESS:", text.length, "chars");
        } else {
          console.log("[PARSE] vision-ocr: not usable (" + ocrText.length + " chars)");
        }
      }
    }
    // ---- Image ----
    else if (isImage) {
      tried.push("vision-ocr");
      const ocrText = clean(await tryVisionOCR(base64, mimeType || "image/png"));
      if (isUsable(ocrText)) {
        text = ocrText;
        method = "vision-ocr";
        console.log("[PARSE] vision-ocr SUCCESS:", text.length, "chars");
      } else {
        console.log("[PARSE] vision-ocr: not usable (" + ocrText.length + " chars)");
      }
    }
    // ---- Text file ----
    else {
      tried.push("text-decode");
      try {
        const buf = Buffer.from(base64, "base64");
        text = clean(buf.toString("utf-8"));
        method = "text-decode";
        console.log("[PARSE] text-decode:", text.length, "chars");
      } catch (e: any) {
        console.log("[PARSE] text-decode failed:", e?.message);
      }
    }

    console.log("[PARSE] === RESULT: method=" + method + " tried=[" + tried.join(",") + "] chars=" + text.length + " usable=" + isUsable(text) + " ===");

    if (!isUsable(text)) {
      return res.json({
        success: false,
        text: "",
        method,
        tried,
        reason: "no_text_found",
        error: "Konnte keinen lesbaren Text extrahieren.",
      });
    }

    return res.json({
      success: true,
      text,
      method,
      tried,
      ...(imageBase64 ? { imageBase64, imageMime: mimeType } : {}),
    });
  } catch (e: any) {
    // This should never be reached because every inner step is wrapped.
    // But if it is, return a safe JSON response — never crash.
    console.error("[PARSE] OUTER CATCH:", e?.message, e?.stack?.slice(0, 300));
    return res.json({
      success: false,
      text: "",
      method,
      tried,
      reason: "crash",
      error: "Parsing fehlgeschlagen: " + (e?.message || "unbekannt"),
    });
  }
});

router.get("/health", async (_req: Request, res: Response) => {
  let pdfOk = false;
  try {
    const mod = await import("pdf-parse");
    pdfOk = typeof (mod as any).PDFParse === "function";
  } catch { /* */ }

  res.json({
    success: true,
    pdfParseAvailable: pdfOk,
    openaiConfigured: !!process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini",
  });
});

export default router;
