import { Router, Request, Response } from "express";

const router = Router();

const ELEVEN_API_KEY = () => process.env.ELEVEN_API_KEY || "";
const ELEVEN_VOICE_ID = () => process.env.ELEVEN_VOICE_ID || "NeWwGfvdh9eRtTjj7g16";

// POST /api/voice/tts — Convert text to speech via ElevenLabs
router.post("/tts", async (req: Request, res: Response) => {
  try {
    const { text, language } = req.body || {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ success: false, error: "Text is required" });
    }

    const apiKey = ELEVEN_API_KEY();
    if (!apiKey) {
      return res.status(500).json({ success: false, error: "ElevenLabs API key not configured" });
    }

    const voiceId = ELEVEN_VOICE_ID();
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: text.trim(),
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.3,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("ElevenLabs error:", response.status, errText);
      return res.status(502).json({ success: false, error: "TTS generation failed" });
    }

    // Stream audio back to client
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-cache");

    const buffer = await response.arrayBuffer();
    res.send(Buffer.from(buffer));
  } catch (error: any) {
    console.error("Voice TTS error:", error?.message || error);
    res.status(500).json({ success: false, error: "Voice synthesis failed" });
  }
});

// Health check
router.get("/health", (_req: Request, res: Response) => {
  res.json({
    success: true,
    route: "voice",
    elevenLabsConfigured: !!ELEVEN_API_KEY(),
    voiceId: ELEVEN_VOICE_ID(),
  });
});

export default router;
