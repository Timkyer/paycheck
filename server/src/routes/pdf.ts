import { Router, Request, Response } from "express";
import PDFDocument from "pdfkit";

const router = Router();

// POST /api/pdf/generate — generate PDF from text content
router.post("/generate", async (req: Request, res: Response) => {
  try {
    const { title, content, type } = req.body;
    if (!content) return res.status(400).json({ success: false, error: "Content required" });

    const doc = new PDFDocument({
      size: "A4",
      margin: 50,
      info: {
        Title: title || "Nina Dokument",
        Author: "Nina by Paycheck",
      },
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${(type || "dokument").replace(/[^a-z0-9]/gi, "_")}.pdf"`);

    doc.pipe(res);

    // Header
    doc.fontSize(10).fillColor("#8ca0cc").text("NINA — PAYCHECK", { align: "right" });
    doc.moveDown(0.5);

    // Title
    if (title) {
      doc.fontSize(18).fillColor("#1a1a2e").text(title);
      doc.moveDown(0.8);
    }

    // Content — split by newlines for proper formatting
    const lines = content.split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        doc.moveDown(0.4);
        continue;
      }

      // Section headers (ALL CAPS lines)
      if (trimmed === trimmed.toUpperCase() && trimmed.length > 2 && !trimmed.startsWith("-") && !trimmed.startsWith(">")) {
        doc.moveDown(0.3);
        doc.fontSize(11).fillColor("#4a6fa5").text(trimmed);
        doc.moveDown(0.2);
      }
      // Bullet points
      else if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
        doc.fontSize(10).fillColor("#333").text(`  ${trimmed}`, { indent: 10 });
      }
      // Numbered items
      else if (/^\d+\./.test(trimmed)) {
        doc.moveDown(0.2);
        doc.fontSize(10).fillColor("#333").text(trimmed, { indent: 5 });
      }
      // Normal text
      else {
        doc.fontSize(10).fillColor("#333").text(trimmed);
      }
    }

    // Footer
    doc.moveDown(2);
    doc.fontSize(8).fillColor("#aaa").text(`Generiert von Nina — ${new Date().toLocaleDateString("de-DE")}`, { align: "center" });

    doc.end();
  } catch (err: any) {
    console.error("PDF generation error:", err?.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: "PDF generation failed" });
    }
  }
});

export default router;
