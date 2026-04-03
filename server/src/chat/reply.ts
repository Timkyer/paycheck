/**
 * Fallback reply builders — used when OpenAI is unavailable.
 * Also: quick replies for the UI.
 */

import { ChatDecision, ProfileField } from "./types";

// --- Fallback replies (no OpenAI key) ---

export function buildFallbackReply(decision: ChatDecision, latestMessage: string): string {
  const { mode, language, profile, nextField, shouldShowSummary, strengths, directions, nextQuestion } = decision;

  // Smalltalk fallback
  if (mode === "smalltalk") {
    return buildSmalltalkFallback(latestMessage, language);
  }

  // Summary fallback
  if (shouldShowSummary) {
    return buildSummaryFallback(decision);
  }

  // Discovery fallback
  const intros = language === "de"
    ? ["Okay,", "Verstanden,", "Gut,", "Interessant,"]
    : ["Okay,", "Got it,", "Right,", "Interesting,"];
  const intro = intros[Math.floor(Math.random() * intros.length)];

  if (nextQuestion) {
    return `${intro} ${nextQuestion}`;
  }

  return language === "de"
    ? "Erzähl mir kurz, was dich gerade beruflich beschäftigt."
    : "Tell me briefly what's going on career-wise.";
}

function buildSmalltalkFallback(message: string, language: "de" | "en"): string {
  const lower = message.toLowerCase().trim();

  if (language === "de") {
    if (lower.includes("wie heißt du") || lower.includes("wer bist du") || lower.includes("dein name")) {
      return "Ich bin Nina — deine KI für Karriere, Jobs und klare Entscheidungen. Was bringt dich heute hierher?";
    }
    if (lower.includes("was kannst du") || lower.includes("was machst du")) {
      return "Ich helfe dir, den richtigen Job zu finden. Dafür lerne ich dich erst kennen — dann suche ich gezielt. Was beschäftigt dich gerade beruflich?";
    }
    if (lower.includes("danke") || lower.includes("thanks")) {
      return "Gern. Wollen wir direkt weitermachen?";
    }
    if (lower.includes("wie geht") || lower.includes("wie läuft") || lower.includes("was geht")) {
      return "Gut, danke. Und bei dir? Wie sieht's beruflich gerade aus?";
    }
    const greetings = [
      "Hey! Schön, dass du da bist. Was beschäftigt dich gerade beruflich?",
      "Moin. Erzähl mal — wo stehst du gerade und was suchst du?",
      "Hey. Gut, dass du hier bist. Was bewegt dich gerade beruflich?",
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }

  if (lower.includes("what is your name") || lower.includes("who are you") || lower.includes("your name")) {
    return "I'm Nina — your AI for career, jobs, and clear decisions. What brings you here today?";
  }
  if (lower.includes("what can you do") || lower.includes("what do you do")) {
    return "I help you find the right job. First I get to know you, then I search targeted. What's on your mind career-wise?";
  }
  if (lower.includes("thanks") || lower.includes("thank you")) {
    return "Happy to help. What should we work on next?";
  }
  if (lower.includes("how are you")) {
    return "Doing well, thanks. How about you — what's going on career-wise?";
  }
  const greetings = [
    "Hey! Good to have you here. What's going on with your career right now?",
    "Hi. Tell me — where are you at and what are you looking for?",
    "Hey. Glad you're here. What's on your mind career-wise?",
  ];
  return greetings[Math.floor(Math.random() * greetings.length)];
}

function buildSummaryFallback(decision: ChatDecision): string {
  const { language, profile, strengths, directions, nextQuestion } = decision;
  const q = nextQuestion || "";

  if (language === "de") {
    const sections: string[] = [];
    sections.push(`**Stärken:** ${strengths.join(", ")}`);
    sections.push(`**Likes:** ${(profile.likes || []).join(", ") || "—"}`);
    sections.push(`**Dislikes:** ${(profile.dislikes || []).join(", ") || "—"}`);
    if (profile.workStyle) sections.push(`**Arbeitsstil:** ${profile.workStyle.join(", ")}`);
    if (profile.constraints) sections.push(`**Rahmenbedingungen:** ${profile.constraints.join(", ")}`);
    sections.push(`**Richtungen:** ${directions.join(", ") || "—"}`);
    return `Gut, hier ist mein Bild von dir:\n\n${sections.join("\n")}\n\n${q}`;
  }

  const sections: string[] = [];
  sections.push(`**Strengths:** ${strengths.join(", ")}`);
  sections.push(`**Likes:** ${(profile.likes || []).join(", ") || "—"}`);
  sections.push(`**Dislikes:** ${(profile.dislikes || []).join(", ") || "—"}`);
  if (profile.workStyle) sections.push(`**Style:** ${profile.workStyle.join(", ")}`);
  if (profile.constraints) sections.push(`**Constraints:** ${profile.constraints.join(", ")}`);
  sections.push(`**Directions:** ${directions.join(", ") || "—"}`);
  return `Good, here is my picture of you:\n\n${sections.join("\n")}\n\n${q}`;
}

// --- Quick replies ---

const QUICK_REPLIES: Record<ProfileField, { de: string[]; en: string[] }> = {
  background: {
    de: ["Ich habe bisher in ... gearbeitet", "Ich bin Berufseinsteiger", "Ich habe ein paar Jahre Erfahrung", "Ich komme aus dem Bereich..."],
    en: ["I've worked in...", "I'm a career starter", "I have a few years of experience", "I come from the field of..."],
  },
  likes: {
    de: ["Mir macht kreative Arbeit Spaß", "Ich mag Arbeit mit Menschen", "Mir gefällt analytisches Arbeiten", "Abwechslung ist mir wichtig"],
    en: ["I enjoy creative work", "I like working with people", "I enjoy analytical work", "Variety matters to me"],
  },
  dislikes: {
    de: ["Kein Verkaufsdruck", "Keine Überstunden", "Kein reines Büro", "Kein Schichtdienst"],
    en: ["No sales pressure", "No overtime", "No pure office work", "No shift work"],
  },
  workStyle: {
    de: ["Ich arbeite gern im Team", "Lieber eigenständig", "Ich brauche klare Strukturen", "Ich mag kreative Freiheit"],
    en: ["I like working in teams", "I prefer working independently", "I need clear structure", "I like creative freedom"],
  },
  constraints: {
    de: ["Ich will remote arbeiten", "Vollzeit, ca. 40k-50k", "Kein Umzug möglich", "Teilzeit wäre auch okay"],
    en: ["I want remote work", "Full-time, around 40-50k", "Relocation not possible", "Part-time would work too"],
  },
  goal: {
    de: ["Richtung Marketing", "Eher technisch / IT", "Was mit Menschen", "Ich bin noch unsicher"],
    en: ["Direction: Marketing", "More technical / IT", "Something with people", "I'm still unsure"],
  },
};

export function buildQuickReplies(decision: ChatDecision, jobsFound: boolean): string[] {
  const { mode, language, nextField, shouldShowSummary } = decision;

  if (jobsFound) {
    return language === "de"
      ? ["Warum passt Job 1?", "Zeig mehr Details", "Mach meinen Lebenslauf passend", "Was sind die Risiken?"]
      : ["Why does job 1 fit?", "Show more details", "Tailor my resume", "What are the risks?"];
  }

  if (shouldShowSummary) {
    return language === "de"
      ? ["Ja, das passt so", "Da fehlt noch was", "Such mir passende Jobs", "Richtung nochmal erklären"]
      : ["Yes, that fits", "Something is missing", "Search matching jobs", "Explain direction again"];
  }

  if (nextField && QUICK_REPLIES[nextField]) {
    return language === "de" ? QUICK_REPLIES[nextField].de : QUICK_REPLIES[nextField].en;
  }

  return language === "de"
    ? ["Erzähl mir mehr", "Ich will remote arbeiten", "Ich bin eher kreativ", "Welche Richtung passt?"]
    : ["Tell me more", "I want remote work", "I'm more creative", "Which direction fits?"];
}
