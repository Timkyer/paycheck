import { useState, useRef, useCallback } from "react";
import {
  speak,
  stopSpeaking,
  isSpeechRecognitionSupported,
  createSpeechRecognition,
} from "../services/voice";

export type VoiceState = "idle" | "nina_speaking" | "listening" | "processing" | "error";

export function useVoiceSession(options: {
  onTranscript: (text: string) => void;
}) {
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [active, setActive] = useState(false);
  const sttSupported = isSpeechRecognitionSupported();
  const recognitionRef = useRef<ReturnType<typeof createSpeechRecognition> | null>(null);
  const mountedRef = useRef(true);

  const startListening = useCallback(() => {
    if (!sttSupported) { setVoiceState("error"); return; }
    setVoiceState("listening");
    const recognition = createSpeechRecognition({
      lang: "de-DE",
      onResult: (transcript) => {
        setVoiceState("processing");
        options.onTranscript(transcript);
      },
      onEnd: () => {
        if (mountedRef.current) setVoiceState((prev) => prev === "listening" ? "idle" : prev);
      },
      onError: (err) => {
        if (mountedRef.current) setVoiceState(err === "not-allowed" ? "error" : "idle");
      },
    });
    if (recognition) { recognitionRef.current = recognition; recognition.start(); }
  }, [sttSupported, options.onTranscript]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
  }, []);

  const ninaSpeak = useCallback(async (text: string) => {
    stopListening();
    setVoiceState("nina_speaking");
    try { await speak(text); } catch {}
    if (mountedRef.current) {
      setVoiceState("idle");
      // Auto-listen after Nina finishes
      if (sttSupported) setTimeout(() => { if (mountedRef.current) startListening(); }, 400);
    }
  }, [sttSupported, startListening, stopListening]);

  const activate = useCallback(async (greetingText?: string) => {
    setActive(true);
    mountedRef.current = true;
    if (greetingText) {
      await ninaSpeak(greetingText);
    } else if (sttSupported) {
      setTimeout(() => startListening(), 400);
    }
  }, [ninaSpeak, sttSupported, startListening]);

  const deactivate = useCallback(() => {
    setActive(false);
    stopSpeaking();
    stopListening();
    setVoiceState("idle");
  }, [stopListening]);

  const cleanup = useCallback(() => {
    mountedRef.current = false;
    stopSpeaking();
    recognitionRef.current?.abort();
  }, []);

  return {
    voiceState,
    setVoiceState,
    active,
    sttSupported,
    activate,
    deactivate,
    startListening,
    stopListening,
    ninaSpeak,
    cleanup,
    recognitionRef,
  };
}
