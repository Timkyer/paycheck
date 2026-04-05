import { synthesizeSpeech } from "../api/api";

// ============================================================
// TTS — Play Nina's voice
// ============================================================

let currentAudio: HTMLAudioElement | null = null;

export function stopSpeaking() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

export async function speak(text: string): Promise<void> {
  stopSpeaking();
  try {
    const blob = await synthesizeSpeech(text);
    const url = URL.createObjectURL(blob);
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      currentAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        reject(new Error("Audio playback failed"));
      };
      audio.play().catch((err) => {
        URL.revokeObjectURL(url);
        currentAudio = null;
        reject(err);
      });
    });
  } catch (err) {
    console.error("TTS failed:", err);
    throw err;
  }
}

export function isSpeaking(): boolean {
  return currentAudio !== null && !currentAudio.paused;
}

// ============================================================
// STT — Speech Recognition (Web Speech API)
// ============================================================

type SpeechRecognitionInstance = any;

export function isSpeechRecognitionSupported(): boolean {
  return !!(
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition
  );
}

export function createSpeechRecognition(options: {
  lang?: string;
  onResult: (transcript: string) => void;
  onEnd: () => void;
  onError: (error: string) => void;
}): { start: () => void; stop: () => void; abort: () => void } | null {
  const SpeechRecognition =
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) return null;

  const recognition: SpeechRecognitionInstance = new SpeechRecognition();
  recognition.lang = options.lang || "de-DE";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event: any) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    if (transcript.trim()) {
      options.onResult(transcript.trim());
    }
  };

  recognition.onend = () => options.onEnd();

  recognition.onerror = (event: any) => {
    const error = event.error || "unknown";
    if (error === "no-speech") {
      options.onEnd();
    } else {
      options.onError(error);
    }
  };

  return {
    start: () => {
      try {
        recognition.start();
      } catch {
        // Already started
      }
    },
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Already stopped
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // Already aborted
      }
    },
  };
}

// ============================================================
// Persistence
// ============================================================

const ONBOARDING_KEY = "nina_onboarding_completed";
const MODE_KEY = "nina_preferred_mode";

export function isOnboardingCompleted(): boolean {
  return localStorage.getItem(ONBOARDING_KEY) === "true";
}

export function setOnboardingCompleted() {
  localStorage.setItem(ONBOARDING_KEY, "true");
}

export function resetOnboarding() {
  localStorage.removeItem(ONBOARDING_KEY);
}

export function getPreferredMode(): "voice" | "chat" {
  const stored = localStorage.getItem(MODE_KEY);
  return stored === "voice" ? "voice" : "chat";
}

export function setPreferredMode(mode: "voice" | "chat") {
  localStorage.setItem(MODE_KEY, mode);
}
