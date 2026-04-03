/**
 * Profile extraction and completeness checking.
 * Pure functions — no GPT calls, no side effects.
 *
 * CRITICAL: Only scans USER messages, never assistant messages.
 * Otherwise Nina's own questions ("Arbeitest du lieber im Team?")
 * would falsely fill profile fields.
 */

import { ProfileData, ProfileField, ALL_PROFILE_FIELDS, emptyProfile, ChatMessage } from "./types";

// ============================================================
// KEYWORD MAPS
// ============================================================

const FIELD_MAP: [string, string][] = [
  ["marketing", "Marketing"], ["content", "Content"], ["brand", "Brand / Kommunikation"],
  ["social media", "Social Media"], ["vertrieb", "Vertrieb"], ["sales", "Sales"],
  ["business development", "Business Development"], ["ux", "UX"], ["ui", "UI"],
  ["design", "Design"], ["frontend", "Frontend"], ["backend", "Backend"],
  ["developer", "Software Development"], ["software", "Software Development"],
  ["react", "Frontend / React"], ["data", "Data / Analyse"], ["operations", "Operations"],
  ["customer success", "Customer Success"], ["projekt", "Projektmanagement"],
  ["beratung", "Beratung"], ["consulting", "Consulting"], ["pflege", "Pflege / Gesundheit"],
  ["erzieh", "Erziehung / Pädagogik"], ["handwerk", "Handwerk"], ["logistik", "Logistik"],
  ["gastronomie", "Gastronomie"], ["personal", "Personal / HR"], ["hr ", "HR"],
  ["finanzen", "Finanzen"], ["buchhaltung", "Buchhaltung"], ["recht", "Recht / Legal"],
];

const SKILL_MAP: [string, string][] = [
  ["kommunikation", "Kommunikation"], ["communication", "Communication"],
  ["kreativ", "Kreativität"], ["creative", "Creativity"],
  ["analyt", "Analytisches Denken"], ["organisiert", "Struktur"],
  ["strukturiert", "Struktur"], ["kunden", "Kundenkontakt"],
  ["customer", "Customer Communication"], ["react", "React"],
  ["typescript", "TypeScript"], ["javascript", "JavaScript"],
  ["figma", "Figma"], ["excel", "Excel"], ["führung", "Führungskompetenz"],
  ["leadership", "Leadership"], ["schreib", "Texten / Schreiben"],
];

const LIKE_MAP: [string, string][] = [
  ["kreativ", "Kreative Arbeit"], ["menschen", "Arbeit mit Menschen"],
  ["kommunikation", "Kommunikation"], ["struktur", "Struktur"],
  ["sichtbar", "Sichtbare Ergebnisse"], ["gestaltung", "Gestaltung"],
  ["strategie", "Strategisches Denken"], ["ideen", "Ideen entwickeln"],
  ["analyt", "Analytische Arbeit"], ["remote", "Flexibles Arbeiten"],
  ["teamarbeit", "Teamarbeit"], ["verantwortung", "Verantwortung"],
  ["abwechslung", "Abwechslung"], ["eigenverantwort", "Eigenverantwortung"],
  ["spaß", "Spaß an der Arbeit"], ["freude", "Freude an der Arbeit"],
  ["mag", "Positive Arbeitsaspekte"], ["gefällt", "Positive Arbeitsaspekte"],
  ["gern", "Positive Arbeitsaspekte"],
];

const DISLIKE_MAP: [string, string][] = [
  ["eintönig", "Eintönige Arbeit"], ["druck", "Hoher Druck"],
  ["chaos", "Zu viel Chaos"], ["verkaufsdruck", "Verkaufsdruck"],
  ["langweilig", "Langweilige Aufgaben"], ["keine entwicklung", "Zu wenig Entwicklung"],
  ["zu technisch", "Zu technische Arbeit"],
  ["zu viel kundenkontakt", "Zu viel Kundenkontakt"], ["monoton", "Monotone Arbeit"],
  ["stress", "Zu viel Stress"], ["überstunden", "Überstunden"],
  ["kein kundenkontakt", "Kein starker Kundenkontakt"],
  ["kein vertrieb", "Kein Vertrieb"], ["no sales", "No Sales"],
  ["nicht technisch", "Keine technische Rolle"],
  ["kein büro", "Kein reines Vor-Ort-Modell"],
  ["kein schichtdienst", "Kein Schichtdienst"], ["keine überstunden", "Keine Überstunden"],
  ["nicht allein", "Nicht allein arbeiten"], ["kein großkonzern", "Kein Großkonzern"],
  ["kein startup", "Kein Startup"],
  ["nervt", "Negative Arbeitsaspekte"], ["genervt", "Negative Arbeitsaspekte"],
  ["hasse", "Negative Arbeitsaspekte"], ["stört", "Negative Arbeitsaspekte"],
];

const BACKGROUND_INDICATORS = [
  "erfahrung", "experience", "gearbeitet", "arbeite", "praktikum",
  "ausbildung", "studium", "projekt", "beruf", "stelle", "position",
  "gelernt", "war bei", "bin bei", "mache gerade", "gemacht",
  "years", "jahre", "rolle", "berufseinsteiger", "quereinsteiger",
  "career starter", "angefangen", "tätig",
];

const LOCATIONS = [
  "berlin", "hamburg", "münchen", "munich", "köln", "cologne",
  "frankfurt", "stuttgart", "düsseldorf", "deutschland", "germany",
  "wien", "zürich", "leipzig", "dresden", "hannover", "nürnberg",
  "dortmund", "essen", "bremen", "duisburg",
];

// ============================================================
// HELPERS
// ============================================================

function matchKeywords(text: string, map: [string, string][]): string[] {
  const results = new Set<string>();
  for (const [needle, label] of map) {
    if (text.includes(needle)) results.add(label);
  }
  return Array.from(results);
}

function extractLocation(text: string): string | undefined {
  const lower = text.toLowerCase();
  const found = LOCATIONS.find((loc) => lower.includes(loc));
  if (!found) return undefined;
  if (found === "munich") return "München";
  if (found === "cologne") return "Köln";
  if (found === "germany") return "Deutschland";
  return found.charAt(0).toUpperCase() + found.slice(1);
}

/**
 * Get only user messages from conversation, joined as lowercase text.
 * This prevents Nina's own questions from filling profile fields.
 */
function getUserText(messages: ChatMessage[]): string {
  return messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join(" ")
    .toLowerCase();
}

// ============================================================
// MAIN EXTRACTION
// ============================================================

/**
 * Extract profile signals from USER messages only.
 * Returns ProfileData with null for unfilled fields, string[] for filled ones.
 */
export function extractProfileSignals(messages: ChatMessage[], clientProfile?: { location?: string }): ProfileData {
  const userText = getUserText(messages);
  const profile = emptyProfile();

  // --- background ---
  if (BACKGROUND_INDICATORS.some((w) => userText.includes(w))) {
    profile.background = ["Erfahrung erkannt"];
  }

  // --- likes ---
  const likes = [
    ...matchKeywords(userText, LIKE_MAP),
    ...matchKeywords(userText, SKILL_MAP),
  ];
  // Deduplicate generic labels
  const uniqueLikes = [...new Set(likes)].filter((l) => l !== "Positive Arbeitsaspekte" || likes.length === 1);
  if (uniqueLikes.length > 0) profile.likes = uniqueLikes;

  // --- dislikes ---
  const dislikes = matchKeywords(userText, DISLIKE_MAP);
  const uniqueDislikes = [...new Set(dislikes)].filter((l) => l !== "Negative Arbeitsaspekte" || dislikes.length === 1);
  if (uniqueDislikes.length > 0) profile.dislikes = uniqueDislikes;

  // --- workStyle ---
  const styleSignals: string[] = [];
  if (userText.includes("allein") || userText.includes("solo") || userText.includes("alone") || userText.includes("eigenständig")) {
    styleSignals.push("solo");
  } else if (userText.includes("teamarbeit") || userText.includes("im team") || userText.includes("zusammen") || userText.includes("kolleg")) {
    styleSignals.push("team");
  }
  if (userText.includes("strukturiert") || userText.includes("structured") || userText.includes("prozess")) {
    styleSignals.push("structured");
  } else if (userText.includes("kreativ") || userText.includes("frei") || userText.includes("creative") || userText.includes("flexibel")) {
    styleSignals.push("creative");
  }
  if (styleSignals.length > 0) profile.workStyle = styleSignals;

  // --- constraints ---
  const constraintSignals: string[] = [];

  if (userText.includes("remote") || userText.includes("homeoffice")) constraintSignals.push("remote");
  else if (userText.includes("hybrid")) constraintSignals.push("hybrid");
  else if (userText.includes("vor ort") || userText.includes("onsite") || userText.includes("büro")) constraintSignals.push("onsite");

  const loc = clientProfile?.location || extractLocation(userText);
  if (loc) constraintSignals.push(`Ort: ${loc}`);

  const salaryMatch = userText.match(/(\d[\d.]*)\s*(?:k|tsd|euro|€|eur)/);
  if (salaryMatch) constraintSignals.push(`Gehalt: ${salaryMatch[0]}`);
  else if (userText.includes("gehalt") || userText.includes("salary") || userText.includes("verdien")) constraintSignals.push("Gehalt: besprochen");

  if (userText.includes("vollzeit") || userText.includes("full-time") || userText.includes("full time")) constraintSignals.push("Vollzeit");
  else if (userText.includes("teilzeit") || userText.includes("part-time") || userText.includes("part time")) constraintSignals.push("Teilzeit");

  const commuteMatch = userText.match(/(pendel|commut|fahrt|anfahrt).{0,30}(\d+)\s*(min|km|stunde|hour)/);
  if (commuteMatch) constraintSignals.push(`Pendelzeit: ${commuteMatch[0]}`);

  if (userText.includes("kein umzug") || userText.includes("nicht umziehen") || userText.includes("no relocat")) constraintSignals.push("Kein Umzug");
  else if (userText.includes("umzug") || userText.includes("umziehen") || userText.includes("relocat")) constraintSignals.push("Umzug möglich");

  // Education
  if (userText.includes("abitur") || userText.includes("abi")) constraintSignals.push("Bildung: Abitur");
  else if (userText.includes("realschul") || userText.includes("mittlere reife")) constraintSignals.push("Bildung: Realschule");
  else if (userText.includes("hauptschul")) constraintSignals.push("Bildung: Hauptschule");
  if (userText.includes("bachelor") || userText.includes("b.a.") || userText.includes("b.sc.")) constraintSignals.push("Bildung: Bachelor");
  if (userText.includes("master") || userText.includes("m.a.") || userText.includes("m.sc.")) constraintSignals.push("Bildung: Master");
  if (userText.includes("ausbildung") && !userText.includes("suche ausbildung")) constraintSignals.push("Bildung: Ausbildung");

  // Work type preference
  if (userText.includes("suche ausbildung") || userText.includes("ausbildungsplatz")) constraintSignals.push("Sucht: Ausbildung");
  else if (userText.includes("suche studium") || userText.includes("studienplatz") || userText.includes("duales studium")) constraintSignals.push("Sucht: Studium");
  else if (userText.includes("festanstellung") || userText.includes("fester job") || userText.includes("permanent")) constraintSignals.push("Sucht: Festanstellung");
  else if (userText.includes("freelanc") || userText.includes("selbstständig") || userText.includes("selbständig")) constraintSignals.push("Sucht: Freelance/Selbstständig");

  // Tolerance — what user can accept even if not ideal
  if (userText.includes("könnte ich akzeptieren") || userText.includes("wäre okay") || userText.includes("könnte ich leben") || userText.includes("geht klar")) constraintSignals.push("Toleranz erkannt");
  if (userText.includes("notfalls") || userText.includes("wenn es sein muss") || userText.includes("zur not")) constraintSignals.push("Kompromissbereit");

  if (constraintSignals.length > 0) profile.constraints = constraintSignals;

  // --- goal ---
  const goals = matchKeywords(userText, FIELD_MAP);
  if (goals.length > 0) profile.goal = goals;

  return profile;
}

// ============================================================
// COMPLETENESS CHECKS
// ============================================================

export function profileComplete(profile: ProfileData): boolean {
  return ALL_PROFILE_FIELDS.every((f) => profile[f] !== null);
}

export function getMissingFields(profile: ProfileData): ProfileField[] {
  return ALL_PROFILE_FIELDS.filter((f) => profile[f] === null);
}

export function getNextMissingField(profile: ProfileData): ProfileField | null {
  return getMissingFields(profile)[0] || null;
}

/** Central gate: should we search for jobs? */
export function shouldShowJobs(profile: ProfileData): boolean {
  return profileComplete(profile);
}

// ============================================================
// DISPLAY HELPERS
// ============================================================

export function extractStrengthsAndDirections(profile: ProfileData): { strengths: string[]; directions: string[] } {
  const strengths = (profile.likes || []).slice(0, 6);
  const directions = (profile.goal || []).slice(0, 6);
  return {
    strengths: strengths.length > 0 ? strengths : ["Motivation"],
    directions,
  };
}

// Direction expansion — related queries for broader coverage
const DIRECTION_EXPANSIONS: Record<string, string[]> = {
  marketing: ["marketing manager", "digital marketing", "social media marketing", "content marketing", "performance marketing"],
  content: ["content creator", "content manager", "social media content", "redakteur", "copywriter"],
  design: ["ux designer", "ui designer", "grafik designer", "product designer", "visual designer"],
  sales: ["sales manager", "account manager", "business development", "vertrieb"],
  beratung: ["consultant", "berater", "unternehmensberatung", "management consultant"],
  software: ["software developer", "software engineer", "fullstack developer", "web developer"],
  "customer success": ["customer success manager", "account manager", "client manager"],
  hr: ["hr manager", "recruiter", "talent acquisition", "personalreferent"],
  finanzen: ["finance manager", "controller", "financial analyst", "buchhalter"],
};

export function extractSearchParams(profile: ProfileData): { query: string; location: string; isRemote: boolean; extraQueries: string[] } {
  const goals = profile.goal || [];
  const likes = profile.likes || [];
  const constraints = profile.constraints || [];
  const location = constraints.find((c) => c.startsWith("Ort:"))?.replace("Ort: ", "") || "";
  const isRemote = constraints.includes("remote");

  // Primary query from goals
  const query = goals.slice(0, 2).join(" ") || "jobs";

  // Build expanded queries for broader coverage
  const extraQueries: string[] = [];
  for (const goal of goals) {
    const gLower = goal.toLowerCase();
    for (const [key, expansions] of Object.entries(DIRECTION_EXPANSIONS)) {
      if (gLower.includes(key)) {
        extraQueries.push(...expansions);
      }
    }
  }
  // Add location to some queries for better local results
  if (location && extraQueries.length > 0) {
    extraQueries.push(`${query} ${location}`);
  }

  return { query, location, isRemote, extraQueries: [...new Set(extraQueries)].slice(0, 3) };
}

/**
 * Filter fetched jobs against the user's profile.
 * Removes jobs that clearly don't match direction, location, or no-gos.
 */
export function filterJobsByProfile<T extends { title: string; company: string; location: string }>(
  jobs: T[],
  profile: ProfileData
): T[] {
  const goals = (profile.goal || []).map((g) => g.toLowerCase());
  const noGos = (profile.dislikes || []).map((n) => n.toLowerCase());
  const constraints = profile.constraints || [];
  const wantedLocation = constraints.find((c) => c.startsWith("Ort:"))?.replace("Ort: ", "").toLowerCase() || "";
  const isRemoteOnly = constraints.includes("remote");
  const noRelocation = constraints.includes("Kein Umzug");

  return jobs.filter((job) => {
    const titleLower = (job.title || "").toLowerCase();
    const locationLower = (job.location || "").toLowerCase();

    // STRICT direction filter — job must be relevant to user's goals
    if (goals.length > 0 && goals[0] !== "jobs") {
      // Build keyword sets from each goal
      const goalKeywords: string[] = [];
      for (const g of goals) {
        for (const kw of g.toLowerCase().split(/[\s\/]+/)) {
          if (kw.length > 2) goalKeywords.push(kw);
        }
      }
      // Also add related terms for common directions
      const expansions: Record<string, string[]> = {
        marketing: ["marketing", "content", "social media", "brand", "campaign", "digital", "seo", "sem", "growth"],
        content: ["content", "creator", "redakteur", "editor", "social media", "copywriter", "texter"],
        design: ["design", "designer", "ux", "ui", "grafik", "visual", "creative"],
        sales: ["sales", "vertrieb", "account", "business development"],
        beratung: ["beratung", "berater", "consultant", "consulting", "advisory"],
        software: ["software", "developer", "engineer", "fullstack", "frontend", "backend", "devops"],
        hr: ["hr", "human resources", "personal", "recruiting", "talent"],
        finanzen: ["finanzen", "finance", "buchhaltung", "accounting", "controller"],
      };
      for (const g of goals) {
        const gLower = g.toLowerCase();
        for (const [key, terms] of Object.entries(expansions)) {
          if (gLower.includes(key)) goalKeywords.push(...terms);
        }
      }
      const uniqueKeywords = [...new Set(goalKeywords)];

      // Check if job title matches ANY goal keyword
      const titleMatches = uniqueKeywords.some((kw) => titleLower.includes(kw));
      if (!titleMatches) return false;
    }

    // Location filter — if user won't relocate and has a specific location
    if (noRelocation && wantedLocation && wantedLocation !== "deutschland" && wantedLocation !== "germany") {
      if (!locationLower.includes(wantedLocation) && !locationLower.includes("remote") && !locationLower.includes("deutschland") && !locationLower.includes("germany")) {
        return false;
      }
    }

    // No-gos check — remove jobs that match explicit dislikes
    for (const noGo of noGos) {
      if (noGo.includes("vertrieb") && (titleLower.includes("sales") || titleLower.includes("vertrieb"))) return false;
      if (noGo.includes("kundenkontakt") && titleLower.includes("customer")) return false;
    }

    return true;
  });
}

/**
 * Rank filtered jobs by relevance: direction fit + location proximity + remote preference.
 * Returns the same array, sorted best-first.
 */
export function rankJobs<T extends { title: string; location: string }>(
  jobs: T[],
  profile: ProfileData
): T[] {
  const goals = (profile.goal || []).map((g) => g.toLowerCase());
  const constraints = profile.constraints || [];
  const wantedLocation = constraints.find((c) => c.startsWith("Ort:"))?.replace("Ort: ", "").toLowerCase() || "";
  const isRemote = constraints.includes("remote");

  // Build all direction keywords (same as filter)
  const goalKeywords: string[] = [];
  for (const g of goals) {
    for (const kw of g.toLowerCase().split(/[\s\/]+/)) {
      if (kw.length > 2) goalKeywords.push(kw);
    }
  }
  for (const g of goals) {
    const gLower = g.toLowerCase();
    for (const [key, terms] of Object.entries(DIRECTION_EXPANSIONS)) {
      if (gLower.includes(key)) {
        for (const t of terms) {
          for (const w of t.split(/\s+/)) {
            if (w.length > 2) goalKeywords.push(w);
          }
        }
      }
    }
  }
  const uniqueKw = [...new Set(goalKeywords)];

  return [...jobs].sort((a, b) => {
    const scoreA = scoreJob(a, uniqueKw, wantedLocation, isRemote);
    const scoreB = scoreJob(b, uniqueKw, wantedLocation, isRemote);
    return scoreB - scoreA; // higher score = better match
  });
}

function scoreJob(job: { title: string; location: string }, keywords: string[], wantedLocation: string, isRemote: boolean): number {
  const titleLower = job.title.toLowerCase();
  const locationLower = job.location.toLowerCase();
  let score = 0;

  // Direction fit — count matching keywords
  const directionHits = keywords.filter((kw) => titleLower.includes(kw)).length;
  score += directionHits * 10;

  // Location fit
  if (wantedLocation) {
    if (locationLower.includes(wantedLocation)) score += 20; // exact local match
    else if (locationLower.includes("deutschland") || locationLower.includes("germany")) score += 5;
  }

  // Remote preference
  if (isRemote && (locationLower.includes("remote") || locationLower.includes("homeoffice"))) score += 15;

  // Penalize clearly far away on-site jobs
  if (wantedLocation && !locationLower.includes(wantedLocation) && !locationLower.includes("remote") && !locationLower.includes("deutschland")) {
    score -= 10;
  }

  return score;
}
