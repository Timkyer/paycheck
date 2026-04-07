// ============================================================
// Applications API
// ------------------------------------------------------------
// Full application lifecycle: create → generate documents →
// prepare email → send email — with strict status tracking
// and explicit user confirmation required for sending.
//
// Endpoints (mounted under /api/applications):
//   POST   /                            create application
//   GET    /:id                         fetch application
//   GET    /user/:userId                list applications for user
//   POST   /:id/generate-document       generate & persist a document
//   POST   /:id/update-document         apply a rewrite/edit (explicit)
//   GET    /:id/documents               list documents for application
//   POST   /:id/prepare-email           build preview-ready EmailDraft
//   POST   /:id/send-email              send after user confirmation
// ============================================================

import { Router, Request, Response } from "express";
import OpenAI from "openai";
import {
  createApplication,
  getApplicationById,
  listApplicationsForUser,
  updateApplicationStatus,
  saveGeneratedDocument,
  listDocumentsForApplication,
  saveEmailDraft,
  getEmailDraftById,
  updateEmailDraftStatus,
} from "../repositories/applications";
import type {
  DocumentType,
  EmailAttachmentRef,
  Job,
  UserProfile,
} from "../domain/types";

const router = Router();

// ------------------------------------------------------------
// Shared OpenAI helper (mirrors routes/generate.ts)
// ------------------------------------------------------------

function getOpenAI() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

async function runGPT(systemPrompt: string, userPrompt: string): Promise<string> {
  const openai = getOpenAI();
  if (!openai) return "";
  try {
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.6,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });
    return completion.choices?.[0]?.message?.content?.trim() || "";
  } catch (e: any) {
    console.error("applications GPT error:", e?.message);
    return "";
  }
}

function buildProfileBlock(profile: UserProfile): string {
  const parts: string[] = [];
  if (profile.name) parts.push(`Name: ${profile.name}`);
  if (profile.location) parts.push(`Ort: ${profile.location}`);
  if (profile.goal?.length) parts.push(`Richtung: ${profile.goal.join(", ")}`);
  if (profile.likes?.length) parts.push(`St\u00E4rken: ${profile.likes.join(", ")}`);
  if (profile.background?.length) parts.push(`Hintergrund: ${profile.background.join(", ")}`);
  if (profile.workStyle?.length) parts.push(`Arbeitsstil: ${profile.workStyle.join(", ")}`);
  if (profile.constraints?.length) parts.push(`Rahmen: ${profile.constraints.join(", ")}`);
  return parts.join("\n") || "Profil unvollst\u00E4ndig";
}

function buildJobBlock(job?: Job): string {
  if (!job) return "Kein aktiver Job ausgew\u00E4hlt.";
  const parts: string[] = [];
  parts.push(`Titel: ${job.title}`);
  if (job.company) parts.push(`Unternehmen: ${job.company}`);
  if (job.location) parts.push(`Ort: ${job.location}`);
  if (job.salary) parts.push(`Verg\u00FCtung: ${job.salary}`);
  if (job.description) parts.push(`Beschreibung: ${job.description.slice(0, 500)}`);
  return parts.join("\n");
}

// ------------------------------------------------------------
// Document generation prompts
// ------------------------------------------------------------

const DOC_SYSTEM_PROMPTS: Record<DocumentType, string> = {
  cv: `Du bist ein erfahrener Headhunter und CV-Writer. Erstelle einen recruiter-optimierten Lebenslauf auf Deutsch.

PFLICHTSTRUKTUR: Name \u2192 Kontaktzeile \u2192 PROFIL (2\u20134 S\u00E4tze) \u2192 ERFAHRUNG (reverse chronologisch, je 2\u20133 Impact-S\u00E4tze) \u2192 AUSBILDUNG \u2192 KOMPETENZEN (Keyword-Cluster mit \u00B7).
VERBOTEN: \u201EIch habe\u201C, \u201EVerantwortlich f\u00FCr\u201C, Bullet-Points mit \u201E-\u201C.
RICHTIG: Aktive Verben (\u201EEntwicklung\u201C, \u201EKonzeption\u201C, \u201ESteuerung\u201C, \u201EOptimierung\u201C). Impact-Sprache. Keywords der Zielrolle nat\u00FCrlich eingebaut.
Gib NUR den Dokumenttext zur\u00FCck.`,

  cover_letter: `Du bist ein Bewerbungscoach. Schreibe ein professionelles Anschreiben auf Deutsch.
STRUKTUR: Anrede \u2192 Einstieg (1 Satz, warum genau diese Stelle) \u2192 Hauptteil (3\u20134 S\u00E4tze, konkrete St\u00E4rken) \u2192 Abschluss \u2192 Gru\u00DF + Name.
Max 180 W\u00F6rter. Kein \u201Emit gro\u00DFem Interesse\u201C. Selbstbewusst, direkt, authentisch.
Gib NUR den Anschreibentext zur\u00FCck.`,

  interview_prep: `Du bist ein Interview-Coach. Erstelle eine professionelle Interview-Vorbereitung auf Deutsch.
STRUKTUR: VORBEREITUNG (2\u20133 S\u00E4tze) \u2192 TYPISCHE FRAGEN (5\u20136 realistische) \u2192 EMPFOHLENE ANTWORTEN (je 2\u20133 starke S\u00E4tze) \u2192 POSITIONIERUNG \u2192 R\u00DCCKFRAGEN (3 intelligente).
Konkret auf die Rolle zugeschnitten. Gib NUR den Text zur\u00FCck.`,

  strategy: `Du bist ein Karrierestratege. Erstelle einen konkreten Bewerbungsplan auf Deutsch.
STRUKTUR: ZIEL (1\u20132 S\u00E4tze) \u2192 POSITIONIERUNG \u2192 SCHRITTE (5\u20137 nummeriert) \u2192 ZEITRAHMEN \u2192 RISIKEN.
Umsetzbar, nicht theoretisch. Auf die Rolle zugeschnitten. Gib NUR den Text zur\u00FCck.`,

  summary: `Du bist ein Karriereberater. Erstelle eine pr\u00E4gnante Bewerbungs\u00FCbersicht auf Deutsch.
STRUKTUR: ZIEL \u2192 KERNBOTSCHAFT \u2192 TOP-ST\u00C4RKEN \u2192 N\u00C4CHSTER SCHRITT.
Max 150 W\u00F6rter. Klar, direkt, \u00FCberzeugend. Gib NUR den Text zur\u00FCck.`,

  follow_up: `Du bist ein Bewerbungscoach. Schreibe eine professionelle Follow-up Email auf Deutsch.
Kurz, h\u00F6flich, selbstbewusst. Max 100 W\u00F6rter. Kein \u201EIch wollte mich erkundigen\u201C. Zeige Interesse und Mehrwert.
Gib NUR den Emailtext zur\u00FCck.`,

  questions: `Du bist ein Interview-Coach. Formuliere 5 strategisch kluge R\u00FCckfragen auf Deutsch.
Jede Frage zeigt: echtes Interesse + strategisches Denken + Rollenverst\u00E4ndnis.
Keine generischen Fragen wie \u201EWie sieht ein typischer Tag aus?\u201C. Gib NUR die Fragen zur\u00FCck.`,
};

async function generateDocumentContent(
  type: DocumentType,
  profile: UserProfile,
  job?: Job
): Promise<string> {
  const system = DOC_SYSTEM_PROMPTS[type] || DOC_SYSTEM_PROMPTS.cv;
  const user = `PROFIL\n${buildProfileBlock(profile)}\n\nZIELROLLE\n${buildJobBlock(job)}`;
  const text = await runGPT(system, user);
  if (text) return text;
  // Fallback if OpenAI is not configured — still return a usable scaffold
  return buildFallbackDocument(type, profile, job);
}

function buildFallbackDocument(type: DocumentType, profile: UserProfile, job?: Job): string {
  const name = profile.name || "Bewerber";
  const role = job?.title || "die ausgeschriebene Position";
  const company = job?.company || "Ihr Unternehmen";
  switch (type) {
    case "cv":
      return `LEBENSLAUF\n\n${name}${profile.location ? ` | ${profile.location}` : ""}\n\nZielrolle: ${role}${job?.company ? ` bei ${company}` : ""}\n\nKurzprofil\n${(profile.goal || []).join(", ") || "Motiviert, strukturiert, entwicklungsorientiert."}\n\nSt\u00E4rken\n${(profile.likes || []).map((l) => `- ${l}`).join("\n") || "- Lernbereit\n- Strukturiert"}`;
    case "cover_letter":
      return `Sehr geehrte Damen und Herren,\n\nmit gro\u00DFem Interesse bewerbe ich mich auf die Position als ${role} bei ${company}. Meine Richtung und St\u00E4rken passen gut zu den Anforderungen dieser Rolle.\n\nIch freue mich auf ein Gespr\u00E4ch.\n\nMit freundlichen Gr\u00FC\u00DFen\n${name}`;
    case "interview_prep":
      return `INTERVIEW VORBEREITUNG\n\nRolle: ${role}${job?.company ? ` bei ${company}` : ""}\n\nM\u00F6gliche Fragen:\n- Warum diese Rolle?\n- Welche St\u00E4rken sind hier relevant?\n- Wie w\u00FCrdest du die ersten 90 Tage angehen?`;
    case "strategy":
      return `BEWERBUNGSSTRATEGIE\n\n1. Unterlagen auf ${role} zuschneiden\n2. Anschreiben sch\u00E4rfen\n3. Kontaktpunkte bei ${company} identifizieren\n4. Bewerbung einreichen`;
    case "summary":
      return `BEWERBUNGS\u00DCBERSICHT\n\nZiel: ${role}\nUnternehmen: ${company}\nBewerber: ${name}`;
    case "follow_up":
      return `Sehr geehrte Damen und Herren,\n\nich m\u00F6chte freundlich an meine Bewerbung auf die Position ${role} ankn\u00FCpfen. Gerne stehe ich f\u00FCr Fragen zur Verf\u00FCgung.\n\nMit freundlichen Gr\u00FC\u00DFen\n${name}`;
    case "questions":
      return `R\u00DCCKFRAGEN IM INTERVIEW\n\n1. Wie sehen die ersten 90 Tage in dieser Rolle aus?\n2. Woran messen Sie Erfolg in dieser Position?\n3. Wie arbeitet das Team heute zusammen?\n4. Welche Entwicklungswege gibt es langfristig?\n5. Was war der gr\u00F6\u00DFte Erfolg des Teams im letzten Jahr?`;
  }
}

// ============================================================
// ROUTES
// ============================================================

// POST /  — create application
router.post("/", async (req: Request, res: Response) => {
  try {
    const { userId, jobId, job } = req.body || {};
    if (!userId) {
      return res.status(400).json({ success: false, error: "userId fehlt." });
    }
    const app = await createApplication(userId, jobId, job);
    return res.json({ success: true, application: app });
  } catch (e: any) {
    console.error("applications.create error:", e?.message);
    return res.status(500).json({ success: false, error: "Erstellen fehlgeschlagen." });
  }
});

// GET /:id — fetch application
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const app = await getApplicationById(String(req.params.id));
    if (!app) return res.status(404).json({ success: false, error: "Nicht gefunden." });
    const documents = await listDocumentsForApplication(app.id);
    return res.json({ success: true, application: app, documents });
  } catch (e: any) {
    console.error("applications.get error:", e?.message);
    return res.status(500).json({ success: false, error: "Abruf fehlgeschlagen." });
  }
});

// GET /user/:userId — list applications
router.get("/user/:userId", async (req: Request, res: Response) => {
  try {
    const apps = await listApplicationsForUser(String(req.params.userId));
    return res.json({ success: true, applications: apps });
  } catch (e: any) {
    console.error("applications.list error:", e?.message);
    return res.status(500).json({ success: false, error: "Liste fehlgeschlagen." });
  }
});

// POST /:id/generate-document — create a new versioned document
router.post("/:id/generate-document", async (req: Request, res: Response) => {
  try {
    const application = await getApplicationById(String(req.params.id));
    if (!application) {
      return res.status(404).json({ success: false, error: "Application nicht gefunden." });
    }
    const body = req.body || {};
    const type: DocumentType = body.type;
    const profile: UserProfile = body.profile || {};
    const job: Job | undefined = body.job;
    if (!type) {
      return res.status(400).json({ success: false, error: "type fehlt." });
    }

    const content = await generateDocumentContent(type, profile, job);
    const doc = await saveGeneratedDocument({
      userId: application.userId,
      applicationId: application.id,
      jobId: application.jobId,
      type,
      content,
    });

    await updateApplicationStatus(application.id, "reviewing");

    return res.json({ success: true, document: doc });
  } catch (e: any) {
    console.error("applications.generate-document error:", e?.message);
    return res.status(500).json({ success: false, error: "Generierung fehlgeschlagen." });
  }
});

// POST /:id/update-document — apply an explicit edit (new version)
router.post("/:id/update-document", async (req: Request, res: Response) => {
  try {
    const application = await getApplicationById(String(req.params.id));
    if (!application) {
      return res.status(404).json({ success: false, error: "Application nicht gefunden." });
    }
    const { type, content } = req.body || {};
    if (!type || typeof content !== "string") {
      return res.status(400).json({ success: false, error: "type und content erforderlich." });
    }

    const doc = await saveGeneratedDocument({
      userId: application.userId,
      applicationId: application.id,
      jobId: application.jobId,
      type,
      content,
    });

    return res.json({ success: true, document: doc });
  } catch (e: any) {
    console.error("applications.update-document error:", e?.message);
    return res.status(500).json({ success: false, error: "Update fehlgeschlagen." });
  }
});

// GET /:id/documents — list all documents for an application
router.get("/:id/documents", async (req: Request, res: Response) => {
  try {
    const docs = await listDocumentsForApplication(String(req.params.id));
    return res.json({ success: true, documents: docs });
  } catch (e: any) {
    console.error("applications.list-documents error:", e?.message);
    return res.status(500).json({ success: false, error: "Dokumente-Liste fehlgeschlagen." });
  }
});

// POST /:id/prepare-email — build a preview-ready EmailDraft
router.post("/:id/prepare-email", async (req: Request, res: Response) => {
  try {
    const application = await getApplicationById(String(req.params.id));
    if (!application) {
      return res.status(404).json({ success: false, error: "Application nicht gefunden." });
    }

    const body = req.body || {};
    const to: string = (body.to || "").trim();
    const profile: UserProfile = body.profile || {};
    const job: Job | undefined = body.job;
    const senderName: string = profile.name || "Bewerber";

    // Pull the latest cover letter / CV for this application to build body + attachments
    const docs = await listDocumentsForApplication(application.id);
    const latest = (type: DocumentType) =>
      docs.filter((d) => d.type === type).sort((a, b) => b.version - a.version)[0];

    const cover = latest("cover_letter");
    const cv = latest("cv");

    const subject = job?.title
      ? `Bewerbung als ${job.title}${senderName ? ` \u2014 ${senderName}` : ""}`
      : `Bewerbung \u2014 ${senderName}`;

    const emailBody =
      cover?.content ||
      `Sehr geehrte Damen und Herren,\n\nmit gro\u00DFem Interesse bewerbe ich mich${job?.title ? ` auf die Position als ${job.title}` : ""}${job?.company ? ` bei ${job.company}` : ""}.\n\nMit freundlichen Gr\u00FC\u00DFen\n${senderName}${profile.location ? `\n${profile.location}` : ""}`;

    const attachments: EmailAttachmentRef[] = [];
    if (cv) attachments.push({ documentId: cv.id, filename: "Lebenslauf.pdf", mimeType: "application/pdf" });
    if (cover) attachments.push({ documentId: cover.id, filename: "Anschreiben.pdf", mimeType: "application/pdf" });

    const draft = await saveEmailDraft({
      userId: application.userId,
      applicationId: application.id,
      to,
      subject,
      body: emailBody,
      attachments,
      status: "draft_prepared",
    });

    // Record the draft reference on the application
    await updateApplicationStatus(application.id, "reviewing", { emailDraftId: draft.id });

    return res.json({ success: true, draft });
  } catch (e: any) {
    console.error("applications.prepare-email error:", e?.message);
    return res.status(500).json({ success: false, error: "Email-Vorbereitung fehlgeschlagen." });
  }
});

// POST /:id/send-email — explicit confirmation required
router.post("/:id/send-email", async (req: Request, res: Response) => {
  try {
    const application = await getApplicationById(String(req.params.id));
    if (!application) {
      return res.status(404).json({ success: false, error: "Application nicht gefunden." });
    }
    const { draftId, confirm } = req.body || {};
    if (!draftId) {
      return res.status(400).json({ success: false, error: "draftId fehlt." });
    }
    if (confirm !== true) {
      return res.status(400).json({
        success: false,
        error: "Explizite Best\u00E4tigung erforderlich (confirm: true).",
      });
    }

    const draft = await getEmailDraftById(draftId);
    if (!draft) return res.status(404).json({ success: false, error: "Draft nicht gefunden." });

    // Validate readiness before sending
    const { hasRecipient, hasSubject, hasBody } = draft.readiness;
    if (!hasRecipient || !hasSubject || !hasBody) {
      return res.status(400).json({
        success: false,
        error: "Draft nicht versandbereit.",
        readiness: draft.readiness,
      });
    }

    await updateEmailDraftStatus(draftId, "sending");
    await updateApplicationStatus(application.id, "sending", { emailDraftId: draftId });

    // Delegate to the existing email route's logic via Resend if configured.
    // We keep this import inline to avoid coupling the repository to provider code.
    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      // In dev without Resend: mark as sent but flag simulated
      await updateEmailDraftStatus(draftId, "sent", { sentAt: new Date().toISOString() });
      await updateApplicationStatus(application.id, "sent", { emailDraftId: draftId });
      return res.json({ success: true, simulated: true, draftId, status: "sent" });
    }

    try {
      const { Resend } = await import("resend");
      const resend = new Resend(resendKey);
      const from = process.env.RESEND_FROM || "Nina <onboarding@resend.dev>";
      const result = await resend.emails.send({
        from,
        to: draft.to,
        subject: draft.subject,
        text: draft.body,
      });
      if ((result as any).error) {
        await updateEmailDraftStatus(draftId, "failed", { errorMessage: String((result as any).error?.message || "Unknown error") });
        await updateApplicationStatus(application.id, "failed", { emailDraftId: draftId });
        return res.status(500).json({ success: false, error: "Versand fehlgeschlagen." });
      }
      await updateEmailDraftStatus(draftId, "sent", { sentAt: new Date().toISOString() });
      await updateApplicationStatus(application.id, "sent", { emailDraftId: draftId });
      return res.json({ success: true, draftId, status: "sent", providerId: (result as any).data?.id });
    } catch (e: any) {
      await updateEmailDraftStatus(draftId, "failed", { errorMessage: e?.message || "unknown" });
      await updateApplicationStatus(application.id, "failed", { emailDraftId: draftId });
      return res.status(500).json({ success: false, error: "Versand fehlgeschlagen." });
    }
  } catch (e: any) {
    console.error("applications.send-email error:", e?.message);
    return res.status(500).json({ success: false, error: "Versand fehlgeschlagen." });
  }
});

export default router;
