import { Router, Request, Response } from "express";

const router = Router();

const JOOBLE_API_KEY = process.env.JOOBLE_API_KEY;

router.post("/search", async (req: Request, res: Response) => {
  try {
    const { query, location } = req.body;

    const response = await fetch(
      `https://jooble.org/api/${JOOBLE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords: query,
          location: location || "Germany",
        }),
      }
    );

    const data = await response.json();

    const jobs = (data.jobs || []).slice(0, 5).map((job: any, i: number) => ({
      id: `real_${i}`,
      title: job.title,
      company: job.company || "Unbekannt",
      meta: `${job.location || "Deutschland"} · ${job.type || "Vollzeit"}`,
      match: "Live",
      why: "Dieser Job wurde live aus dem Markt gefunden.",
      strengths: ["Echter Job", "Direkter Link verfügbar"],
      risks: ["Details variieren je nach Anbieter"],
      recommendation: "Nova empfiehlt, die Anzeige direkt zu prüfen.",
      url: job.link,
    }));

    res.json({ success: true, jobs });
  } catch (e) {
    res.status(500).json({ success: false, error: "Jobsuche fehlgeschlagen" });
  }
});

export default router;