import { Router, Request, Response } from "express";
import { getAllJobs } from "../lib/jobs";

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

export default router;
