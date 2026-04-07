// ============================================================
// Shared Nina intelligence layer
// ------------------------------------------------------------
// One consistent behavior for Nina across every page:
// Application Hub, Job Detail, Chat, Compose Overlay, Nova Hub.
//
// All Nina interactions (contextual chat, content rewriting,
// content generation, change-request handling) route through
// this module so Nina feels like one continuous assistant.
// ============================================================

import { sendChatMessage, rewriteEmail, generateDocument } from "../api/api";

// ------------------------------------------------------------
// Types
// ------------------------------------------------------------

export type NinaSurface =
  | "chat"
  | "nova-hub"
  | "application-hub"
  | "job-detail"
  | "compose";

export type NinaProfile = {
  name?: string;
  location?: string;
  likes?: string[];
  dislikes?: string[];
  goal?: string[];
  background?: string[];
  workStyle?: string[];
  constraints?: string[];
  age?: number;
};

export type NinaJob = {
  title?: string;
  company?: string;
  location?: string;
  why?: string;
  strengths?: string[];
  risks?: string[];
};

export type NinaDrafts = {
  cv?: string;
  coverLetter?: string;
  interviewPrep?: string;
  strategy?: string;
};

export type NinaContextSnapshot = {
  surface: NinaSurface;
  profile?: NinaProfile;
  activeJob?: NinaJob;
  drafts?: NinaDrafts;
  recentMessages?: { role: "user" | "assistant"; text: string }[];
};

// ------------------------------------------------------------
// Standard opening message for "Write Mode" entry
// ------------------------------------------------------------

export const NINA_WRITE_MODE_OPENING =
  "Okay gut, lass uns direkt da weiter machen, wo wir aufgeh\u00F6rt haben. Ich passe bereits alles auf deine Entscheidungen an. Lies dir bitte gr\u00FCndlich die Dokumente durch und komm bei Fragen oder \u00C4nderungsw\u00FCnschen jederzeit auf mich zur\u00FCck.";

// ------------------------------------------------------------
// Unified context builder
// ------------------------------------------------------------

export function buildNinaContext(snap: NinaContextSnapshot): string {
  const lines: string[] = [];
  lines.push(`Oberfl\u00E4che: ${snap.surface}`);

  if (snap.profile) {
    const p = snap.profile;
    if (p.name) lines.push(`Bewerber: ${p.name}`);
    if (p.location) lines.push(`Standort: ${p.location}`);
    if (p.likes?.length) lines.push(`St\u00E4rken/Interessen: ${p.likes.join(", ")}`);
    if (p.dislikes?.length) lines.push(`No-Gos: ${p.dislikes.join(", ")}`);
    if (p.goal?.length) lines.push(`Ziel/Richtung: ${p.goal.join(", ")}`);
    if (p.background?.length) lines.push(`Hintergrund: ${p.background.join(", ")}`);
    if (p.workStyle?.length) lines.push(`Arbeitsstil: ${p.workStyle.join(", ")}`);
    if (p.constraints?.length) lines.push(`Rahmen: ${p.constraints.join(", ")}`);
  }

  if (snap.activeJob) {
    const j = snap.activeJob;
    if (j.title) lines.push(`Aktuelle Rolle: ${j.title}${j.company ? ` bei ${j.company}` : ""}`);
    if (j.why) lines.push(`Warum passend: ${j.why}`);
    if (j.strengths?.length) lines.push(`Starke Punkte: ${j.strengths.join(", ")}`);
    if (j.risks?.length) lines.push(`Risiken: ${j.risks.join(", ")}`);
  }

  if (snap.drafts) {
    const ready: string[] = [];
    if (snap.drafts.cv) ready.push("Lebenslauf");
    if (snap.drafts.coverLetter) ready.push("Anschreiben");
    if (snap.drafts.interviewPrep) ready.push("Interview-Vorbereitung");
    if (snap.drafts.strategy) ready.push("Strategie");
    if (ready.length) lines.push(`Bereits generiert: ${ready.join(", ")}`);
  }

  return lines.join("\n");
}

// ------------------------------------------------------------
// Intent classifier — shared across all surfaces
// ------------------------------------------------------------

export type NinaIntent =
  | "rewrite_shorter"
  | "rewrite_longer"
  | "rewrite_formal"
  | "rewrite_personal"
  | "rewrite_confident"
  | "rewrite_generic"
  | "generate_cv"
  | "generate_cover_letter"
  | "generate_interview"
  | "generate_strategy"
  | "question";

export function classifyNinaIntent(input: string): NinaIntent {
  const t = input.toLowerCase();
  if (/k\u00FCrz|shorter|weniger/.test(t)) return "rewrite_shorter";
  if (/l\u00E4nger|longer|mehr text|ausf\u00FChrlich/.test(t)) return "rewrite_longer";
  if (/formell|seri\u00F6s|professionell/.test(t)) return "rewrite_formal";
  if (/pers\u00F6nlich|warm|menschlich/.test(t)) return "rewrite_personal";
  if (/selbstbewusst|st\u00E4rker|confident|mutig/.test(t)) return "rewrite_confident";
  if (/lebenslauf|cv/.test(t)) return "generate_cv";
  if (/anschreiben|cover/.test(t)) return "generate_cover_letter";
  if (/interview|vorstellung/.test(t)) return "generate_interview";
  if (/strategie|plan|vorgehen/.test(t)) return "generate_strategy";
  if (/verbessere|optimiere|\u00FCberarbeite|anpassen|\u00E4ndern|umschreib/.test(t)) return "rewrite_generic";
  return "question";
}

// ------------------------------------------------------------
// Ask Nina a contextual question (chat-style)
// ------------------------------------------------------------

export async function askNina(
  message: string,
  snap: NinaContextSnapshot,
  options?: { isPremium?: boolean }
): Promise<string> {
  const contextBlock = buildNinaContext(snap);
  const history = (snap.recentMessages || []).map((m) => ({
    role: m.role,
    content: m.text,
  }));
  const messages = [
    ...history,
    { role: "user" as const, content: `Kontext:\n${contextBlock}\n\nFrage: ${message}` },
  ];

  const res = await sendChatMessage(message, {
    messages,
    profile: {
      age: snap.profile?.age,
      location: snap.profile?.location,
      desiredJob: snap.activeJob?.title,
      skills: snap.profile?.likes,
      language: "de",
    },
    isPremium: options?.isPremium,
  });
  return res.reply || "";
}

// ------------------------------------------------------------
// Rewrite existing content based on a user instruction
// Used by Compose Overlay, Application Hub, anywhere Nina
// has to modify an already-generated text.
// ------------------------------------------------------------

export async function ninaRewrite(
  currentText: string,
  instruction: string,
  snap: NinaContextSnapshot
): Promise<string> {
  const contextBlock = buildNinaContext(snap);
  return rewriteEmail(currentText, instruction, contextBlock);
}

// ------------------------------------------------------------
// Generate a fresh document — CV, cover letter, interview,
// strategy — using the shared profile/job context.
// ------------------------------------------------------------

export async function ninaGenerate(
  type: "cv" | "cover-letter" | "interview" | "strategy",
  snap: NinaContextSnapshot
): Promise<string> {
  return generateDocument(type, snap.profile || {}, snap.activeJob);
}

// ------------------------------------------------------------
// High-level intent dispatch — pick the right call based
// on what the user said.
// ------------------------------------------------------------

export async function ninaHandle(
  input: string,
  snap: NinaContextSnapshot,
  currentText?: string
): Promise<{ kind: "reply" | "rewrite" | "generated"; text: string }> {
  const intent = classifyNinaIntent(input);

  if (intent.startsWith("rewrite_") && currentText) {
    const rewritten = await ninaRewrite(currentText, input, snap);
    return { kind: "rewrite", text: rewritten };
  }

  if (intent === "generate_cv") return { kind: "generated", text: await ninaGenerate("cv", snap) };
  if (intent === "generate_cover_letter") return { kind: "generated", text: await ninaGenerate("cover-letter", snap) };
  if (intent === "generate_interview") return { kind: "generated", text: await ninaGenerate("interview", snap) };
  if (intent === "generate_strategy") return { kind: "generated", text: await ninaGenerate("strategy", snap) };

  const reply = await askNina(input, snap);
  return { kind: "reply", text: reply };
}
