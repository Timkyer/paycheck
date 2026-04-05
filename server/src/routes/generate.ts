import { Router, Request, Response } from "express";
import OpenAI from "openai";

const router = Router();

function getOpenAI() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

async function generate(systemPrompt: string, userPrompt: string): Promise<string> {
  const openai = getOpenAI();
  if (!openai) return "[OpenAI nicht konfiguriert]";

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    temperature: 0.6,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  return completion.choices?.[0]?.message?.content?.trim() || "";
}

// POST /api/generate/cv
router.post("/cv", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const text = await generate(
      "Du bist ein professioneller Karriereberater. Erstelle einen optimierten, strukturierten Lebenslauf auf Deutsch. Verwende klare Abschnitte. Keine Floskeln. Professionell und modern.",
      `Erstelle einen Lebenslauf für:\nName: ${profile?.name || "Bewerber"}\nOrt: ${profile?.location || ""}\nStärken: ${(profile?.likes || []).join(", ")}\nRichtung: ${(profile?.goal || []).join(", ")}\nHintergrund: ${(profile?.background || []).join(", ")}\n${job ? `Zielrolle: ${job.title} bei ${job.company}` : ""}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// POST /api/generate/cover-letter
router.post("/cover-letter", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const text = await generate(
      "Du bist ein professioneller Karriereberater. Erstelle ein überzeugendes Bewerbungsanschreiben auf Deutsch. Kurz, direkt, professionell. Maximal 200 Wörter.",
      `Schreibe ein Anschreiben für:\nName: ${profile?.name || "Bewerber"}\nStärken: ${(profile?.likes || []).join(", ")}\nRichtung: ${(profile?.goal || []).join(", ")}\n${job ? `Stelle: ${job.title} bei ${job.company}\nWarum passend: ${job.why || "Gute Passung"}` : ""}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// POST /api/generate/interview
router.post("/interview", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const text = await generate(
      "Du bist ein Interview-Coach. Erstelle eine strukturierte Interview-Vorbereitung auf Deutsch. Typische Fragen + empfohlene Antworten basierend auf dem Profil.",
      `Interview-Vorbereitung für:\nStärken: ${(profile?.likes || []).join(", ")}\nSchwächen/Risiken: ${(profile?.dislikes || []).join(", ")}\n${job ? `Rolle: ${job.title} bei ${job.company}` : `Richtung: ${(profile?.goal || []).join(", ")}`}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// POST /api/generate/strategy
router.post("/strategy", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const text = await generate(
      "Du bist ein Karrierestratege. Erstelle eine klare Bewerbungsstrategie auf Deutsch. Konkrete Schritte. Zeitplan. Priorisierung.",
      `Strategie für:\nRichtung: ${(profile?.goal || []).join(", ")}\nStärken: ${(profile?.likes || []).join(", ")}\nRahmenbedingungen: ${(profile?.constraints || []).join(", ")}\n${job ? `Fokus-Stelle: ${job.title} bei ${job.company}` : ""}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

export default router;
