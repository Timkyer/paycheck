/**
 * Intent detection — classifies every message into a single intent.
 * Uses fuzzy matching: stems, partial words, synonyms, pattern groups.
 * Never relies on exact string equality alone.
 */

import { MessageIntent } from "./types";

// ============================================================
// HELPERS
// ============================================================

/** Check if text contains ANY of the patterns (substring match). */
function hasAny(text: string, patterns: string[]): boolean {
  return patterns.some((p) => text.includes(p));
}

/** Check if the text IS one of the patterns (short exact match). */
function isExact(text: string, patterns: string[]): boolean {
  return patterns.includes(text);
}

/** Check if text STARTS WITH any of the patterns. */
function startsAny(text: string, patterns: string[]): boolean {
  return patterns.some((p) => text.startsWith(p));
}

/** Strip punctuation and extra whitespace for fuzzy matching. */
function normalize(text: string): string {
  return text.toLowerCase().trim().replace(/[!?.,:;…]+/g, " ").replace(/\s+/g, " ").trim();
}

// Words that can follow a greeting but are NOT real content
const GREETING_FILLERS = new Set([
  "nina", "du", "dir", "ab", "da", "so", "mal", "alle", "leute",
  "moin", "hey", "hi", "yo", "jo", "na", "alter",
]);

/** Check if after removing a greeting prefix, there's real content left. */
function hasContentAfterGreeting(text: string): boolean {
  const greetings = ["moin", "moinsen", "hey", "heyy", "heyyy", "hi", "hii", "hallo", "yo", "jo", "na", "hello", "sup"];
  for (const g of greetings) {
    if (text.startsWith(g)) {
      const rest = text.slice(g.length).replace(/[^a-zäöüß ]/g, "").trim();
      // Filter out filler words
      const words = rest.split(/\s+/).filter((w) => w.length > 0 && !GREETING_FILLERS.has(w));
      if (words.length > 0 && words.join("").length > 3) return true;
    }
  }
  return false;
}

// ============================================================
// INTENT: SMALLTALK
// ============================================================

const SMALLTALK_EXACT = [
  "hallo", "hey", "hi", "moin", "moinsen", "servus", "yo", "jo", "na",
  "nabend", "hello", "sup", "thanks", "thank you", "danke", "ok", "okay",
  "alles klar", "wie gehts", "wie geht's", "was geht", "wie läufts",
  "wie läuft's", "na du", "hey du", "hi du", "hey hey", "hi hi",
  "guten morgen", "guten tag", "guten abend", "good morning",
  "was geht ab", "was geht so", "jo moin", "hey yo", "na was geht",
];

const SMALLTALK_CONTAINS = [
  "wer bist du", "wie heißt du", "wie heisst du", "wie ist dein name",
  "was bist du", "bist du eine ki", "bist du ein bot", "bist du echt",
  "what is your name", "what's your name", "who are you",
  "how are you", "wie geht es dir", "wie gehts dir", "wie geht's dir",
  "was kannst du", "what can you do", "was machst du", "what do you do",
  "kannst du mir helfen", "can you help",
];

function isSmalltalk(text: string): boolean {
  const n = normalize(text);

  // Exact short match
  if (isExact(n, SMALLTALK_EXACT)) return true;

  // Contains a smalltalk question
  if (hasAny(n, SMALLTALK_CONTAINS)) return true;

  // Starts with greeting but NO real content after it
  const greetStarts = ["moin", "moinsen", "hey", "heyy", "heyyy", "hi", "hii", "hallo", "yo", "jo", "na", "hello", "sup"];
  for (const g of greetStarts) {
    if (n.startsWith(g)) {
      if (!hasContentAfterGreeting(n)) return true;
    }
  }

  return false;
}

// ============================================================
// INTENT: VAGUE / LOW-EFFORT
// ============================================================

const VAGUE_EXACT = [
  "nichts", "nix", "keine ahnung", "weiß nicht", "weiß ich nicht",
  "weiss nicht", "weiss ich nicht", "k a", "ka", "egal", "pff",
  "hmm", "hm", "naja", "kp", "kein plan", "keinen plan", "nö",
  "nothing", "dunno", "don't know", "idk", "no idea", "not sure",
  "no clue", "whatever", "meh", "nope", "passt schon", "mir egal",
  "wüsste nicht", "fällt mir nichts ein",
];

const VAGUE_STEMS = [
  "keine ahnung", "weiß nicht", "weiss nicht", "kein plan",
  "keinen plan", "kp", "nichts besonder", "nichts konkret",
  "nicht wirklich", "not really", "can't think", "fällt mir nicht",
  "hab keine", "no real",
];

// Short words that are VALID answers, not vague
const VALID_SHORT = new Set([
  "ja", "yes", "nein", "no", "ux", "ui", "it", "hr", "ok", "okay",
  "bwl", "vwl", "bau", "bio", "pr", "pm",
]);

function isVague(text: string): boolean {
  const n = normalize(text);
  if (VALID_SHORT.has(n)) return false;
  if (n.length <= 2) return true;
  if (isExact(n, VAGUE_EXACT)) return true;
  if (VAGUE_STEMS.some((s) => n.startsWith(s) || n.includes(s))) return true;
  return false;
}

// ============================================================
// INTENT: INTEREST (positive / negative)
// ============================================================

const POSITIVE_INTEREST_STEMS = [
  "ich mag", "ich liebe", "mir gefällt", "mir macht spaß", "ich genieße",
  "ich find gut", "ich finde gut", "mich interessiert", "mich reizt",
  "das finde ich", "das mag ich", "das gefällt mir", "begeistert mich",
  "ich steh auf", "i like", "i love", "i enjoy", "i'm into",
  "interessiert mich", "fasziniert mich", "zieht mich an",
  "spaß", "gerne", "gern", "cool find", "cool finde",
  "energie gibt mir", "energie gibt",
];

const NEGATIVE_INTEREST_STEMS = [
  "ich hasse", "ich mag nicht", "nervt", "stört mich", "geht gar nicht",
  "auf keinen fall", "bloß nicht", "will nicht", "hasse",
  "stresst mich", "macht mich fertig", "kotzt mich an", "ätzend",
  "i hate", "i don't like", "can't stand", "drives me crazy",
  "genervt", "frustriert", "anstrengend", "toxic", "toxisch",
  "kein bock", "keinen bock", "null bock",
];

function isPositiveInterest(text: string): boolean {
  const n = normalize(text);
  return POSITIVE_INTEREST_STEMS.some((s) => n.includes(s));
}

function isNegativeInterest(text: string): boolean {
  const n = normalize(text);
  return NEGATIVE_INTEREST_STEMS.some((s) => n.includes(s));
}

// ============================================================
// INTENT: CONSTRAINT
// ============================================================

const CONSTRAINT_STEMS = [
  "remote", "homeoffice", "home office", "hybrid", "vor ort", "onsite",
  "büro", "office", "teilzeit", "vollzeit", "part-time", "full-time",
  "gehalt", "salary", "verdien", "earn", "euro", "€", "brutto", "netto",
  "pendelzeit", "pendeln", "commute", "fahrt", "anfahrt",
  "umzug", "umziehen", "relocat",
  "kein umzug", "nicht umziehen",
  "stunden", "hours", "woche", "week",
  "berlin", "hamburg", "münchen", "köln", "frankfurt", "stuttgart",
  "düsseldorf", "deutschland", "germany",
  "nur in", "maximal", "mindestens", "höchstens",
];

function isConstraint(text: string): boolean {
  const n = normalize(text);
  return CONSTRAINT_STEMS.some((s) => n.includes(s));
}

// ============================================================
// INTENT: GOAL
// ============================================================

const GOAL_STEMS = [
  "ich will", "ich möchte", "ich suche", "mich interessiert",
  "i want", "i'm looking", "i'd like", "looking for",
  "in richtung", "richtung", "branche", "bereich",
  "als ", "job als", "stelle als", "position als",
  "will werden", "will arbeiten als", "will arbeiten in",
  "möchte werden", "möchte arbeiten",
  "ziel ist", "mein ziel", "traum", "traumjob", "dream job",
];

const GOAL_FIELDS = [
  "marketing", "sales", "vertrieb", "design", "ux", "ui", "frontend",
  "backend", "software", "data", "content", "social media", "hr",
  "personal", "beratung", "consulting", "finanzen", "recht", "legal",
  "pflege", "logistik", "handwerk", "gastronomie", "erzieh", "pädagog",
  "customer success", "project management", "projektmanagement",
  "business development",
];

function isGoal(text: string): boolean {
  const n = normalize(text);
  // Direct goal statement
  if (GOAL_STEMS.some((s) => n.includes(s))) return true;
  // Mentions a specific field with directional language
  if (GOAL_FIELDS.some((f) => n.includes(f)) && hasAny(n, ["will", "möchte", "suche", "interessiert", "richtung", "want", "looking", "job"])) return true;
  return false;
}

// ============================================================
// INTENT: DIRECT RESULTS REQUEST (broad)
// ============================================================

// Explicit job/stellen phrasing
const JOB_KEYWORDS = [
  "such mir", "suche jobs", "finde jobs", "finde stellen",
  "zeig mir jobs", "zeig mir stellen", "zeig jobs", "zeig stellen",
  "gib mir jobs", "gib mir stellen",
  "jobangebote", "stellenangebote",
  "jobs in", "stellen in", "jobs für", "stellen für",
  "find jobs", "show me jobs", "search jobs", "show jobs",
  "kannst du jobs", "kannst du stellen",
  "job suchen", "stellen suchen", "jobs suchen",
  "hast du jobs", "gibt es jobs", "gibt es stellen",
  "zeig mir was", "gib mir was",
];

// Natural "I want results now" phrasing (no exact "jobs" word needed)
const DIRECT_RESULTS_STEMS = [
  "will jetzt was sehen", "will direkt was sehen",
  "will jetzt ergebnisse", "will direkt ergebnisse",
  "will jetzt was konkretes", "will jetzt was handfestes",
  "will direkt was konkretes", "will jetzt konkrete",
  "brauch jetzt konkrete", "brauch konkrete vorschläge",
  "brauch jetzt vorschläge", "brauch jetzt angebote",
  "gib mir einfach was", "zeig einfach was",
  "such mir direkt was", "such mir jetzt was",
  "such direkt was raus", "such jetzt was raus",
  "will direkt angebote", "will jetzt angebote",
  "zeig mir direkt", "zeig mir jetzt",
  "gib mir direkt", "gib mir jetzt",
  "her damit", "hau raus", "zeig her",
  "show me something", "give me results", "find me something",
  "i want results", "show results", "give me options",
  "just show me", "show me what you got",
];

function isJobRequest(text: string): boolean {
  const n = normalize(text);
  if (JOB_KEYWORDS.some((s) => n.includes(s))) return true;
  if (DIRECT_RESULTS_STEMS.some((s) => n.includes(s))) return true;
  return false;
}

// ============================================================
// INTENT: APPLICATION REQUEST
// ============================================================

const APP_STEMS = [
  "lebenslauf", "anschreiben", "bewerbung", "cv", "cover letter",
  "resume", "application", "rewrite my cv", "schreib meinen",
  "mach mein anschreiben", "interview vorber", "interview prep",
  "bereite mich", "prepare me",
];

function isApplicationRequest(text: string): boolean {
  const n = normalize(text);
  return APP_STEMS.some((s) => n.includes(s));
}

// ============================================================
// INTENT: CONFIRMATION
// ============================================================

const CONFIRM_EXACT = [
  "ja", "passt", "stimmt", "genau", "richtig", "klar", "los", "mach",
  "okay", "ok", "yes", "correct", "sure", "go", "gerne", "bitte",
  "jap", "jo", "klar doch", "auf jeden", "safe",
];

const CONFIRM_PHRASES = [
  "passt so", "ja passt", "ja genau", "stimmt so", "such mir", "zeig mir",
  "such jobs", "find jobs", "show me", "search jobs", "los geht",
  "ja bitte", "mach mal", "ja los", "ja gerne", "klingt gut",
  "sieht gut aus", "looks good", "that fits", "let's go",
  "ja mach", "ja zeig", "mach einfach", "hau raus", "zeig her",
  "her damit", "ja bitte", "auf jeden fall", "ja klar",
  "ja passt so", "ja genau so",
];

// Decline phrases — user wants better quality first
const DECLINE_PHRASES = [
  "nein", "lieber genauer", "erst genauer", "frag weiter",
  "lieber bessere treffer", "noch nicht", "warte",
  "erstmal weiter", "lieber noch fragen", "nee",
  "not yet", "keep asking", "wait", "better results first",
];

function isConfirmation(text: string): boolean {
  const n = normalize(text);
  // Check decline first — "nein" is not a confirmation
  if (DECLINE_PHRASES.some((p) => n === p || n.startsWith(p))) return false;
  if (isExact(n, CONFIRM_EXACT)) return true;
  if (CONFIRM_PHRASES.some((p) => n.includes(p))) return true;
  return false;
}

function isDecline(text: string): boolean {
  const n = normalize(text);
  return DECLINE_PHRASES.some((p) => n === p || n.startsWith(p) || n.includes(p));
}

// ============================================================
// MAIN CLASSIFIER
// ============================================================

/**
 * Classify a user message into a single intent.
 * Priority order matters — more specific intents win over general ones.
 */
export function classifyIntent(text: string): MessageIntent {
  const n = normalize(text);

  // 1. Check for compound messages: greeting + real content
  //    "hi, ich suche einen marketing job" → goal, not smalltalk
  if (hasContentAfterGreeting(n)) {
    // Strip the greeting and re-classify the rest
    const greetings = ["moin", "moinsen", "hey", "heyy", "heyyy", "hi", "hii", "hallo", "yo", "jo", "na", "hello", "sup"];
    let rest = n;
    for (const g of greetings) {
      if (rest.startsWith(g)) {
        rest = rest.slice(g.length).replace(/^[^a-zäöüß]+/, "").trim();
        break;
      }
    }
    if (rest.length > 3) {
      // Classify the content part
      if (isJobRequest(rest)) return "job_request";
      if (isApplicationRequest(rest)) return "application_request";
      if (isGoal(rest)) return "goal";
      if (isConstraint(rest)) return "constraint";
      if (isNegativeInterest(rest)) return "interest_negative";
      if (isPositiveInterest(rest)) return "interest_positive";
    }
  }

  // 2. Pure smalltalk (no real content)
  if (isSmalltalk(n)) return "smalltalk";

  // 3. Vague / low-effort
  if (isVague(n)) return "vague";

  // 4. Specific intents (most specific first)
  if (isJobRequest(n)) return "job_request";
  if (isApplicationRequest(n)) return "application_request";
  if (isGoal(n)) return "goal";
  if (isDecline(n)) return "decline";
  if (isConfirmation(n)) return "confirmation";
  if (isConstraint(n)) return "constraint";
  if (isNegativeInterest(n)) return "interest_negative";
  if (isPositiveInterest(n)) return "interest_positive";

  // 5. Default: it's an answer to Nina's question
  return "answer";
}

// ============================================================
// CONVENIENCE EXPORTS (backward-compatible)
// ============================================================

export function detectSmalltalkIntent(text: string): boolean {
  return classifyIntent(text) === "smalltalk";
}

export function detectLowEffort(text: string): boolean {
  return classifyIntent(text) === "vague";
}

export function detectJobRequest(text: string): boolean {
  return classifyIntent(text) === "job_request";
}

export function detectApplicationRequest(text: string): boolean {
  return classifyIntent(text) === "application_request";
}

export function detectSummaryConfirmation(text: string): boolean {
  return classifyIntent(text) === "confirmation";
}

export function detectClearGoal(text: string): string | null {
  return classifyIntent(text) === "goal" ? text.trim() : null;
}

export function detectLanguage(text: string): "de" | "en" {
  const lower = text.toLowerCase();
  const deWords = ["ich", "du", "und", "oder", "nicht", "suche", "bewerbung", "hallo", "möchte", "brauche", "heißt", "hilfe", "arbeiten", "beruflich", "moin"];
  const enWords = ["i", "you", "and", "or", "not", "application", "resume", "hello", "need", "want", "english", "help", "career", "work", "looking"];
  const de = deWords.filter((w) => lower.includes(w)).length;
  const en = enWords.filter((w) => lower.includes(w)).length;
  return de >= en ? "de" : "en";
}
