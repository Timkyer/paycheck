import { useState, useCallback, useRef } from "react";
import {
  speak,
  stopSpeaking,
  isSpeaking,
  createSpeechRecognition,
  isSpeechRecognitionSupported,
} from "../services/voice";

export type VoiceState = "idle" | "nina_speaking" | "listening" | "processing" | "error";

export function useVoiceMode(options: {
  onTranscript: (text: string) => void;
  onNinaSpeak?: (text: string) => void;
}) {
  const [active, setActive] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [lastTranscript, setLastTranscript] = useState("");
  const [sttSupported] = useState(isSpeechRecognitionSupported);
  const [silenceCount, setSilenceCount] = useState(0);
  const recognitionRef = useRef<ReturnType<typeof createSpeechRecognition> | null>(null);

  const silencePrompts = [
    "Alles gut, nimm dir kurz Zeit.",
    "Du kannst einfach anfangen, ich höre zu.",
    "Sag einfach, was dir gerade am wichtigsten ist.",
  ];

  const startListening = useCallback(() => {
    if (!sttSupported) {
      setVoiceState("error");
      return;
    }

    setVoiceState("listening");

    const recognition = createSpeechRecognition({
      lang: "de-DE",
      onResult: (transcript) => {
        setLastTranscript(transcript);
        setVoiceState("processing");
        setSilenceCount(0);
        options.onTranscript(transcript);
      },
      onEnd: () => {
        // If still in listening state and no result, it was silence
        setVoiceState((prev) => {
          if (prev === "listening") {
            setSilenceCount((c) => c + 1);
            return "idle";
          }
          return prev;
        });
      },
      onError: (error) => {
        console.error("STT error:", error);
        if (error === "not-allowed") {
          setVoiceState("error");
        } else {
          setVoiceState("idle");
        }
      },
    });

    if (recognition) {
      recognitionRef.current = recognition;
      recognition.start();
    } else {
      setVoiceState("error");
    }
  }, [sttSupported, options]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
  }, []);

  // Nina speaks, then listens
  const ninaSpeak = useCallback(async (text: string) => {
    stopListening();
    setVoiceState("nina_speaking");
    options.onNinaSpeak?.(text);

    try {
      await speak(text);
    } catch {
      // TTS failed — continue silently
    }

    setVoiceState("idle");
    // Auto-start listening after Nina finishes
    if (active) {
      // Small pause before listening
      await new Promise((r) => setTimeout(r, 400));
      startListening();
    }
  }, [active, startListening, stopListening, options]);

  // Handle silence — gentle prompt after timeout
  const handleSilence = useCallback(async () => {
    if (silenceCount > 0 && silenceCount <= silencePrompts.length) {
      const prompt = silencePrompts[silenceCount - 1];
      await ninaSpeak(prompt);
    }
  }, [silenceCount, ninaSpeak]);

  const activate = useCallback(() => {
    setActive(true);
    setVoiceState("idle");
    setSilenceCount(0);
  }, []);

  const deactivate = useCallback(() => {
    setActive(false);
    stopSpeaking();
    stopListening();
    setVoiceState("idle");
    setSilenceCount(0);
  }, [stopListening]);

  return {
    active,
    voiceState,
    lastTranscript,
    sttSupported,
    silenceCount,
    activate,
    deactivate,
    startListening,
    stopListening,
    ninaSpeak,
    handleSilence,
    isSpeaking: () => isSpeaking(),
  };
}
