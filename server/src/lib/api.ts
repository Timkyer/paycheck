const API_BASE_URL = "http://localhost:3003";

// 🔍 Health Check (optional, zum Testen)
export async function checkChatHealth() {
  const res = await fetch(`${API_BASE_URL}/api/chat/health`);

  if (!res.ok) {
    throw new Error("Health Check fehlgeschlagen");
  }

  return res.json();
}

// 🤖 Chat Nachricht senden
export async function sendMessage(message: string) {
  const res = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message,
      isPremium: false, // später dynamisch machen
    }),
  });

  if (!res.ok) {
    throw new Error("Fehler beim Senden der Nachricht");
  }

  return res.json();
}