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