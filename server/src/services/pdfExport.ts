// ============================================================
// PDF Export Service
// ------------------------------------------------------------
// Strategy-based abstraction for turning a GeneratedDocument
// (or raw text content) into a PDF buffer. The service boundary
// stays stable even when the underlying renderer changes:
//
//   - Today: pdfkit text renderer (the same logic as routes/pdf.ts)
//   - Tomorrow: branded templates, HTML-to-PDF, cloud rendering
//
// Callers go through exportDocumentToPDF() and never touch
// pdfkit directly. Swapping strategies is a one-line change.
// ============================================================

import PDFDocument from "pdfkit";
import type {
  DocumentType,
  GeneratedDocument,
  UUID,
} from "../domain/types";

// ------------------------------------------------------------
// Public types
// ------------------------------------------------------------

export type PdfExportOptions = {
  title?: string;
  author?: string;
  language?: "de" | "en";
  pageSize?: "A4" | "Letter";
  includeFooter?: boolean;
  brandLine?: string;
};

export type PdfExportResult = {
  buffer: Buffer;
  byteLength: number;
  filename: string;
  mimeType: "application/pdf";
  documentId?: UUID;
  documentType?: DocumentType;
};

// Strategy contract — every concrete renderer implements this.
export interface PdfExportStrategy {
  name: string;
  renderTextContent(
    title: string,
    content: string,
    options: PdfExportOptions
  ): Promise<Buffer>;
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

function safeFilename(raw: string, ext: string = "pdf"): string {
  const base = raw
    .replace(/[^a-z0-9_\- ]/gi, "")
    .trim()
    .replace(/\s+/g, "_");
  return `${base || "dokument"}.${ext}`;
}

export function defaultFilenameForType(type: DocumentType): string {
  switch (type) {
    case "cv":
      return "Lebenslauf.pdf";
    case "cover_letter":
      return "Anschreiben.pdf";
    case "interview_prep":
      return "Interview_Vorbereitung.pdf";
    case "strategy":
      return "Bewerbungsstrategie.pdf";
    case "summary":
      return "Bewerbungsuebersicht.pdf";
    case "follow_up":
      return "Follow_Up.pdf";
    case "questions":
      return "Rueckfragen.pdf";
    default:
      return "Dokument.pdf";
  }
}

export function defaultTitleForType(type: DocumentType): string {
  switch (type) {
    case "cv":
      return "Lebenslauf";
    case "cover_letter":
      return "Anschreiben";
    case "interview_prep":
      return "Interview Vorbereitung";
    case "strategy":
      return "Bewerbungsstrategie";
    case "summary":
      return "Bewerbungs\u00FCbersicht";
    case "follow_up":
      return "Follow-Up";
    case "questions":
      return "R\u00FCckfragen im Interview";
    default:
      return "Nina Dokument";
  }
}

// ------------------------------------------------------------
// Default strategy — pdfkit text renderer
// Mirrors routes/pdf.ts formatting so output stays consistent.
// ------------------------------------------------------------

class PdfKitTextStrategy implements PdfExportStrategy {
  name = "pdfkit-text-v1";

  renderTextContent(
    title: string,
    content: string,
    options: PdfExportOptions
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: options.pageSize || "A4",
          margin: 50,
          info: {
            Title: title || "Nina Dokument",
            Author: options.author || "Nina by Paycheck",
          },
        });

        const chunks: Buffer[] = [];
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", (err) => reject(err));

        // Brand line
        const brand = options.brandLine || "NINA \u2014 PAYCHECK";
        doc.fontSize(10).fillColor("#8ca0cc").text(brand, { align: "right" });
        doc.moveDown(0.5);

        // Title
        if (title) {
          doc.fontSize(18).fillColor("#1a1a2e").text(title);
          doc.moveDown(0.8);
        }

        // Body
        const lines = content.split("\n");
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) {
            doc.moveDown(0.4);
            continue;
          }
          if (
            trimmed === trimmed.toUpperCase() &&
            trimmed.length > 2 &&
            !trimmed.startsWith("-") &&
            !trimmed.startsWith(">")
          ) {
            doc.moveDown(0.3);
            doc.fontSize(11).fillColor("#4a6fa5").text(trimmed);
            doc.moveDown(0.2);
          } else if (trimmed.startsWith("- ") || trimmed.startsWith("\u2022 ")) {
            doc.fontSize(10).fillColor("#333").text(`  ${trimmed}`, { indent: 10 });
          } else if (/^\d+\./.test(trimmed)) {
            doc.moveDown(0.2);
            doc.fontSize(10).fillColor("#333").text(trimmed, { indent: 5 });
          } else {
            doc.fontSize(10).fillColor("#333").text(trimmed);
          }
        }

        // Footer
        if (options.includeFooter !== false) {
          doc.moveDown(2);
          const lang = options.language || "de";
          const stamp =
            lang === "de"
              ? `Generiert von Nina \u2014 ${new Date().toLocaleDateString("de-DE")}`
              : `Generated by Nina \u2014 ${new Date().toLocaleDateString("en-US")}`;
          doc.fontSize(8).fillColor("#aaa").text(stamp, { align: "center" });
        }

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}

// ------------------------------------------------------------
// Strategy registry — pluggable
// ------------------------------------------------------------

const strategies = new Map<string, PdfExportStrategy>();
let activeStrategyName: string = "pdfkit-text-v1";

registerStrategy(new PdfKitTextStrategy());

export function registerStrategy(strategy: PdfExportStrategy) {
  strategies.set(strategy.name, strategy);
}

export function setActiveStrategy(name: string) {
  if (!strategies.has(name)) {
    throw new Error(`PDF strategy not registered: ${name}`);
  }
  activeStrategyName = name;
}

export function getActiveStrategy(): PdfExportStrategy {
  const strategy = strategies.get(activeStrategyName);
  if (!strategy) {
    throw new Error(`Active PDF strategy missing: ${activeStrategyName}`);
  }
  return strategy;
}

export function listStrategies(): string[] {
  return Array.from(strategies.keys());
}

// ------------------------------------------------------------
// Public API — callers go through these only
// ------------------------------------------------------------

/**
 * Export a raw text block to PDF. Used by callers that don't
 * have a full GeneratedDocument (e.g. ad-hoc download routes).
 */
export async function exportTextToPDF(
  title: string,
  content: string,
  options: PdfExportOptions = {}
): Promise<PdfExportResult> {
  const strategy = getActiveStrategy();
  const buffer = await strategy.renderTextContent(title, content, options);
  return {
    buffer,
    byteLength: buffer.byteLength,
    filename: safeFilename(title),
    mimeType: "application/pdf",
  };
}

/**
 * Export a GeneratedDocument to PDF. Used by the email-send
 * flow to turn attachment refs into real PDF buffers, and by
 * any endpoint that delivers a downloadable document.
 */
export async function exportDocumentToPDF(
  doc: GeneratedDocument,
  options: PdfExportOptions = {}
): Promise<PdfExportResult> {
  const strategy = getActiveStrategy();
  const title = options.title || defaultTitleForType(doc.type);
  const buffer = await strategy.renderTextContent(title, doc.content, options);
  return {
    buffer,
    byteLength: buffer.byteLength,
    filename: defaultFilenameForType(doc.type),
    mimeType: "application/pdf",
    documentId: doc.id,
    documentType: doc.type,
  };
}
