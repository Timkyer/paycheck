import { createContext, useContext, useState, ReactNode, useCallback } from "react";
import { generateDocument, previewEmail, sendEmail, downloadPDF } from "../api/api";

// ============================================================
// TYPES
// ============================================================

type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  description?: string;
  salary?: string;
  url?: string;
  fitScore?: number;
  realityScore?: number;
  combinedScore?: number;
  recommended?: boolean;
  why?: string;
  strengths?: string[];
  risks?: string[];
};

type ApplicationDraft = {
  cv: string;
  coverLetter: string;
  interviewPrep: string;
  strategy: string;
};

type EmailPreview = {
  to: string;
  subject: string;
  body: string;
  attachments: string[];
};

type UserProfile = {
  name?: string;
  age?: string;
  location?: string;
  background?: string[];
  likes?: string[];
  dislikes?: string[];
  workStyle?: string[];
  constraints?: string[];
  goal?: string[];
  energySources?: string[];
  stressTriggers?: string[];
  contradictions?: string[];
  decisionType?: string;
};

type NinaState = {
  // User
  profile: UserProfile;
  updateProfile: (updates: Partial<UserProfile>) => void;

  // Jobs
  activeJob: Job | null;
  setActiveJob: (job: Job | null) => void;
  jobMatches: Job[];
  setJobMatches: (jobs: Job[]) => void;
  computeMatches: (jobs: Job[]) => Job[];

  // Applications
  drafts: ApplicationDraft;
  updateDraft: (field: keyof ApplicationDraft, content: string) => void;
  generateCV: () => string;
  generateCoverLetter: () => string;
  generateInterviewPrep: () => string;
  generateStrategy: () => string;

  // Server-powered generation
  generateServerCV: () => Promise<string>;
  generateServerCoverLetter: () => Promise<string>;
  generateServerInterview: () => Promise<string>;
  generateServerStrategy: () => Promise<string>;
  generating: boolean;

  // Email
  emailPreview: EmailPreview | null;
  prepareEmail: (job: Job) => EmailPreview;
  sendApplicationEmail: (to: string) => Promise<{ success: boolean; error?: string }>;

  // Decision
  getRecommendation: () => { job: Job; reason: string } | null;

  // Compose
  composeOpen: boolean;
  openCompose: () => void;
  closeCompose: () => void;

  // Mode + Page
  interactionMode: "chat" | "voice";
  setInteractionMode: (mode: "chat" | "voice") => void;
  currentPage: "hub" | "chat" | "detail" | "application" | "other";
  setCurrentPage: (page: "hub" | "chat" | "detail" | "application" | "other") => void;

  // PDF
  downloadDraftPDF: (type: keyof ApplicationDraft) => Promise<void>;
};

const NinaContext = createContext<NinaState | undefined>(undefined);

// ============================================================
// STORAGE
// ============================================================

const PROFILE_KEY = "nina_user_profile";
const DRAFTS_KEY = "nina_drafts";

function loadProfile(): UserProfile {
  try { const r = localStorage.getItem(PROFILE_KEY); return r ? JSON.parse(r) : {}; }
  catch { return {}; }
}

function saveProfile(p: UserProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

function loadDrafts(): ApplicationDraft {
  try { const r = localStorage.getItem(DRAFTS_KEY); return r ? JSON.parse(r) : { cv: "", coverLetter: "", interviewPrep: "", strategy: "" }; }
  catch { return { cv: "", coverLetter: "", interviewPrep: "", strategy: "" }; }
}

function saveDrafts(d: ApplicationDraft) {
  localStorage.setItem(DRAFTS_KEY, JSON.stringify(d));
}

// ============================================================
// MATCHING ENGINE
// ============================================================

function scoreJob(job: Job, profile: UserProfile): { fit: number; reality: number } {
  let fit = 0;
  let reality = 50; // base reality
  const title = (job.title || "").toLowerCase();
  const desc = (job.description || "").toLowerCase();
  const loc = (job.location || "").toLowerCase();
  const combined = `${title} ${desc}`;

  // ── FIT SCORE ──
  // Goal match
  for (const g of (profile.goal || [])) {
    const keywords = g.toLowerCase().split(/[\s\/]+/).filter((w) => w.length > 2);
    for (const kw of keywords) {
      if (combined.includes(kw)) fit += 15;
    }
  }
  // Likes match
  for (const l of (profile.likes || [])) {
    if (combined.includes(l.toLowerCase())) fit += 8;
  }
  // Location match
  const wantedLoc = (profile.constraints || []).find((c) => c.startsWith("Ort:"));
  if (wantedLoc) {
    const wanted = wantedLoc.replace("Ort: ", "").toLowerCase();
    if (loc.includes(wanted)) fit += 20;
  }
  // Remote match
  if ((profile.constraints || []).includes("remote") && (loc.includes("remote") || loc.includes("homeoffice"))) {
    fit += 15;
  }
  // Dislikes penalty
  for (const d of (profile.dislikes || [])) {
    if (combined.includes(d.toLowerCase())) fit -= 10;
  }

  // ── REALITY SCORE ──
  // Background/experience match → higher chance
  if (profile.background && profile.background.length > 0) reality += 15;
  // "Junior" / "Einstieg" / "Ausbildung" in title → easier entry
  if (title.includes("junior") || title.includes("einstieg") || title.includes("ausbildung") || title.includes("trainee") || title.includes("praktik")) reality += 15;
  // "Senior" / "Lead" / "Head" → harder without background
  if ((title.includes("senior") || title.includes("lead") || title.includes("head") || title.includes("manager")) && (!profile.background || profile.background.length === 0)) reality -= 20;
  // Salary mentioned + constraints match → realistic
  if (job.salary && (profile.constraints || []).some((c) => c.startsWith("Gehalt:"))) reality += 5;
  // Location mismatch penalty
  if (wantedLoc && !loc.includes(wantedLoc.replace("Ort: ", "").toLowerCase()) && !loc.includes("remote")) reality -= 10;
  // Profile completeness bonus
  const filled = ["background", "likes", "dislikes", "workStyle", "constraints", "goal"].filter((f) => {
    const v = (profile as any)[f];
    return v && (!Array.isArray(v) || v.length > 0);
  }).length;
  reality += filled * 3; // more complete profile = more realistic applications

  return {
    fit: Math.max(0, Math.min(100, fit)),
    reality: Math.max(10, Math.min(95, reality)),
  };
}

// ============================================================
// GENERATION ENGINE
// ============================================================

function generateCVText(profile: UserProfile, job: Job | null): string {
  const name = profile.name || "Bewerber";
  const loc = profile.location || "";
  const goals = (profile.goal || []).join(", ") || "Offen";
  const strengths = (profile.likes || []).join(", ") || "Motiviert";
  const target = job ? `${job.title} bei ${job.company}` : goals;

  return `LEBENSLAUF

${name}${loc ? ` | ${loc}` : ""}

ZIELROLLE
${target}

KURZPROFIL
Motivierte Persönlichkeit mit klarer Ausrichtung auf ${goals}.

STÄRKEN
${strengths}

${job ? `WARUM DIESE STELLE
${job.why || "Starke Passung zu meinem Profil und meiner Richtung."}` : ""}

BERUFLICHER HINTERGRUND
${(profile.background || []).join(", ") || "Auf Anfrage."}
`;
}

function generateCoverLetterText(profile: UserProfile, job: Job | null): string {
  const name = profile.name || "Bewerber";
  const company = job?.company || "[Unternehmen]";
  const role = job?.title || (profile.goal || [])[0] || "[Rolle]";

  return `ANSCHREIBEN

Sehr geehrte Damen und Herren,

mit großem Interesse bewerbe ich mich auf die Position als ${role} bei ${company}.

${job?.why ? `Besonders angesprochen hat mich, dass ${job.why.toLowerCase()}` : "Die Rolle passt sehr gut zu meiner bisherigen Entwicklung und meinen Zielen."}

Meine Stärken liegen in ${(profile.likes || []).slice(0, 3).join(", ") || "verschiedenen relevanten Bereichen"}.

Ich freue mich auf die Möglichkeit, mich persönlich vorzustellen.

Mit freundlichen Grüßen
${name}
`;
}

function generateInterviewPrepText(profile: UserProfile, job: Job | null): string {
  const role = job?.title || (profile.goal || [])[0] || "die Zielrolle";

  return `INTERVIEW VORBEREITUNG

Zielrolle: ${role}${job ? `\nUnternehmen: ${job.company}` : ""}

MÖGLICHE FRAGEN
- Warum passt diese Rolle zu Ihnen?
- Welche relevanten Erfahrungen bringen Sie mit?
- Was sind Ihre größten Stärken?
- Wie gehen Sie mit Herausforderungen um?

MEINE ANTWORTEN VORBEREITEN
Stärken: ${(profile.likes || []).join(", ") || "Reflektieren"}
Richtung: ${(profile.goal || []).join(", ") || "Klären"}
${job?.risks ? `Mögliche Risiken: ${job.risks.join(", ")}` : ""}

EMPFEHLUNG
Ruhig und konkret antworten. Beispiele aus dem eigenen Hintergrund verwenden.
`;
}

function generateStrategyText(profile: UserProfile, job: Job | null): string {
  return `BEWERBUNGSSTRATEGIE

1. PROFIL SCHÄRFEN
- ${(profile.goal || []).length > 0 ? `Fokus auf ${(profile.goal || []).join(", ")}` : "Zielrichtung definieren"}

2. UNTERLAGEN VORBEREITEN
- CV auf ${job?.title || "Zielrolle"} zuschneiden
- Anschreiben personalisieren

3. BEWERBUNG EINREICHEN
${job ? `- ${job.company}: ${job.url || "Direkt bewerben"}` : "- Passende Stellen identifizieren"}

4. NACHFASSEN
- Follow-up nach 5-7 Werktagen
- Bereitschaft für Interview signalisieren

5. INTERVIEW
- Vorbereitung auf typische Fragen
- Stärken mit konkreten Beispielen belegen
`;
}

// ============================================================
// PROVIDER
// ============================================================

export function NinaProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile>(loadProfile);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [jobMatches, setJobMatches] = useState<Job[]>([]);
  const [drafts, setDrafts] = useState<ApplicationDraft>(loadDrafts);
  const [emailPreview, setEmailPreview] = useState<EmailPreview | null>(null);
  const [interactionMode, setInteractionMode] = useState<"chat" | "voice">("chat");

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setProfile((prev) => {
      const merged: UserProfile = { ...prev };
      for (const [k, v] of Object.entries(updates)) {
        if (v !== null && v !== undefined) {
          (merged as any)[k] = v;
        }
      }
      saveProfile(merged);
      return merged;
    });
  }, []);

  const updateDraft = useCallback((field: keyof ApplicationDraft, content: string) => {
    setDrafts((prev) => {
      const next = { ...prev, [field]: content };
      saveDrafts(next);
      return next;
    });
  }, []);

  const computeMatches = useCallback((jobs: Job[]): Job[] => {
    const scored = jobs.map((j) => {
      const { fit, reality } = scoreJob(j, profile);
      // Combined: 60% fit + 40% reality
      const combined = Math.round(fit * 0.6 + reality * 0.4);
      return { ...j, fitScore: fit, realityScore: reality, combinedScore: combined, recommended: false };
    })
    .sort((a, b) => (b.combinedScore || 0) - (a.combinedScore || 0))
    .slice(0, 5);

    // Mark #1 as recommended
    if (scored.length > 0) scored[0].recommended = true;
    return scored;
  }, [profile]);

  const generateCV = useCallback(() => {
    const text = generateCVText(profile, activeJob);
    updateDraft("cv", text);
    return text;
  }, [profile, activeJob, updateDraft]);

  const generateCoverLetter = useCallback(() => {
    const text = generateCoverLetterText(profile, activeJob);
    updateDraft("coverLetter", text);
    return text;
  }, [profile, activeJob, updateDraft]);

  const generateInterviewPrep = useCallback(() => {
    const text = generateInterviewPrepText(profile, activeJob);
    updateDraft("interviewPrep", text);
    return text;
  }, [profile, activeJob, updateDraft]);

  const generateStrategy = useCallback(() => {
    const text = generateStrategyText(profile, activeJob);
    updateDraft("strategy", text);
    return text;
  }, [profile, activeJob, updateDraft]);

  const prepareEmail = useCallback((job: Job): EmailPreview => {
    const name = profile.name || "Bewerber";
    const preview: EmailPreview = {
      to: job.url || "bewerbung@unternehmen.de",
      subject: `Bewerbung als ${job.title} — ${name}`,
      body: drafts.coverLetter || generateCoverLetterText(profile, job),
      attachments: [drafts.cv ? "Lebenslauf.pdf" : ""],
    };
    setEmailPreview(preview);
    return preview;
  }, [profile, drafts]);

  // Server-powered generation (uses OpenAI via backend)
  const [generating, setGenerating] = useState(false);

  const generateServerCV = useCallback(async () => {
    setGenerating(true);
    try {
      const text = await generateDocument("cv", profile, activeJob || undefined);
      updateDraft("cv", text);
      return text;
    } finally { setGenerating(false); }
  }, [profile, activeJob, updateDraft]);

  const generateServerCoverLetter = useCallback(async () => {
    setGenerating(true);
    try {
      const text = await generateDocument("cover-letter", profile, activeJob || undefined);
      updateDraft("coverLetter", text);
      return text;
    } finally { setGenerating(false); }
  }, [profile, activeJob, updateDraft]);

  const generateServerInterview = useCallback(async () => {
    setGenerating(true);
    try {
      const text = await generateDocument("interview", profile, activeJob || undefined);
      updateDraft("interviewPrep", text);
      return text;
    } finally { setGenerating(false); }
  }, [profile, activeJob, updateDraft]);

  const generateServerStrategy = useCallback(async () => {
    setGenerating(true);
    try {
      const text = await generateDocument("strategy", profile, activeJob || undefined);
      updateDraft("strategy", text);
      return text;
    } finally { setGenerating(false); }
  }, [profile, activeJob, updateDraft]);

  // Email send
  const sendApplicationEmail = useCallback(async (to: string) => {
    const name = profile.name || "Bewerber";
    const job = activeJob;
    const subject = job
      ? `Bewerbung als ${job.title} — ${name}`
      : `Bewerbung — ${name}`;
    const body = drafts.coverLetter || generateCoverLetterText(profile, job);
    try {
      const result = await sendEmail(to, subject, body, name);
      return { success: result.success };
    } catch (err: any) {
      return { success: false, error: err?.message || "Senden fehlgeschlagen" };
    }
  }, [profile, activeJob, drafts]);

  // Decision engine — picks the top recommendation with confident reasoning
  const getRecommendation = useCallback((): { job: Job; reason: string; fitScore: number; realityScore: number; combinedScore: number } | null => {
    if (jobMatches.length === 0) return null;
    const top = jobMatches[0];
    const fit = top.fitScore || 0;
    const reality = top.realityScore || 0;
    const combined = top.combinedScore || 0;

    let reason: string;
    if (fit >= 70 && reality >= 65) {
      reason = `Das ist aktuell deine stärkste Option. Profil-Passung (${fit}%), Einstiegshürde und Marktlage kommen hier am besten zusammen. Ich empfehle dir, dich direkt darauf zu konzentrieren.`;
    } else if (fit >= 60 && reality >= 50) {
      reason = `Gute Kombination aus Passung (${fit}%) und realistischer Chance (${reality}%). Dein Profil deckt die wichtigsten Anforderungen ab. Der nächste Schritt wäre, Unterlagen vorzubereiten.`;
    } else if (reality >= 70 && fit < 60) {
      reason = `Die Einstiegschance ist hoch (${reality}%), auch wenn die direkte Passung (${fit}%) noch Luft hat. Sinnvoll als Einstieg, von dem aus du dich weiterentwickeln kannst.`;
    } else if (fit >= 60 && reality < 50) {
      reason = `Die Rolle passt inhaltlich gut (${fit}%), aber die Einstiegshürde ist höher (${reality}%). Es lohnt sich, die Bewerbung besonders stark zu machen.`;
    } else {
      reason = `Moderate Gesamtbewertung (${combined}%). Der Job zeigt Potenzial, aber es gibt bessere Optionen oder dein Profil sollte gezielter darauf ausgerichtet werden.`;
    }

    return { job: top, reason, fitScore: fit, realityScore: reality, combinedScore: combined };
  }, [jobMatches]);

  // Current page tracking
  const [currentPage, setCurrentPage] = useState<"hub" | "chat" | "detail" | "application" | "other">("other");
  const [composeOpen, setComposeOpen] = useState(false);
  const openCompose = useCallback(() => setComposeOpen(true), []);
  const closeCompose = useCallback(() => setComposeOpen(false), []);

  // PDF download
  const downloadDraftPDF = useCallback(async (type: keyof ApplicationDraft) => {
    const content = drafts[type];
    if (!content) return;
    const titleMap: Record<string, string> = {
      cv: "Lebenslauf",
      coverLetter: "Anschreiben",
      interviewPrep: "Interview Vorbereitung",
      strategy: "Bewerbungsstrategie",
    };
    const blob = await downloadPDF(titleMap[type] || type, content, type);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(titleMap[type] || type).replace(/\s/g, "_")}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }, [drafts]);

  return (
    <NinaContext.Provider value={{
      profile, updateProfile,
      activeJob, setActiveJob,
      jobMatches, setJobMatches, computeMatches,
      drafts, updateDraft,
      generateCV, generateCoverLetter, generateInterviewPrep, generateStrategy,
      generateServerCV, generateServerCoverLetter, generateServerInterview, generateServerStrategy, generating,
      emailPreview, prepareEmail, sendApplicationEmail,
      getRecommendation,
      interactionMode, setInteractionMode,
      currentPage, setCurrentPage,
      composeOpen, openCompose, closeCompose,
      downloadDraftPDF,
    }}>
      {children}
    </NinaContext.Provider>
  );
}

export function useNina() {
  const ctx = useContext(NinaContext);
  if (!ctx) throw new Error("useNina must be used inside NinaProvider");
  return ctx;
}
