import { Router, Request, Response } from "express";
import { Resend } from "resend";

const router = Router();

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

// POST /api/email/preview — prepare email without sending
router.post("/preview", async (req: Request, res: Response) => {
  try {
    const { to, subject, body, senderName } = req.body;
    if (!to || !subject || !body) {
      return res.status(400).json({ success: false, error: "to, subject, body required" });
    }

    // Build preview (no send)
    const preview = {
      from: `${senderName || "Bewerber"} via Nina <bewerbung@paycheck.app>`,
      to,
      subject,
      body,
      ready: !!getResend(),
    };

    res.json({ success: true, preview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// POST /api/email/send — actually send the email
router.post("/send", async (req: Request, res: Response) => {
  try {
    const { to, subject, body, senderName } = req.body;
    if (!to || !subject || !body) {
      return res.status(400).json({ success: false, error: "to, subject, body required" });
    }

    const resend = getResend();
    if (!resend) {
      return res.status(503).json({ success: false, error: "Email service not configured. Set RESEND_API_KEY." });
    }

    const result = await resend.emails.send({
      from: `${senderName || "Bewerber"} via Nina <bewerbung@paycheck.app>`,
      to: [to],
      subject,
      text: body,
    });

    console.log("📧 Email sent:", { to, subject, id: result.data?.id });

    res.json({
      success: true,
      emailId: result.data?.id,
      message: "Email wurde gesendet.",
    });
  } catch (err: any) {
    console.error("Email send error:", err?.message);
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Health
router.get("/health", (_req: Request, res: Response) => {
  res.json({ success: true, route: "email", configured: !!getResend() });
});

export default router;
