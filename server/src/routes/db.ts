import { Router, Request, Response } from "express";
import {
  findOrCreateUser,
  getProfile,
  upsertProfile,
  createConversation,
  getConversations,
  getMessages,
  getJobMatches,
  createApplication,
  updateApplication,
} from "../lib/db";
import { isSupabaseConfigured } from "../lib/supabase";

const router = Router();

// Health check
router.get("/health", (_req: Request, res: Response) => {
  res.json({ success: true, route: "db", supabaseConfigured: isSupabaseConfigured() });
});

// Get or create user
router.post("/user", async (req: Request, res: Response) => {
  try {
    const { email, firstName, lastName } = req.body;
    if (!email) return res.status(400).json({ success: false, error: "Email required" });
    const user = await findOrCreateUser(email, firstName, lastName);
    res.json({ success: true, user });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Get profile
router.get("/profile/:userId", async (req: Request, res: Response) => {
  try {
    const profile = await getProfile(req.params.userId as string);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Update profile
router.post("/profile/:userId", async (req: Request, res: Response) => {
  try {
    const profile = await upsertProfile(req.params.userId as string, req.body);
    res.json({ success: true, profile });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Create conversation
router.post("/conversations", async (req: Request, res: Response) => {
  try {
    const { userId, title } = req.body;
    if (!userId) return res.status(400).json({ success: false, error: "userId required" });
    const conversation = await createConversation(userId, title);
    res.json({ success: true, conversation });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Get conversations
router.get("/conversations/:userId", async (req: Request, res: Response) => {
  try {
    const conversations = await getConversations(req.params.userId as string);
    res.json({ success: true, conversations });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Get messages
router.get("/messages/:conversationId", async (req: Request, res: Response) => {
  try {
    const messages = await getMessages(req.params.conversationId as string);
    res.json({ success: true, messages });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Get job matches
router.get("/matches/:userId", async (req: Request, res: Response) => {
  try {
    const matches = await getJobMatches(req.params.userId as string);
    res.json({ success: true, matches });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Create application
router.post("/applications", async (req: Request, res: Response) => {
  try {
    const { userId, jobId } = req.body;
    if (!userId) return res.status(400).json({ success: false, error: "userId required" });
    const application = await createApplication(userId, jobId);
    res.json({ success: true, application });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Update application
router.patch("/applications/:id", async (req: Request, res: Response) => {
  try {
    const application = await updateApplication(req.params.id as string, req.body);
    res.json({ success: true, application });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

export default router;
