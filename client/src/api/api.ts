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