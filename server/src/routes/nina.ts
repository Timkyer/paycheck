// ============================================================
// Nina unified orchestration endpoint
// ------------------------------------------------------------
// Every Nina surface (Chat, Nova Hub, Detail, Application Hub,
// Compose, Voice) POSTs to /api/nina/respond and receives a
// NinaRespondResponse with a reply + structured actions[].
//
// This is the replacement for fragmented Nina logic. All new
// frontend integration should go through this endpoint.
// ============================================================

import { Router, Request, Response } from "express";
import { orchestrate } from "../services/ninaOrchestrator";
import type { NinaRespondRequest } from "../domain/types";

const router = Router();

// POST /respond
router.post("/respond", async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as Partial<NinaRespondRequest>;

    if (!body.message || typeof body.message !== "string") {
      return res.status(400).json({
        success: false,
        error: "message fehlt.",
      });
    }
    if (!body.surface) {
      return res.status(400).json({
        success: false,
        error: "surface fehlt.",
      });
    }

    const request: NinaRespondRequest = {
      surface: body.surface,
      mode: body.mode || "text",
      userId: body.userId,
      activeJobId: body.activeJobId,
      applicationId: body.applicationId,
      currentDocument: body.currentDocument,
      message: body.message,
      history: body.history || [],
      profile: body.profile || {},
      isPremium: Boolean(body.isPremium),
    };

    const result = await orchestrate(request);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (e: any) {
    console.error("nina.respond error:", e?.message || e);
    return res.status(500).json({
      success: false,
      error: "Nina konnte gerade nicht antworten.",
      message: e?.message || "unknown",
    });
  }
});

// GET /health
router.get("/health", (_req: Request, res: Response) => {
  res.json({
    success: true,
    route: "nina",
    openaiConfigured: !!process.env.OPENAI_API_KEY,
  });
});

export default router;
