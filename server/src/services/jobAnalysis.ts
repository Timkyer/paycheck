// ============================================================
// Job Analysis Service
// ------------------------------------------------------------
// Pure, reusable analysis pipeline that takes a user profile
// and a job and returns a structured JobAnalysis.
//
// Used by:
//   - POST /jobs/recommendations (Top 3 ranking)
//   - POST /jobs/analyze         (Detail Page activeJob analysis)
//   - Nina orchestration (explain_job_fit, explain_job_risks)
//
// No external I/O, no DB. This function is deterministic so it
// can be cached, tested, and reused anywhere.
// ============================================================

import type {
  Job,
  JobAnalysis,
  JobRecommendation,
  JobVerdict,
  UserProfile,
} from "../domain/types";

// ------------------------------------------------------------
// Scoring primitives
// ------------------------------------------------------------

const FIT_WEIGHTS = {
  goalKeyword: 15,
  likeKeyword: 8,
  locationMatch: 20,
  remoteMatch: 15,
  dislikePenalty: 10,
  workStyleMatch: 6,
};

const REALITY_BASE = 50;
const REALITY_WEIGHTS = {
  hasBackground: 15,
  entryTitle: 15,
  seniorWithoutBackground: -20,
  salaryAlignment: 5,
  locationMismatch: -10,
  profileCompletenessStep: 3,
};

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

function tokenize(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .toLowerCase()
    .split(/[\s\/,.\-_()\[\]]+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2);
}

function contains(haystack: string, needle: string): boolean {
  if (!needle || needle.length < 3) return false;
  return haystack.includes(needle.toLowerCase());
}

function extractLocationConstraint(profile: UserProfile): string | null {
  const raw = (profile.constraints || []).find((c) =>
    c.toLowerCase().startsWith("ort:")
  );
  if (!raw) return null;
  return raw.replace(/^ort:\s*/i, "").trim().toLowerCase();
}

function profileCompleteness(profile: UserProfile): number {
  const fields: (keyof UserProfile)[] = [
    "background",
    "likes",
    "dislikes",
    "workStyle",
    "constraints",
    "goal",
  ];
  return fields.filter((f) => {
    const v = profile[f];
    return v && (!Array.isArray(v) || v.length > 0);
  }).length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ------------------------------------------------------------
// Scoring
// ------------------------------------------------------------

export function computeFitScore(
  job: Job,
  profile: UserProfile
): { score: number; hits: string[]; penalties: string[] } {
  const haystack = `${job.title || ""} ${job.description || ""} ${job.snippet || ""}`.toLowerCase();
  const loc = (job.location || "").toLowerCase();
  const hits: string[] = [];
  const penalties: string[] = [];
  let score = 0;

  // Goal keywords
  for (const g of profile.goal || []) {
    for (const kw of tokenize(g)) {
      if (haystack.includes(kw)) {
        score += FIT_WEIGHTS.goalKeyword;
        hits.push(`Ziel: ${g}`);
        break;
      }
    }
  }

  // Likes keywords
  for (const like of profile.likes || []) {
    if (contains(haystack, like)) {
      score += FIT_WEIGHTS.likeKeyword;
      hits.push(`St\u00E4rke: ${like}`);
    }
  }

  // Work style
  for (const style of profile.workStyle || []) {
    if (contains(haystack, style)) {
      score += FIT_WEIGHTS.workStyleMatch;
      hits.push(`Arbeitsstil: ${style}`);
    }
  }

  // Location
  const wantedLoc = extractLocationConstraint(profile);
  if (wantedLoc && loc.includes(wantedLoc)) {
    score += FIT_WEIGHTS.locationMatch;
    hits.push(`Standort: ${wantedLoc}`);
  }

  // Remote preference
  const wantsRemote = (profile.constraints || []).some((c) =>
    /remote|homeoffice/i.test(c)
  );
  if (wantsRemote && (loc.includes("remote") || loc.includes("homeoffice"))) {
    score += FIT_WEIGHTS.remoteMatch;
    hits.push("Remote-Option");
  }

  // Dislikes
  for (const d of profile.dislikes || []) {
    if (contains(haystack, d)) {
      score -= FIT_WEIGHTS.dislikePenalty;
      penalties.push(`No-Go: ${d}`);
    }
  }

  return {
    score: clamp(score, 0, 100),
    hits,
    penalties,
  };
}

export function computeRealityScore(
  job: Job,
  profile: UserProfile
): { score: number; signals: string[]; risks: string[] } {
  const title = (job.title || "").toLowerCase();
  const loc = (job.location || "").toLowerCase();
  const signals: string[] = [];
  const risks: string[] = [];
  let score = REALITY_BASE;

  if (profile.background && profile.background.length > 0) {
    score += REALITY_WEIGHTS.hasBackground;
    signals.push("Hintergrund vorhanden");
  } else {
    risks.push("Kein Hintergrund angegeben");
  }

  if (
    title.includes("junior") ||
    title.includes("einstieg") ||
    title.includes("ausbildung") ||
    title.includes("trainee") ||
    title.includes("praktik")
  ) {
    score += REALITY_WEIGHTS.entryTitle;
    signals.push("Einstiegsrolle");
  }

  const isSeniorTitle =
    title.includes("senior") ||
    title.includes("lead") ||
    title.includes("head") ||
    title.includes("manager");
  if (isSeniorTitle && (!profile.background || profile.background.length === 0)) {
    score += REALITY_WEIGHTS.seniorWithoutBackground;
    risks.push("Senior-Rolle ohne passenden Hintergrund");
  }

  if (
    job.salary &&
    (profile.constraints || []).some((c) => /gehalt/i.test(c))
  ) {
    score += REALITY_WEIGHTS.salaryAlignment;
    signals.push("Geh\u00E4ltliche Rahmenbedingungen bekannt");
  }

  const wantedLoc = extractLocationConstraint(profile);
  if (wantedLoc && !loc.includes(wantedLoc) && !loc.includes("remote")) {
    score += REALITY_WEIGHTS.locationMismatch;
    risks.push(`Ort passt nicht (${wantedLoc} vs. ${job.location})`);
  }

  const completeness = profileCompleteness(profile);
  score += completeness * REALITY_WEIGHTS.profileCompletenessStep;
  if (completeness < 3) risks.push("Profil unvollst\u00E4ndig");

  return {
    score: clamp(score, 10, 95),
    signals,
    risks,
  };
}

// ------------------------------------------------------------
// Verdict
// ------------------------------------------------------------

export function deriveVerdict(fit: number, reality: number): JobVerdict {
  const combined = Math.round(fit * 0.6 + reality * 0.4);
  if (combined >= 70 && fit >= 50) return "go";
  if (combined >= 50) return "stretch";
  return "skip";
}

// ------------------------------------------------------------
// Narrative builders
// ------------------------------------------------------------

function buildFitSummary(
  job: Job,
  fitHits: string[],
  verdict: JobVerdict
): string {
  const role = job.title || "die Rolle";
  const company = job.company ? ` bei ${job.company}` : "";
  if (verdict === "go") {
    return `${role}${company} passt stark zu deinem Profil. ${
      fitHits.length
        ? `Besonders relevant: ${fitHits.slice(0, 3).join(", ")}.`
        : ""
    }`.trim();
  }
  if (verdict === "stretch") {
    return `${role}${company} ist eine realistische Stretch-Option. ${
      fitHits.length
        ? `Es gibt Anschlusspunkte: ${fitHits.slice(0, 3).join(", ")}.`
        : "Mit gezielter Positionierung machbar."
    }`.trim();
  }
  return `${role}${company} sieht aktuell weniger passend aus. Es lohnt sich, den Fokus auf klarere Treffer zu legen.`;
}

function buildPositioningAdvice(
  job: Job,
  profile: UserProfile,
  fitHits: string[]
): string {
  const pieces: string[] = [];
  if (fitHits.length > 0) {
    pieces.push(
      `Stell deine st\u00E4rksten Anschlusspunkte nach vorne (${fitHits
        .slice(0, 2)
        .join(", ")}).`
    );
  }
  if (profile.goal?.length) {
    pieces.push(`Verbinde die Rolle klar mit deiner Richtung: ${profile.goal.join(", ")}.`);
  }
  if ((job.requirements || []).length > 0) {
    pieces.push(
      `Greife gezielt 2-3 Anforderungen aus der Ausschreibung auf und zeig, wie du die l\u00F6st.`
    );
  } else {
    pieces.push(`Formuliere konkret, welchen Beitrag du im ersten Quartal leisten kannst.`);
  }
  return pieces.join(" ");
}

function buildNextStep(verdict: JobVerdict): string {
  if (verdict === "go") {
    return "Bewerbung jetzt vorbereiten: CV, Anschreiben und Interview-Vorbereitung zuschneiden.";
  }
  if (verdict === "stretch") {
    return "Anschreiben scharf positionieren, Risiken adressieren und Bewerbung einreichen, wenn die Richtung stimmt.";
  }
  return "Nicht bewerben. Fokus auf Rollen mit h\u00F6herer Passung und realistischer Einstiegschance.";
}

// ------------------------------------------------------------
// Main entry
// ------------------------------------------------------------

export function analyzeJobFit(profile: UserProfile, job: Job): JobAnalysis {
  const fit = computeFitScore(job, profile);
  const reality = computeRealityScore(job, profile);
  const combined = Math.round(fit.score * 0.6 + reality.score * 0.4);
  const verdict = deriveVerdict(fit.score, reality.score);

  return {
    jobId: job.id,
    fitScore: fit.score,
    realityScore: reality.score,
    combinedScore: combined,
    verdict,
    fitSummary: buildFitSummary(job, fit.hits, verdict),
    strengthsToHighlight: fit.hits.slice(0, 5),
    missingSignals: reality.risks.slice(0, 4),
    riskFactors: [...fit.penalties, ...reality.risks].slice(0, 5),
    positioningAdvice: buildPositioningAdvice(job, profile, fit.hits),
    recommendedNextStep: buildNextStep(verdict),
    reasoning: `fit=${fit.score} (${fit.hits.length} hits, ${fit.penalties.length} penalties) | reality=${reality.score} (${reality.signals.length} signals, ${reality.risks.length} risks) | combined=${combined}`,
    generatedAt: new Date().toISOString(),
  };
}

// ------------------------------------------------------------
// Top-N recommender — analyze every candidate, sort by combined,
// and return the best N with attached analysis.
// ------------------------------------------------------------

export function rankAndRecommend(
  profile: UserProfile,
  candidates: Job[],
  topN: number = 3
): JobRecommendation[] {
  const scored = candidates.map((job) => ({
    job,
    analysis: analyzeJobFit(profile, job),
  }));
  scored.sort((a, b) => b.analysis.combinedScore - a.analysis.combinedScore);
  return scored.slice(0, Math.max(1, topN));
}
