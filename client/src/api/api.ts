const API_BASE = "http://localhost:3003/api";

function getUserId() {
  const raw = localStorage.getItem("novara_user");
  if (!raw) return "demo-user";

  try {
    const parsed = JSON.parse(raw);
    return parsed.email || parsed.id || "demo-user";
  } catch {
    return "demo-user";
  }
}

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

type ChatProfile = {
  age?: number;
  location?: string;
  desiredJob?: string;
  experienceLevel?: string;
  skills?: string[];
  language?: "de" | "en";
};

export async function sendChatMessage(
  message: string,
  options?: {
    messages?: ChatMessage[];
    profile?: ChatProfile;
    isPremium?: boolean;
  }
) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      userId: getUserId(),
      messages: options?.messages || [],
      profile: options?.profile || {},
      isPremium: options?.isPremium || false,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Chat request failed");
  }

  return response.json();
}

// Voice TTS — returns audio blob from ElevenLabs via server
export async function synthesizeSpeech(text: string): Promise<Blob> {
  const response = await fetch(`${API_BASE}/voice/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language: "de" }),
  });
  if (!response.ok) {
    throw new Error("TTS request failed");
  }
  return response.blob();
}

// Document generation via OpenAI
export async function generateDocument(type: "cv" | "cover-letter" | "interview" | "strategy", profile: any, job?: any): Promise<string> {
  const response = await fetch(`${API_BASE}/generate/${type}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profile, job }),
  });
  if (!response.ok) throw new Error("Generation failed");
  const data = await response.json();
  return data.text || "";
}

// Nina email rewrite
export async function rewriteEmail(currentText: string, instruction: string, context?: string): Promise<string> {
  const response = await fetch(`${API_BASE}/generate/rewrite`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentText, instruction, context }),
  });
  if (!response.ok) throw new Error("Rewrite failed");
  const data = await response.json();
  return data.text || currentText;
}

// Email preview
export async function previewEmail(to: string, subject: string, body: string, senderName?: string) {
  const response = await fetch(`${API_BASE}/email/preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject, body, senderName }),
  });
  if (!response.ok) throw new Error("Preview failed");
  return response.json();
}

// Email send
export async function sendEmail(to: string, subject: string, body: string, senderName?: string) {
  const response = await fetch(`${API_BASE}/email/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject, body, senderName }),
  });
  if (!response.ok) throw new Error("Email send failed");
  return response.json();
}

// ============================================================
// Structured Nina endpoints — Steps 2/4/6/7 integration
// ------------------------------------------------------------
// These functions wrap the new backend routes that return
// domain-typed payloads (JobAnalysis, Application, etc).
// They are additive — existing API helpers above are untouched.
// ============================================================

// Analyze a single job against a profile → JobAnalysis
export async function analyzeJob(profile: any, job: any): Promise<any | null> {
  try {
    const response = await fetch(`${API_BASE}/jobs/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, job }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.analysis || null;
  } catch {
    return null;
  }
}

// Get Top-N ranked recommendations with structured JobAnalysis for each
export async function getJobRecommendations(
  profile: any,
  query: string,
  location?: string,
  topN: number = 3
): Promise<{ recommendations: any[]; totalCandidates: number } | null> {
  try {
    const response = await fetch(`${API_BASE}/jobs/recommendations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, query, location, topN }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data?.success) return null;
    return {
      recommendations: data.recommendations || [],
      totalCandidates: data.totalCandidates || 0,
    };
  } catch {
    return null;
  }
}

// Applications — create, generate document, prepare email, send
export async function createApplicationApi(
  userId: string,
  jobId?: string,
  job?: any
): Promise<any | null> {
  try {
    const response = await fetch(`${API_BASE}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, jobId, job }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.application || null;
  } catch {
    return null;
  }
}

export async function generateApplicationDocument(
  applicationId: string,
  type: "cv" | "cover_letter" | "interview_prep" | "strategy" | "summary" | "follow_up" | "questions",
  profile: any,
  job?: any
): Promise<any | null> {
  try {
    const response = await fetch(`${API_BASE}/applications/${applicationId}/generate-document`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, profile, job }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.document || null;
  } catch {
    return null;
  }
}

// Unified Nina orchestration — every surface can call this
export async function ninaRespond(request: {
  surface: "hub" | "chat" | "detail" | "application" | "compose" | "voice";
  mode?: "text" | "voice";
  userId?: string;
  activeJobId?: string;
  applicationId?: string;
  currentDocument?: { type: string; content: string };
  message: string;
  history?: { role: "user" | "assistant" | "system"; content: string }[];
  profile?: any;
  isPremium?: boolean;
}): Promise<any | null> {
  try {
    const response = await fetch(`${API_BASE}/nina/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "text", ...request }),
    });
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

// Document parsing — extracts text from PDF, images, or text files
export async function parseDocument(
  base64: string,
  mimeType: string,
  filename?: string
): Promise<{ success: boolean; text: string; method?: string; error?: string; imageBase64?: string; imageMime?: string }> {
  try {
    console.log("[API] parseDocument: sending", { mimeType, filename, base64Length: base64.length });
    const response = await fetch(`${API_BASE}/parse/document`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base64, mimeType, filename }),
    });
    console.log("[API] parseDocument: response status", response.status);
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error("[API] parseDocument: server error", response.status, errText);
      return { success: false, text: "", error: `Server ${response.status}: ${errText.slice(0, 100)}` };
    }
    const data = await response.json();
    console.log("[API] parseDocument: result", { success: data.success, method: data.method, textLength: data.text?.length, error: data.error });
    return data;
  } catch (err: any) {
    console.error("[API] parseDocument: network error", err?.message || err);
    return { success: false, text: "", error: `Network: ${err?.message || "Verbindung fehlgeschlagen"}` };
  }
}

// PDF generation — returns blob for download
export async function downloadPDF(title: string, content: string, type: string): Promise<Blob> {
  const response = await fetch(`${API_BASE}/pdf/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, content, type }),
  });
  if (!response.ok) throw new Error("PDF generation failed");
  return response.blob();
}

// Profile sync to database
export async function syncProfileToDB(userId: string, profile: Record<string, any>) {
  const response = await fetch(`${API_BASE}/db/profile/${userId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!response.ok) throw new Error("Profile sync failed");
  return response.json();
}

export async function searchJobs(query: string, location?: string, isPremium = false) {
  const response = await fetch(`${API_BASE}/jobs/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      location: location || "",
      isPremium,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "Job search failed");
  }

  return response.json();
}