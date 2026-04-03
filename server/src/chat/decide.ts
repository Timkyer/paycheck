/**
 * Central state machine: one function, one decision, no side effects.
 *
 * Flow:
 *   smalltalk? → MODE 1: SMALLTALK
 *   profile incomplete? → MODE 2: DISCOVERY
 *   profile complete, no summary shown yet? → MODE 3: ANALYSIS
 *   profile complete, summary shown, user confirms? → MODE 4: MATCHING
 *
 * HARD GATE: shouldSearchJobs is ONLY true in MODE 4.
 */

import { ChatMessage, ChatDecision, ClientProfile, ProfileField, ProfileEnrichment } from "./types";
import {
  classifyIntent, detectLanguage,
} from "./detect";
import {
  extractProfileSignals, profileComplete, getMissingFields,
  getNextMissingField, extractStrengthsAndDirections,
} from "./profile";
import { extractSignals, extractConversationSignals } from "./signals";

// ============================================================
// SUMMARY DETECTION
// ============================================================

function previousMessageWasSummary(messages: ChatMessage[]): boolean {
  const last = [...messages].reverse().find((m) => m.role === "assistant");
  if (!last) return false;
  const c = last.content;
  return (
    (c.includes("Stärken") && c.includes("Richtung")) ||
    (c.includes("Strengths") && c.includes("Direction")) ||
    c.includes("Bild von dir") || c.includes("picture of you") ||
    c.includes("Profil-Analyse") || c.includes("profile analysis") ||
    c.includes("Hier ist mein Bild") || c.includes("Here is my picture")
  );
}

// ============================================================
// FOLLOW-UP QUESTIONS PER FIELD
// ============================================================

type FieldConfig = { questionDe: string; questionEn: string };

const FIELD_QUESTIONS: Record<ProfileField, FieldConfig> = {
  background: {
    questionDe: "Was hast du bisher beruflich gemacht — oder was waren deine wichtigsten Erfahrungen?",
    questionEn: "What have you done professionally so far — or what were your most important experiences?",
  },
  likes: {
    questionDe: "Wenn du an gute Arbeitstage denkst: Was hat dir daran wirklich Spaß gemacht?",
    questionEn: "When you think about good work days: what did you genuinely enjoy about them?",
  },
  dislikes: {
    questionDe: "Was hat dich an bisherigen Jobs am meisten genervt oder gestresst?",
    questionEn: "What annoyed or stressed you most in previous jobs?",
  },
  workStyle: {
    questionDe: "Arbeitest du lieber im Team oder eigenständig? Brauchst du klare Strukturen oder eher Freiraum?",
    questionEn: "Do you prefer working in a team or independently? Do you need clear structure or more freedom?",
  },
  constraints: {
    questionDe: "Wie sieht dein Rahmen aus — Ort, remote/hybrid/vor Ort, Gehaltsvorstellung, Arbeitszeit?",
    questionEn: "What's your framework — location, remote/hybrid/onsite, salary expectations, working hours?",
  },
  goal: {
    questionDe: "Gibt es eine bestimmte Branche, Rolle oder Richtung, die dich anzieht?",
    questionEn: "Is there a specific industry, role, or direction that attracts you?",
  },
};

function buildFollowUpQuestion(field: ProfileField, language: "de" | "en"): string {
  const config = FIELD_QUESTIONS[field];
  return language === "de" ? config.questionDe : config.questionEn;
}

// ============================================================
// CONVERSATION DEPTH
// ============================================================

function countSubstantiveMessages(messages: ChatMessage[]): number {
  return messages.filter((m) => {
    if (m.role !== "user") return false;
    const t = m.content.trim();
    if (t.length <= 5) return false;
    const i = classifyIntent(t);
    if (i === "smalltalk" || i === "vague") return false;
    return true;
  }).length;
}

// ============================================================
// SPECIAL CASE: CLEAR GOAL
// ============================================================

/**
 * When user states a clear goal upfront (e.g. "Ich will ins Marketing"),
 * we need fewer fields before allowing analysis. Specifically:
 * - goal is already filled from their statement
 * - we still need: constraints + at least 1 of (likes, dislikes, workStyle)
 * This is NOT a bypass — it's a shorter but still validated path.
 */
const CLEAR_GOAL_REQUIRED: ProfileField[] = ["constraints"];
const CLEAR_GOAL_NEED_ONE_OF: ProfileField[] = ["likes", "dislikes", "workStyle"];

function clearGoalReady(profile: import("./types").ProfileData): boolean {
  if (!profile.goal) return false;
  if (!profile.constraints) return false;
  const hasOneOf = CLEAR_GOAL_NEED_ONE_OF.some((f) => profile[f] !== null);
  return hasOneOf;
}

function getClearGoalNextField(profile: import("./types").ProfileData, language: "de" | "en"): { field: ProfileField; question: string } | null {
  // First check constraints
  if (!profile.constraints) {
    return { field: "constraints", question: buildFollowUpQuestion("constraints", language) };
  }
  // Then check if we have at least one of likes/dislikes/workStyle
  const hasOneOf = CLEAR_GOAL_NEED_ONE_OF.some((f) => profile[f] !== null);
  if (!hasOneOf) {
    // Ask about likes as default validation question
    return {
      field: "likes",
      question: language === "de"
        ? "Bevor ich dir dazu Jobs zeige — was gefällt dir an Arbeit generell? Was gibt dir Energie?"
        : "Before I show you jobs for that — what do you enjoy about work in general? What gives you energy?",
    };
  }
  return null;
}

// ============================================================
// ENRICHMENT — deeper understanding layers
// ============================================================

function buildEnrichment(
  profile: import("./types").ProfileData,
  currentSignals: string[],
  conversationSignals: string[],
  latestMessage: string,
  depth: number
): ProfileEnrichment {
  const allSignals = [...new Set([...currentSignals, ...conversationSignals])];

  // Energy sources — derived from likes + positive signals
  const energySources: string[] = [];
  if (allSignals.includes("creativity")) energySources.push("Kreatives Arbeiten");
  if (allSignals.includes("people")) energySources.push("Menschenkontakt");
  if (allSignals.includes("strategy")) energySources.push("Strategisches Denken");
  if (allSignals.includes("independence")) energySources.push("Eigenständigkeit");
  if (allSignals.includes("focus")) energySources.push("Tiefe Konzentration");
  if (allSignals.includes("variety")) energySources.push("Abwechslung");
  if (allSignals.includes("meaning")) energySources.push("Sinnhaftigkeit");
  if (allSignals.includes("growth")) energySources.push("Wachstum/Lernen");
  if (profile.likes) energySources.push(...profile.likes.slice(0, 3));

  // Stress triggers — derived from dislikes + negative signals
  const stressTriggers: string[] = [];
  if (allSignals.includes("calm")) stressTriggers.push("Hoher Druck");
  if (allSignals.includes("security")) stressTriggers.push("Unsicherheit");
  if (profile.dislikes) stressTriggers.push(...profile.dislikes.slice(0, 3));

  // Decision type
  let decisionType: string | null = null;
  if (allSignals.includes("structure") || allSignals.includes("strategy")) decisionType = "analytical";
  else if (allSignals.includes("creativity") || allSignals.includes("independence")) decisionType = "intuitive";

  // Contradiction detection — compare what user claims vs behavioral signals
  const contradictions: string[] = [];
  const lower = latestMessage.toLowerCase();

  // "I'm creative" but signals show strong structure preference
  if ((lower.includes("kreativ") || lower.includes("creative")) && allSignals.includes("structure") && !allSignals.includes("creativity")) {
    contradictions.push("says_creative_but_structured");
  }
  // "I want freedom" but signals show security need
  if ((lower.includes("freiheit") || lower.includes("frei") || lower.includes("freedom")) && allSignals.includes("security")) {
    contradictions.push("wants_freedom_but_needs_security");
  }
  // "I like teamwork" but signals show independence
  if ((lower.includes("team") || lower.includes("zusammen")) && allSignals.includes("independence")) {
    contradictions.push("says_team_but_signals_independence");
  }
  // From conversation history — structured thinker claiming creativity
  if (conversationSignals.includes("structure") && conversationSignals.includes("creativity")) {
    // Not a contradiction — both can coexist, but worth noting
  }

  // Reality check — should Nina challenge an assumption?
  let shouldRealityCheck = false;
  let realityCheckTopic: string | null = null;

  if (lower.includes("kreativ") && !lower.includes("deadline") && !lower.includes("druck")) {
    shouldRealityCheck = true;
    realityCheckTopic = "creative_jobs_have_deadlines";
  }
  if (lower.includes("startup") && (allSignals.includes("security") || allSignals.includes("calm"))) {
    shouldRealityCheck = true;
    realityCheckTopic = "startup_vs_security";
  }
  if (lower.includes("remote") && lower.includes("team")) {
    shouldRealityCheck = true;
    realityCheckTopic = "remote_vs_teamwork";
  }
  if ((lower.includes("führung") || lower.includes("lead")) && !profile.background) {
    shouldRealityCheck = true;
    realityCheckTopic = "leadership_without_experience";
  }

  // Micro test — light behavioral check (max 1-2 per session, only in discovery)
  let shouldMicroTest = false;
  let microTestType: string | null = null;

  // Only trigger micro tests between depth 3-5 (not too early, not too late)
  if (depth >= 3 && depth <= 5) {
    if (allSignals.includes("creativity") && !allSignals.includes("structure") && Math.random() < 0.4) {
      shouldMicroTest = true;
      microTestType = "creativity";
    } else if (allSignals.includes("strategy") && Math.random() < 0.3) {
      shouldMicroTest = true;
      microTestType = "priority";
    } else if (allSignals.includes("calm") && Math.random() < 0.3) {
      shouldMicroTest = true;
      microTestType = "stress";
    }
  }

  return {
    energySources: [...new Set(energySources)].slice(0, 5),
    stressTriggers: [...new Set(stressTriggers)].slice(0, 5),
    decisionType,
    contradictions,
    shouldRealityCheck,
    realityCheckTopic,
    shouldMicroTest,
    microTestType,
  };
}

// ============================================================
// MAIN DECISION FUNCTION
// ============================================================

export function decideChatMode(
  latestMessage: string,
  messages: ChatMessage[],
  clientProfile?: ClientProfile
): ChatDecision {
  const language = clientProfile?.language || detectLanguage(latestMessage);
  const intent = classifyIntent(latestMessage);
  const isSmalltalk = intent === "smalltalk";
  const isLowEffort = intent === "vague";
  const wantsJobs = intent === "job_request";
  const profile = extractProfileSignals(messages, clientProfile);
  const isComplete = profileComplete(profile);
  const missing = getMissingFields(profile);
  const nextField = getNextMissingField(profile);
  const { strengths, directions } = extractStrengthsAndDirections(profile);
  const conversationDepth = countSubstantiveMessages(messages);

  // Extract signals from latest message and full conversation
  const messageSignals = extractSignals(latestMessage);
  const userTexts = messages.filter((m) => m.role === "user").map((m) => m.content);
  const convSignals = extractConversationSignals(userTexts);
  const signals = messageSignals.length > 0 ? messageSignals : convSignals;

  // Build enrichment data
  const enrichment = buildEnrichment(profile, signals, convSignals, latestMessage, conversationDepth);

  // Shared base for all returns
  const base = { language, profile, enrichment, strengths, directions, conversationDepth, signals, latestMessage, intent, matchConfidence: "none" as const };

  // ============================================================
  // MODE 1: SMALLTALK
  // ============================================================
  if (isSmalltalk) {
    return {
      ...base,
      mode: "smalltalk",
      missingFields: missing,
      nextField,
      isLowEffort: false,
      shouldSearchJobs: false,
      shouldShowSummary: false,
    };
  }

  // ============================================================
  // JOB REQUEST — user wants results NOW
  // ============================================================
  // Helper: did Nina offer early jobs in the last message?
  const ninaOfferedEarly = messages.some((m) => m.role === "assistant" && (
    m.content.includes("erste Jobs") || m.content.includes("erste Ergebnisse") ||
    m.content.includes("early results") || m.content.includes("first options") ||
    m.content.includes("Willst du trotzdem") || m.content.includes("Want to see")
  ));

  if (wantsJobs) {
    if (isComplete) {
      console.log("🎯 FULL MATCH — profile complete");
      return { ...base, mode: "matching", missingFields: [], nextField: null, isLowEffort: false, shouldSearchJobs: true, shouldShowSummary: false, matchConfidence: "full" as const };
    }
    // Incomplete → show offer text first, do NOT fetch yet
    console.log("📋 OFFER EARLY — showing confirmation text");
    return { ...base, mode: "offer_early", missingFields: missing, nextField, isLowEffort: false, shouldSearchJobs: false, shouldShowSummary: false, matchConfidence: "none" as const };
  }

  // User confirms after Nina offered early match → NOW fetch
  if (intent === "confirmation" && ninaOfferedEarly) {
    console.log("🎯 EARLY MATCH — user confirmed, fetching");
    return { ...base, mode: "early_match", missingFields: missing, nextField, isLowEffort: false, shouldSearchJobs: true, shouldShowSummary: false, matchConfidence: "early" as const };
  }

  // User confirms after analysis/summary
  if (intent === "confirmation" && isComplete) {
    return { ...base, mode: "matching", missingFields: [], nextField: null, isLowEffort: false, shouldSearchJobs: true, shouldShowSummary: false, matchConfidence: "full" as const };
  }

  // User declines → continue interview
  if (intent === "decline" && ninaOfferedEarly) {
    return { ...base, mode: "discovery", missingFields: missing, nextField, isLowEffort: false, shouldSearchJobs: false, shouldShowSummary: false, nextQuestion: nextField ? buildFollowUpQuestion(nextField, language) : undefined };
  }

  // ============================================================
  // DISCOVERY — profile incomplete, no job request
  // ============================================================
  if (!isComplete) {
    return {
      ...base,
      mode: "discovery",
      missingFields: missing,
      nextField,
      isLowEffort,
      shouldSearchJobs: false,
      shouldShowSummary: false,
      nextQuestion: nextField ? buildFollowUpQuestion(nextField, language) : undefined,
    };
  }

  // ============================================================
  // ANALYSIS — profile complete, no job request, no confirmation
  // ============================================================
  return {
    ...base,
    mode: "analysis",
    missingFields: [],
    nextField: null,
    isLowEffort: false,
    shouldSearchJobs: false,
    shouldShowSummary: true,
    nextQuestion: language === "de"
      ? "Passt das so? Dann suche ich dir gezielt passende Jobs."
      : "Does that fit? Then I'll search for targeted matching jobs.",
  };

  // Unreachable fallback
  return {
    ...base,
    mode: "discovery",
    missingFields: missing,
    nextField,
    isLowEffort: false,
    shouldSearchJobs: false,
    shouldShowSummary: false,
  };
}
