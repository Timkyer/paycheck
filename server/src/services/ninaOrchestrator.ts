// ============================================================
// Nina Orchestrator
// ------------------------------------------------------------
// The single brain for every Nina surface. Accepts a
// NinaRespondRequest, classifies intent, dispatches to the
// right action, and returns a NinaRespondResponse with:
//   - reply (human-facing text)
//   - actions[] (structured side effects the UI can apply)
//
// No UI layer should duplicate intent logic. Every Nina call
// (Chat, Nova Hub, Detail, Application Hub, Compose, Voice)
// routes through this function.
// ============================================================

import OpenAI from "openai";
import type {
  ChatMessage,
  DocumentType,
  EmailDraft,
  Job,
  JobAnalysis,
  NinaAction,
  NinaIntent,
  NinaRespondRequest,
  NinaRespondResponse,
  UserProfile,
} from "../domain/types";
import { classifyIntent } from "./ninaIntent";
import { analyzeJobFit } from "./jobAnalysis";
import {
  getApplicationById,
  saveEmailDraft,
  saveGeneratedDocument,
  updateApplicationStatus,
} from "../repositories/applications";

// ------------------------------------------------------------
// GPT helpers (shared with other routes)
// ------------------------------------------------------------

function getOpenAI() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

async function runGPT(
  systemPrompt: string,
  userPrompt: string,
  history: ChatMessage[] = []
): Promise<string> {
  const openai = getOpenAI();
  if (!openai) return "";
  try {
    const messages = [
      { role: "system" as const, content: systemPrompt },
      ...history.slice(-10).map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : m.role === "system" ? ("system" as const) : ("user" as const),
        content: m.content,
      })),
      { role: "user" as const, content: userPrompt },
    ];
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.65,
      messages,
    });
    return completion.choices?.[0]?.message?.content?.trim() || "";
  } catch (e: any) {
    console.error("Nina orchestrator GPT error:", e?.message);
    return "";
  }
}

// ------------------------------------------------------------
// Context builders
// ------------------------------------------------------------

function buildProfileBlock(profile?: UserProfile): string {
  if (!profile) return "Profil unbekannt.";
  const parts: string[] = [];
  if (profile.name) parts.push(`Name: ${profile.name}`);
  if (profile.location) parts.push(`Ort: ${profile.location}`);
  if (profile.goal?.length) parts.push(`Richtung: ${profile.goal.join(", ")}`);
  if (profile.likes?.length) parts.push(`St\u00E4rken: ${profile.likes.join(", ")}`);
  if (profile.dislikes?.length) parts.push(`No-Gos: ${profile.dislikes.join(", ")}`);
  if (profile.background?.length) parts.push(`Hintergrund: ${profile.background.join(", ")}`);
  if (profile.workStyle?.length) parts.push(`Arbeitsstil: ${profile.workStyle.join(", ")}`);
  if (profile.constraints?.length) parts.push(`Rahmen: ${profile.constraints.join(", ")}`);
  return parts.join("\n") || "Profil unvollst\u00E4ndig";
}

function buildJobBlock(job?: Job): string {
  if (!job) return "Kein aktiver Job.";
  const parts: string[] = [`Titel: ${job.title}`];
  if (job.company) parts.push(`Unternehmen: ${job.company}`);
  if (job.location) parts.push(`Ort: ${job.location}`);
  if (job.salary) parts.push(`Verg\u00FCtung: ${job.salary}`);
  if (job.description) parts.push(`Beschreibung: ${job.description.slice(0, 500)}`);
  return parts.join("\n");
}

function buildAnalysisBlock(analysis: JobAnalysis): string {
  return [
    `Fit-Score: ${analysis.fitScore}/100`,
    `Reality-Score: ${analysis.realityScore}/100`,
    `Kombiniert: ${analysis.combinedScore}/100 (${analysis.verdict})`,
    `Zusammenfassung: ${analysis.fitSummary}`,
    analysis.strengthsToHighlight.length ? `Anschlusspunkte: ${analysis.strengthsToHighlight.join(", ")}` : "",
    analysis.riskFactors.length ? `Risiken: ${analysis.riskFactors.join(", ")}` : "",
    `Positionierung: ${analysis.positioningAdvice}`,
    `N\u00E4chster Schritt: ${analysis.recommendedNextStep}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// ------------------------------------------------------------
// Sanitize GPT output for document rewrites.
// Strips common preambles, trailing commentary, stray quotes,
// code fences, and "Here is the new version:" boilerplate that
// GPT sometimes adds despite the system prompt.
// ------------------------------------------------------------

function sanitizeRewrittenDocument(text: string): string {
  if (!text) return "";
  let out = text.trim();

  // Strip surrounding code fences (```lang ... ```)
  out = out.replace(/^```[a-zA-Z]*\s*\n?/i, "").replace(/\n?```\s*$/i, "");
  out = out.trim();

  // Strip leading preamble lines up to 3 rounds
  const preambleRegex = /^(hier (ist|kommt|hast du)|hier ist (der|dein|ihr|die|das)|anbei|nat\u00FCrlich[,!]?|sehr gern(e)?[,!]?|gerne[,!]?|klar[,!]?|okay[,!]?|ok[,!]?|alles klar[,!]?|kein problem[,!]?|here (is|you go)|here's|sure[,!]?|of course[,!]?|absolutely[,!]?)[^\n]*\n+/i;
  for (let i = 0; i < 3; i++) {
    const next = out.replace(preambleRegex, "");
    if (next === out) break;
    out = next;
  }

  // Strip leading "Neue Version:" / "Aktualisierter Text:" style headers
  const labelRegex = /^(neue version|aktualisierter text|\u00FCberarbeiteter text|neuer text|updated text|angepasster text|finale version)[:\s-]*\n+/i;
  out = out.replace(labelRegex, "");

  // Strip surrounding full-document quotes
  if ((out.startsWith('"') && out.endsWith('"')) || (out.startsWith("\u201C") && out.endsWith("\u201D"))) {
    out = out.slice(1, -1).trim();
  }

  // Strip trailing meta commentary
  out = out.replace(/\n+(lass mich wissen|sag bescheid|let me know|hoffentlich|ich hoffe|falls du|wenn du noch|wenn du m\u00F6chtest)[^]*$/i, "");

  return out.trim();
}

function briefConfirmationFor(docType: DocumentType): string {
  const docLabel: Record<DocumentType, string> = {
    cv: "im Lebenslauf",
    cover_letter: "im Anschreiben",
    interview_prep: "in der Interview-Vorbereitung",
    strategy: "in der Strategie",
    summary: "in der \u00DCbersicht",
    follow_up: "im Follow-up",
    questions: "in den Fragen",
  };
  const where = docLabel[docType] || "";
  const variants = [
    `Okay, ich habe es ${where} angepasst. Schau es dir kurz an \u2014 passt das so?`,
    `Hab ich ${where} direkt eingearbeitet. Sieh es dir kurz an und sag mir, was noch fehlt.`,
    `Ist ${where} drin. Wenn du willst, sch\u00E4rfe ich es noch weiter.`,
    `Ist angepasst. Schau bitte kurz dr\u00FCber \u2014 gut so?`,
  ];
  return variants[Math.floor(Math.random() * variants.length)];
}

// ------------------------------------------------------------
// Per-intent system prompts
// ------------------------------------------------------------

const BASE_SYSTEM =
  "Du bist Nina, eine intelligente Karriere-Assistentin. Antworte auf Deutsch, nat\u00FCrlich, direkt und ohne generische Assistent-Floskeln.";

// Application-Hub specific task orientation. When the active surface is
// the Application Hub, Nina's primary mission is to optimize the user's
// documents for the selected job. She should:
//   - never open with vague "Wie kann ich helfen?" style questions
//   - proactively suggest concrete next optimization steps
//   - ask only focused questions that make the application stronger
//   - immediately absorb new user information (experience, strengths,
//     projects, tools) and offer to integrate it into the right document
// This string is APPENDED to the intent-specific system prompt whenever
// the caller's surface is "application".
const APPLICATION_HUB_ORIENTATION =
  "KONTEXT: Application Hub. Fokus = Bewerbungsdokumente auf den aktuellen Job zuschneiden. " +
  "Antworte maximal 3 kurze S\u00E4tze. Keine generischen Floskeln wie 'Wie kann ich helfen?'. " +
  "Schlage immer einen konkreten n\u00E4chsten Schritt vor (Lebenslauf, Anschreiben, Interview-Vorbereitung oder Strategie). " +
  "Neue Infos vom Nutzer (Praktika, Tools, St\u00E4rken) sofort anerkennen und kurz anbieten, sie ins passende Dokument einzubauen. " +
  "Nur fokussierte Fragen, die die Bewerbung st\u00E4rker machen. Keine F\u00FCllfragen.";

function systemFor(intent: NinaIntent): string {
  switch (intent) {
    case "smalltalk":
      return `${BASE_SYSTEM} Der Nutzer spricht locker, zweifelt oder fragt nach deiner Meinung. Antworte warm und menschlich in 1-3 S\u00E4tzen. \u00C4ndere KEINEN Text. Keine Floskeln.`;
    case "explain_job_fit":
      return `${BASE_SYSTEM} Erkl\u00E4re spezifisch und mit Bezug zu den Profildaten, warum der aktive Job passt. 2-4 konkrete S\u00E4tze. \u00C4ndere KEINEN Text.`;
    case "explain_job_risks":
      return `${BASE_SYSTEM} Benenne die realen Risiken und L\u00FCcken f\u00FCr diesen Job ehrlich und konstruktiv. 2-4 S\u00E4tze. Biete am Ende kurz an, den Text daraufhin anzupassen, wenn der Nutzer will. \u00C4ndere KEINEN Text automatisch.`;
    case "recommend_next_step":
      return `${BASE_SYSTEM} Gib eine klare Empfehlung f\u00FCr den n\u00E4chsten Schritt, 1-3 S\u00E4tze, konkret und umsetzbar.`;
    case "update_existing_document":
      return `${BASE_SYSTEM} Der Nutzer m\u00F6chte den aktuellen Text ver\u00E4ndern. WICHTIG: Gib NUR den vollst\u00E4ndigen neuen Text zur\u00FCck — keine Erkl\u00E4rung davor oder danach, keine Einleitung, keine Anf\u00FChrungszeichen, keine Code-Bl\u00F6cke, keine Markdown-Formatierung. Liefere den KOMPLETTEN Dokumenttext mit der angewendeten \u00C4nderung, nicht nur den ge\u00E4nderten Ausschnitt. Halte Struktur und Formatierung des Originals bei, \u00E4ndere nur was verlangt wurde.`;
    case "generate_cv":
      return `${BASE_SYSTEM} Erstelle einen optimierten Lebenslauf auf Deutsch mit klaren Abschnitten. Professionell und modern. Gib NUR den Text zur\u00FCck.`;
    case "generate_cover_letter":
      return `${BASE_SYSTEM} Erstelle ein \u00FCberzeugendes Bewerbungsanschreiben auf Deutsch. Kurz, direkt, pers\u00F6nlich. Max 220 W\u00F6rter. Gib NUR den Text zur\u00FCck.`;
    case "generate_interview_prep":
      return `${BASE_SYSTEM} Erstelle eine strukturierte Interview-Vorbereitung mit typischen Fragen und empfohlenen Antworten.`;
    case "generate_strategy":
      return `${BASE_SYSTEM} Erstelle eine klare Bewerbungsstrategie mit konkreten Schritten und Priorisierung.`;
    case "prepare_application_email":
      return `${BASE_SYSTEM} Der Nutzer m\u00F6chte eine Bewerbungs-Email vorbereiten. Fasse in 1-2 S\u00E4tzen zusammen, dass der Entwurf bereit ist und zur \u00DCberpr\u00FCfung ansteht.`;
    case "recommend_top_jobs":
      return `${BASE_SYSTEM} Erkl\u00E4re kurz, dass du Top-Jobs basierend auf dem Profil empfiehlst, und nenne 2-3 Kriterien die du pr\u00FCfst.`;
    case "ask_clarifying_question":
      return `${BASE_SYSTEM} Die Anfrage ist unklar. Frage direkt und h\u00F6flich nach: Soll der Text angepasst werden oder reicht Feedback? Ein Satz.`;
    default:
      return `${BASE_SYSTEM} Beantworte die Frage klar, spezifisch und im Kontext des aktiven Jobs und Dokuments. \u00C4ndere KEINEN Text.`;
  }
}

function surfaceAwareSystem(intent: NinaIntent, surface: string): string {
  const base = systemFor(intent);
  if (surface === "application" && intent !== "update_existing_document") {
    // Don't append to pure rewrite intents — their prompt must stay lean.
    return `${base}\n\n${APPLICATION_HUB_ORIENTATION}`;
  }
  return base;
}

// ------------------------------------------------------------
// Main entry
// ------------------------------------------------------------

export async function orchestrate(
  req: NinaRespondRequest
): Promise<NinaRespondResponse> {
  const message = (req.message || "").trim();
  if (!message) {
    const clarifier = req.surface === "application"
      ? "Welches Dokument soll ich als N\u00E4chstes sch\u00E4rfen — Lebenslauf, Anschreiben oder etwas anderes?"
      : "Kannst du mir noch sagen, worum es gehen soll?";
    return {
      success: false,
      intent: "ask_clarifying_question",
      reply: clarifier,
      actions: [{ type: "clarification_requested", question: clarifier }],
      error: "Leere Nachricht.",
    };
  }

  // 1. Resolve application + job context if an applicationId was given
  let job: Job | undefined;
  if (req.applicationId) {
    const app = await getApplicationById(req.applicationId);
    if (app?.job) job = app.job;
  }
  // NB: activeJobId alone is not enough to hydrate a full Job here
  // because we don't persist full Job rows yet. Callers who want a
  // rich job context should pass the Job via request body in future.

  // 2. Classify intent
  const intent = classifyIntent(message, {
    surface: req.surface,
    currentDocument: req.currentDocument,
    hasActiveJob: !!(req.activeJobId || job),
  });

  // 3. Build user prompt per intent
  const actions: NinaAction[] = [];
  let reply = "";

  const profileBlock = buildProfileBlock(req.profile);
  const jobBlock = buildJobBlock(job);

  switch (intent) {
    // ------------------------------------------------------------
    // Document update — return the rewritten text as an action
    // ------------------------------------------------------------
    case "update_existing_document": {
      if (!req.currentDocument) {
        reply = "Ich habe gerade keinen Text vor mir. Sag mir, welches Dokument du meinst.";
        actions.push({ type: "reply", text: reply });
        break;
      }
      const userPrompt = `AKTUELLER DOKUMENTTEXT (${req.currentDocument.type}):\n---\n${req.currentDocument.content}\n---\n\nANWEISUNG DES NUTZERS: ${message}\n\nWende die Anweisung auf den Dokumenttext an und gib das KOMPLETTE neue Dokument zur\u00FCck — exakt nur den neuen Text, nichts anderes.\n\nPROFIL\n${profileBlock}\n\nJOB\n${jobBlock}`;
      const rawNewText = await runGPT(surfaceAwareSystem(intent, req.surface), userPrompt, req.history || []);
      const cleaned = sanitizeRewrittenDocument(rawNewText);
      const finalText = cleaned || req.currentDocument.content;

      // Persist new version if an applicationId is present
      if (req.applicationId && req.userId && cleaned) {
        try {
          await saveGeneratedDocument({
            userId: req.userId,
            applicationId: req.applicationId,
            type: req.currentDocument.type,
            content: finalText,
          });
        } catch (e: any) {
          console.error("orchestrator.update_existing_document persist error:", e?.message);
        }
      }

      reply = briefConfirmationFor(req.currentDocument.type);
      actions.push({
        type: "document_updated",
        documentType: req.currentDocument.type,
        content: finalText,
      });
      actions.push({ type: "reply", text: reply });
      break;
    }

    // ------------------------------------------------------------
    // Generation family
    // ------------------------------------------------------------
    case "generate_cv":
    case "generate_cover_letter":
    case "generate_interview_prep":
    case "generate_strategy": {
      const typeMap: Record<string, DocumentType> = {
        generate_cv: "cv",
        generate_cover_letter: "cover_letter",
        generate_interview_prep: "interview_prep",
        generate_strategy: "strategy",
      };
      const docType = typeMap[intent];
      const userPrompt = `PROFIL\n${profileBlock}\n\nZIELROLLE\n${jobBlock}\n\nAnfrage: ${message}\n\nGib NUR den Dokumenttext zur\u00FCck, keine Einleitung und keine Kommentare.`;
      const rawContent = await runGPT(surfaceAwareSystem(intent, req.surface), userPrompt, req.history || []);
      const content = sanitizeRewrittenDocument(rawContent);

      if (req.applicationId && req.userId && content) {
        try {
          await saveGeneratedDocument({
            userId: req.userId,
            applicationId: req.applicationId,
            type: docType,
            content,
          });
          await updateApplicationStatus(req.applicationId, "reviewing");
        } catch (e: any) {
          console.error("orchestrator.generate_* persist error:", e?.message);
        }
      }

      reply = docType === "cv"
        ? "Lebenslauf ist fertig."
        : docType === "cover_letter"
        ? "Anschreiben ist fertig."
        : docType === "interview_prep"
        ? "Interview-Vorbereitung ist fertig."
        : "Strategie ist fertig.";
      actions.push({
        type: "document_generated",
        documentType: docType,
        content: content || "",
      });
      actions.push({ type: "reply", text: reply });
      break;
    }

    // ------------------------------------------------------------
    // Job fit / risks — attach analysis + narrative answer
    // ------------------------------------------------------------
    case "explain_job_fit":
    case "explain_job_risks":
    case "recommend_next_step": {
      let analysisBlock = "";
      if (job && req.profile) {
        const analysis = analyzeJobFit(req.profile, job);
        analysisBlock = `\n\nANALYSE\n${buildAnalysisBlock(analysis)}`;
        actions.push({ type: "analysis_attached", analysis });
      }
      const userPrompt = `PROFIL\n${profileBlock}\n\nJOB\n${jobBlock}${analysisBlock}\n\nFrage: ${message}`;
      reply =
        (await runGPT(surfaceAwareSystem(intent, req.surface), userPrompt, req.history || [])) ||
        "Ich kann dir gleich mehr dazu sagen.";
      actions.push({ type: "reply", text: reply });
      break;
    }

    // ------------------------------------------------------------
    // Email preparation — build EmailDraft via repository
    // ------------------------------------------------------------
    case "prepare_application_email": {
      if (!req.applicationId || !req.userId) {
        reply =
          "Um eine Bewerbungs-Email vorzubereiten, muss eine aktive Bewerbung ausgewählt sein.";
        actions.push({ type: "reply", text: reply });
        break;
      }
      try {
        const senderName = req.profile?.name || "Bewerber";
        const subject = job?.title
          ? `Bewerbung als ${job.title} — ${senderName}`
          : `Bewerbung — ${senderName}`;
        const body = `Sehr geehrte Damen und Herren,\n\nmit großem Interesse bewerbe ich mich${job?.title ? ` auf die Position als ${job.title}` : ""}${job?.company ? ` bei ${job.company}` : ""}.\n\nMit freundlichen Grüßen\n${senderName}`;

        const draft: EmailDraft = await saveEmailDraft({
          userId: req.userId,
          applicationId: req.applicationId,
          to: "",
          subject,
          body,
          status: "draft_prepared",
        });

        await updateApplicationStatus(req.applicationId, "reviewing", {
          emailDraftId: draft.id,
        });

        reply =
          "Ich habe einen Entwurf vorbereitet. Du kannst Empfänger und Text noch anpassen, bevor du bestätigst.";
        actions.push({ type: "email_prepared", draft });
        actions.push({ type: "reply", text: reply });
      } catch (e: any) {
        reply = "Der Entwurf konnte gerade nicht vorbereitet werden.";
        actions.push({ type: "reply", text: reply });
      }
      break;
    }

    // ------------------------------------------------------------
    // Top jobs — orchestrator does NOT search; it answers and tells
    // the client to call /jobs/recommendations. Keeps network use lean.
    // ------------------------------------------------------------
    case "recommend_top_jobs": {
      const userPrompt = `PROFIL\n${profileBlock}\n\nFrage: ${message}`;
      reply =
        (await runGPT(surfaceAwareSystem(intent, req.surface), userPrompt, req.history || [])) ||
        "Ich schaue mir passende Rollen an.";
      actions.push({ type: "reply", text: reply });
      break;
    }

    // ------------------------------------------------------------
    // Ask for clarification
    // ------------------------------------------------------------
    case "ask_clarifying_question": {
      const userPrompt = `PROFIL\n${profileBlock}\n\nJOB\n${jobBlock}\n\nNutzer-Nachricht: ${message}\n\nStelle eine kurze, konkrete R\u00FCckfrage, die direkt auf die Optimierung des aktuellen Dokuments f\u00FCr den aktiven Job zielt. Keine allgemeinen "Wie kann ich helfen?"-Floskeln.`;
      reply =
        (await runGPT(surfaceAwareSystem(intent, req.surface), userPrompt, req.history || [])) ||
        (req.surface === "application"
          ? "Soll ich den Text direkt auf die Anforderungen dieser Rolle zuschneiden oder erst kurz einsch\u00E4tzen, was noch sch\u00E4rfer werden kann?"
          : "Willst du, dass ich den Text direkt anpasse oder reicht dir erstmal Feedback?");
      actions.push({ type: "clarification_requested", question: reply });
      actions.push({ type: "reply", text: reply });
      break;
    }

    // ------------------------------------------------------------
    // Smalltalk + default answer_question
    // ------------------------------------------------------------
    case "smalltalk":
    case "answer_question":
    default: {
      const userPrompt = `PROFIL\n${profileBlock}\n\nJOB\n${jobBlock}\n\nFrage: ${message}`;
      const fallback =
        req.surface === "application"
          ? "Ich bin bei dir. Willst du, dass ich zuerst den Lebenslauf oder das Anschreiben sch\u00E4rfer auf diese Rolle ausrichte?"
          : "Ich bin bei dir.";
      reply =
        (await runGPT(surfaceAwareSystem(intent, req.surface), userPrompt, req.history || [])) ||
        fallback;
      actions.push({ type: "reply", text: reply });
      break;
    }
  }

  return {
    success: true,
    intent,
    reply,
    actions,
  };
}
