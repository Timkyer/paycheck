// ============================================================
// PDF routes — thin HTTP layer over services/pdfExport.
// All rendering logic lives in the service; this file only
// handles request validation and response streaming.
// ============================================================

import { Router, Request, Response } from "express";
import { exportTextToPDF } from "../services/pdfExport";

const router = Router();

// POST /api/pdf/generate — ad-hoc text-to-PDF
router.post("/generate", async (req: Request, res: Response) => {
  try {
    const { title, content, type } = req.body || {};
    if (!content || typeof content !== "string") {
      return res.status(400).json({ success: false, error: "Content required" });
    }

    const result = await exportTextToPDF(title || "Nina Dokument", content, {
      language: "de",
    });

    const safeType = String(type || "dokument").replace(/[^a-z0-9]/gi, "_");
    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${safeType}.pdf"`);
    res.setHeader("Content-Length", String(result.byteLength));
    return res.end(result.buffer);
  } catch (err: any) {
    console.error("PDF generation error:", err?.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: "PDF generation failed" });
    }
  }
});

export default router;
