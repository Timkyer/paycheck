import { Router, Request, Response } from "express";
import OpenAI from "openai";
import { searchRealJobs } from "../lib/jobs";
import { findOrCreateUser, addMessage, upsertProfile } from "../lib/db";
import { isSupabaseConfigured } from "../lib/supabase";
import {
  decideChatMode,
  buildSystemPrompt,
  buildContextInjection,
  buildFallbackReply,
  buildQuickReplies,
  extractSearchParams,
  filterJobsByProfile,
  rankJobs,
} from "../chat";
import type { ChatMessage, JobResult, ChatDecision } from "../chat";

const router = Router();

function getOpenAIKey() { return process.env.OPENAI_API_KEY || ""; }
function getOpenAIModel() { return process.env.OPENAI_MODEL || "gpt-4o-mini"; }
function getOpenAIClient() { return new OpenAI({ apiKey: getOpenAIKey() }); }

function sanitizeText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

function getLatestUserMessage(message: string, messages?: ChatMessage[]): string {
  if (message && message.trim()) return message.trim();
  if (!Array.isArray(messages) || messages.length === 0) return "";
  const last = [...messages].reverse().find((m) => m.role === "user");
  return last?.content?.trim() || "";
}

function normalizeMessages(messages: ChatMessage[] | undefined, fallback: string): ChatMessage[] {
  if (!Array.isArray(messages) || messages.length === 0) {
    return [{ role: "user", content: fallback }];
  }
  return messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant" || m.role === "system") && typeof m.content === "string" && m.content.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.content.trim() }));
}

// --- Job detail / application payloads (UI-facing, unchanged contract) ---

function buildJobDetailPayload(job: JobResult | undefined, language: "de" | "en") {
  if (!job) return null;
  if (language === "de") {
    return {
      quickDecision: `${job.title} bei ${job.company} wirkt aktuell wie eine realistische und relevante Option.`,
      companyOverview: `${job.company} wurde aus einer echten Jobquelle übernommen.`,
      companyPayHint: job.salary ? `Vergütung: ${job.salary}.` : "Keine klare Vergütung ausgewiesen.",
      whyPicked: job.why || "Passt zur erkannten Richtung.",
      fitReason: job.why || "Gute Passung auf Basis der Analyse.",
      riskText: job.risks?.join(" ") || "Bewerbung präzise zuschneiden.",
      proText: job.strengths?.join(" ") || "Gute Anschlussfähigkeit.",
      contraText: job.risks?.join(" ") || "Ohne klare Positionierung zu allgemein.",
      applicationText: job.recommendation || "CV und Anschreiben auf diese Rolle zuschneiden.",
      interviewText: "Im Interview klar machen, warum genau diese Rolle passt.",
      suggestedPrompts: ["Warum passt dieser Job?", "Was sind die Risiken?", "Wie sollte mein Lebenslauf aussehen?", "Wie bereite ich mich vor?"],
    };
  }
  return {
    quickDecision: `${job.title} at ${job.company} looks like a relevant option.`,
    companyOverview: `${job.company} was taken from a real job source.`,
    companyPayHint: job.salary ? `Salary: ${job.salary}.` : "No salary shown.",
    whyPicked: job.why || "Fits the detected direction.",
    fitReason: job.why || "Good fit based on analysis.",
    riskText: job.risks?.join(" ") || "Tailor application precisely.",
    proText: job.strengths?.join(" ") || "Strong continuity.",
    contraText: job.risks?.join(" ") || "May feel too generic without positioning.",
    applicationText: job.recommendation || "Tailor resume and cover letter.",
    interviewText: "Make clear why this specific role fits.",
    suggestedPrompts: ["Why does this job fit?", "What are the risks?", "How should my resume look?", "How do I prepare?"],
  };
}

function buildApplicationPayload(job: JobResult | undefined, language: "de" | "en") {
  if (!job) return null;
  if (language === "de") {
    return {
      cv: `LEBENSLAUF\n\nZielrolle: ${job.title}\nUnternehmen: ${job.company}\nStandort: ${job.location}\n\nKurzprofil\nMotivierte Persönlichkeit mit klarer Ausrichtung auf ${job.title}.\n\nWarum dieser Job\n${job.why || "Starker nächster Schritt."}\n\nStärken\n- ${(job.strengths || []).join("\n- ")}\n\nZu beachten\n- ${(job.risks || []).join("\n- ")}\n\nEmpfehlung\n${job.recommendation || "CV klar auf diese Stelle zuschneiden."}`,
      coverLetter: `ANSCHREIBEN\n\nSehr geehrte Damen und Herren,\n\nmit großem Interesse bewerbe ich mich auf die Position als ${job.title} bei ${job.company}.\n\nBesonders angesprochen hat mich, dass ${job.why || "die Rolle gut zu meiner Richtung passt."}\n\nMit freundlichen Grüßen`,
      profileSummary: `Starke Passung zu ${job.title} bei ${job.company}.`,
      interviewPrep: `INTERVIEW VORBEREITUNG\n\nZielrolle: ${job.title}\nUnternehmen: ${job.company}\n\nMögliche Fragen:\n- Warum passt diese Rolle zu Ihnen?\n- Welche Stärken sind hier relevant?\n\nEmpfehlung:\n${job.recommendation || "Ruhig und konkret antworten."}`,
      strategy: `STRATEGIE\n\n- CV auf ${job.title} zuschneiden\n- Anschreiben an ${job.company} ausrichten\n- Stärken mit echten Aufgaben verbinden`,
    };
  }
  return {
    cv: `RESUME\n\nTarget: ${job.title}\nCompany: ${job.company}\nLocation: ${job.location}\n\nProfile\nMotivated profile targeting ${job.title}.\n\nWhy\n${job.why || "Strong next step."}\n\nStrengths\n- ${(job.strengths || []).join("\n- ")}\n\nWatchouts\n- ${(job.risks || []).join("\n- ")}\n\nRecommendation\n${job.recommendation || "Tailor CV to this role."}`,
    coverLetter: `COVER LETTER\n\nDear Hiring Team,\n\nI am interested in the ${job.title} position at ${job.company}.\n\n${job.why || "The role aligns with my direction."}\n\nKind regards`,
    profileSummary: `Strong fit for ${job.title} at ${job.company}.`,
    interviewPrep: `INTERVIEW PREP\n\nTarget: ${job.title}\nCompany: ${job.company}\n\nQuestions:\n- Why this role?\n- Which strengths matter?\n\nTip:\n${job.recommendation || "Answer calmly and concretely."}`,
    strategy: `STRATEGY\n\n- Tailor CV to ${job.title}\n- Align cover letter to ${job.company}\n- Connect strengths to responsibilities`,
  };
}

// --- Analysis summary for the UI panel (not chat text) ---

function buildAnalysisSummary(decision: ChatDecision): string {
  const { profile, enrichment, strengths, directions, language } = decision;

  // Show progressive summary during discovery too — not just analysis/matching
  const lines: string[] = [];
  if (language === "de") {
    if (strengths.length > 0) lines.push(`Stärken: ${strengths.join(", ")}`);
    if (enrichment.energySources.length > 0) lines.push(`Energie: ${enrichment.energySources.join(", ")}`);
    if (enrichment.stressTriggers.length > 0) lines.push(`Stress: ${enrichment.stressTriggers.join(", ")}`);
    if (profile.dislikes) lines.push(`No-Gos: ${profile.dislikes.join(", ")}`);
    if (profile.workStyle) lines.push(`Stil: ${profile.workStyle.join(", ")}`);
    if (profile.constraints) lines.push(`Rahmen: ${profile.constraints.join(", ")}`);
    if (directions.length > 0) lines.push(`Richtungen: ${directions.join(", ")}`);
    if (enrichment.decisionType) lines.push(`Entscheidungstyp: ${enrichment.decisionType}`);
    if (enrichment.contradictions.length > 0) lines.push(`Erwartung vs Realität: ${enrichment.contradictions.join(", ")}`);
  } else {
    if (strengths.length > 0) lines.push(`Strengths: ${strengths.join(", ")}`);
    if (enrichment.energySources.length > 0) lines.push(`Energy: ${enrichment.energySources.join(", ")}`);
    if (enrichment.stressTriggers.length > 0) lines.push(`Stress: ${enrichment.stressTriggers.join(", ")}`);
    if (profile.dislikes) lines.push(`No-Gos: ${profile.dislikes.join(", ")}`);
    if (profile.workStyle) lines.push(`Style: ${profile.workStyle.join(", ")}`);
    if (profile.constraints) lines.push(`Constraints: ${profile.constraints.join(", ")}`);
    if (directions.length > 0) lines.push(`Directions: ${directions.join(", ")}`);
    if (enrichment.decisionType) lines.push(`Decision type: ${enrichment.decisionType}`);
    if (enrichment.contradictions.length > 0) lines.push(`Expectations vs Reality: ${enrichment.contradictions.join(", ")}`);
  }
  return lines.join("\n");
}

// =====================================================
// ROUTES
// =====================================================

router.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    route: "chat",
    openaiConfigured: !!getOpenAIKey(),
    model: getOpenAIModel(),
  });
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const rawMessage = sanitizeText(body.message);
    const rawMessages = Array.isArray(body.messages) ? body.messages : undefined;
    const clientProfile = body.profile || {};
    const isPremium = Boolean(body.isPremium);

    const latestMessage = getLatestUserMessage(rawMessage, rawMessages);
    if (!latestMessage) {
      return res.status(400).json({ success: false, error: "Keine Nachricht übergeben." });
    }

    const normalizedMessages = normalizeMessages(rawMessages, latestMessage);

    // ============================================
    // 1. DECIDE — central state machine
    // ============================================
    const decision = decideChatMode(latestMessage, normalizedMessages, clientProfile);
    const { language, shouldSearchJobs, shouldShowSummary, missingFields, strengths, directions } = decision;

    // ============================================
    // 2. JOB SEARCH — ONLY if decision allows it
    // ============================================
    let jobs: JobResult[] = [];
    let usedRealJobs = false;

    if (shouldSearchJobs) {
      try {
        const params = extractSearchParams(decision.profile);
        // Use client location as fallback if profile has none
        const searchLocation = params.location || clientProfile.location || "";
        console.log("🔍 SEARCHING:", { query: params.query, location: searchLocation, extraQueries: params.extraQueries?.length });
        const realJobs = await searchRealJobs(
          { query: params.query, location: searchLocation, page: 1, isRemote: params.isRemote, extraQueries: params.extraQueries },
          isPremium
        );
        const allJobs = realJobs as JobResult[];
        const filtered = filterJobsByProfile(allJobs, decision.profile);
        const ranked = rankJobs(filtered, decision.profile);
        // Early match: show up to 5, full match: show 3
        const maxJobs = decision.mode === "early_match" ? 5 : 3;
        console.log(`✅ JOBS: ${allJobs.length} fetched → ${filtered.length} filtered → showing ${Math.min(ranked.length, maxJobs)}`);
        jobs = ranked.slice(0, maxJobs);
        usedRealJobs = jobs.length > 0;
      } catch (err) {
        console.error("❌ Job search error:", err);
        jobs = [];
      }
    } else {
      console.log("⏭️ No job search — mode:", decision.mode, "| shouldSearchJobs:", shouldSearchJobs);
    }

    // ============================================
    // 3. BUILD GPT MESSAGES
    // ============================================
    const systemPrompt = buildSystemPrompt(language, clientProfile.age);
    const jobsSearchedButEmpty = shouldSearchJobs && jobs.length === 0;
    const contextBlock = buildContextInjection(decision, jobsSearchedButEmpty);

    const openAiMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: systemPrompt },
      ...normalizedMessages.map((m) => ({ role: m.role, content: m.content })),
      { role: "system", content: contextBlock },
    ];

    // Do NOT inject job details into GPT context — jobs are shown as cards, not chat text

    // ============================================
    // 4. CALL GPT (or fallback)
    // ============================================
    const OPENAI_API_KEY = getOpenAIKey();
    const OPENAI_MODEL = getOpenAIModel();

    let reply: string;

    if (!OPENAI_API_KEY) {
      reply = buildFallbackReply(decision, latestMessage);
    } else {
      try {
        const openai = getOpenAIClient();
        const completion = await openai.chat.completions.create({
          model: OPENAI_MODEL,
          temperature: 0.75,
          messages: openAiMessages,
        });
        reply = completion.choices?.[0]?.message?.content?.trim() || buildFallbackReply(decision, latestMessage);
      } catch (err: any) {
        console.error("OpenAI error:", err?.message || err);
        reply = buildFallbackReply(decision, latestMessage);
      }
    }

    // ============================================
    // ============================================
    // 4.5. PERSIST TO DATABASE (non-blocking)
    // ============================================
    if (isSupabaseConfigured()) {
      const userEmail = body.userId || body.email;
      const convId = body.conversationId;
      if (userEmail) {
        (async () => {
          try {
            const dbUser = await findOrCreateUser(userEmail);
            if (dbUser && convId) {
              await addMessage(convId, "user", latestMessage);
              await addMessage(convId, "assistant", reply);
            }
            if (dbUser && decision.profile) {
              await upsertProfile(dbUser.id, {
                name: clientProfile.name || null,
                location: clientProfile.location || null,
                background: decision.profile.background || null,
                likes: decision.profile.likes || null,
                dislikes: decision.profile.dislikes || null,
                work_style: decision.profile.workStyle || null,
                constraints: decision.profile.constraints || null,
                goal: decision.profile.goal || null,
                profile_build_percent: Math.round((6 - missingFields.length) / 6 * 100),
              });
            }
          } catch (dbErr: any) {
            console.error("DB persist error (non-blocking):", dbErr?.message);
          }
        })();
      }
    }

    // ============================================
    // 5. RESPOND — same contract as before
    // ============================================
    return res.status(200).json({
      success: true,
      reply,
      language,
      jobs,
      quickReplies: buildQuickReplies(decision, jobs.length > 0),
      interview: {
        stage: decision.mode,
        isInterviewMode: decision.mode === "discovery",
        shouldShowSummary,
        conversationDepth: decision.conversationDepth,
        profileProgress: `${6 - missingFields.length}/6`,
        missingFields,
        summaryTitle: decision.mode === "analysis" ? (language === "de" ? "Mein Bild von dir" : "My picture of you") : "",
        summary: buildAnalysisSummary(decision),
        strengths,
        directions,
        openQuestions: [],
        nextQuestion: decision.nextQuestion,
        profile: decision.profile,
        enrichment: decision.enrichment,
      },
      jobDetail: buildJobDetailPayload(jobs[0], language),
      application: buildApplicationPayload(jobs[0], language),
      premium: {
        isPremium,
        freeJobsVisible: 1,
        totalJobsFound: jobs.length,
        lockedJobs: jobs.filter((j) => j.locked).length,
      },
      meta: {
        model: OPENAI_API_KEY ? OPENAI_MODEL : "fallback",
        mode: decision.mode,
        matchConfidence: decision.matchConfidence,
        usedRealJobs,
      },
      hint: (decision.mode === "early_match" || decision.mode === "matching") && jobs.length > 0
        ? (language === "de"
          ? (decision.matchConfidence === "early"
            ? "Nicht zufrieden? Schreib weiter mit Nina, um genauere Ergebnisse zu bekommen."
            : "Du kannst Nina jederzeit bitten, anders zu filtern.")
          : (decision.matchConfidence === "early"
            ? "Not satisfied? Keep chatting with Nina for better results."
            : "You can ask Nina anytime to filter differently."))
        : null,
    });
  } catch (error: any) {
    console.error("Chat route error:", error);
    return res.status(500).json({
      success: false,
      error: "Fehler in /api/chat",
      message: error?.message || "unknown",
    });
  }
});

// --- Standalone job search endpoint ---

router.post("/jobs", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const query = sanitizeText(body.query || body.message || "");
    const isPremium = Boolean(body.isPremium);
    const language: "de" | "en" = body.language === "en" ? "en" : "de";

    if (!query) {
      return res.status(400).json({ success: false, error: language === "de" ? "Suchanfrage fehlt." : "Query is missing." });
    }

    const jobs = (await searchRealJobs(
      { query, location: sanitizeText(body.location || ""), page: 1, isRemote: false },
      isPremium
    )) as JobResult[];

    return res.status(200).json({
      success: true,
      jobs,
      premium: { isPremium, freeJobsVisible: 1, totalJobsFound: jobs.length, lockedJobs: jobs.filter((j) => j.locked).length },
    });
  } catch (error: any) {
    console.error("Jobs route error:", error);
    return res.status(500).json({ success: false, error: "Fehler beim Laden der Jobs.", message: error?.message || "unknown" });
  }
});

export default router;
