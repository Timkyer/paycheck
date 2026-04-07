import { Router, Request, Response } from "express";
import { getAllJobs } from "../lib/jobs";
import { analyzeJobFit, rankAndRecommend } from "../services/jobAnalysis";
import type { Job, UserProfile, JobRecommendationsResponse } from "../domain/types";

const router = Router();

router.post("/search", async (req: Request, res: Response) => {
  try {
    const { query, location } = req.body;

    if (!query) {
      return res.status(400).json({ success: false, error: "Query fehlt." });
    }

    const jobs = await getAllJobs({
      query,
      location: location || "",
      isRemote: false,
    });

    // Normalize to the format the client expects
    const formatted = jobs.slice(0, 10).map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      meta: `${job.location} · ${job.type}`,
      match: job.match,
      why: job.why,
      strengths: job.strengths,
      risks: job.risks,
      recommendation: job.recommendation,
      url: job.url,
      source: job.source,
    }));

    res.json({ success: true, jobs: formatted });
  } catch (e: any) {
    console.error("Job search error:", e?.message || e);
    res.status(500).json({ success: false, error: "Jobsuche fehlgeschlagen" });
  }
});

// ============================================================
// POST /recommendations
// ------------------------------------------------------------
// Returns Top N ranked jobs with structured JobAnalysis for each
// (fitScore, realityScore, combinedScore, verdict, strengths,
// risks, positioningAdvice, recommendedNextStep).
//
// Request body:
//   {
//     profile: UserProfile,
//     query?: string,
//     location?: string,
//     isRemote?: boolean,
//     topN?: number (default 3)
//   }
// ============================================================
router.post("/recommendations", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const profile: UserProfile = body.profile || {};
    const query: string = (body.query || "").trim();
    const location: string = (body.location || profile.location || "").trim();
    const isRemote: boolean = Boolean(body.isRemote);
    const topN: number = Math.max(1, Math.min(10, Number(body.topN) || 3));

    if (!query) {
      return res.status(400).json({ success: false, error: "Query fehlt." });
    }

    const rawJobs = await getAllJobs({ query, location, isRemote });

    // Adapt lib/jobs NormalizedJob to domain Job (fields already overlap)
    const candidates: Job[] = rawJobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      location: j.location,
      type: j.type,
      url: j.url,
      salary: j.salary,
      snippet: (j as any).snippet,
      source: j.source,
      updated: (j as any).updated,
      locked: j.locked,
      match: j.match,
      why: j.why,
      strengths: j.strengths,
      risks: j.risks,
      recommendation: j.recommendation,
    }));

    const recommendations = rankAndRecommend(profile, candidates, topN);

    const payload: JobRecommendationsResponse = {
      recommendations,
      totalCandidates: candidates.length,
      query,
      location: location || undefined,
    };

    return res.json({ success: true, ...payload });
  } catch (e: any) {
    console.error("Recommendations error:", e?.message || e);
    return res
      .status(500)
      .json({ success: false, error: "Empfehlungen fehlgeschlagen." });
  }
});

// ============================================================
// POST /analyze
// ------------------------------------------------------------
// Analyzes a single active job against a user profile and
// returns structured JobAnalysis. Used by Detail Page.
//
// Request body: { profile: UserProfile, job: Job }
// ============================================================
router.post("/analyze", (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const profile: UserProfile = body.profile || {};
    const job: Job | undefined = body.job;

    if (!job || !job.id || !job.title) {
      return res.status(400).json({
        success: false,
        error: "Job fehlt oder unvollst\u00E4ndig.",
      });
    }

    const analysis = analyzeJobFit(profile, job);
    return res.json({ success: true, analysis });
  } catch (e: any) {
    console.error("Analyze error:", e?.message || e);
    return res
      .status(500)
      .json({ success: false, error: "Analyse fehlgeschlagen." });
  }
});

export default router;
