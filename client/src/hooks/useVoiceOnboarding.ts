import { useState, useCallback, useRef } from "react";
import { speak, stopSpeaking, isOnboardingCompleted, setOnboardingCompleted, setPreferredMode } from "../services/voice";

export type OnboardingStep =
  | "idle"
  | "greeting"
  | "explain_chat"
  | "explain_analysis"
  | "explain_jobs"
  | "explain_application"
  | "mode_selection"
  | "completed";

export type HighlightTarget = "none" | "chat" | "analysis" | "jobs" | "application" | "all";

type OnboardingStepConfig = {
  step: OnboardingStep;
  highlight: HighlightTarget;
  text: string;
  nextStep: OnboardingStep;
};

function buildSteps(userName?: string): OnboardingStepConfig[] {
  const name = userName || "";
  const greeting = name
    ? `Hallo ${name}, freut mich, dich endlich kennenzulernen. Ich zeige dir kurz, wie alles hier funktioniert.`
    : `Hallo, freut mich, dich kennenzulernen. Ich zeige dir kurz, wie alles hier funktioniert.`;

  return [
    {
      step: "greeting",
      highlight: "all",
      text: greeting,
      nextStep: "explain_chat",
    },
    {
      step: "explain_chat",
      highlight: "chat",
      text: "Hier sprechen wir beide direkt miteinander. Alles, was du mir erzählst, hilft mir, dein Profil besser zu verstehen.",
      nextStep: "explain_analysis",
    },
    {
      step: "explain_analysis",
      highlight: "analysis",
      text: "Rechts siehst du meine Live Analyse. Dort baue ich dein Profil Schritt für Schritt auf und erkenne Richtungen, Stärken und offene Lücken.",
      nextStep: "explain_jobs",
    },
    {
      step: "explain_jobs",
      highlight: "jobs",
      text: "Wenn ich genug über dich weiß, filtere ich passende Jobs für dich heraus. Zuerst grob, später immer präziser.",
      nextStep: "explain_application",
    },
    {
      step: "explain_application",
      highlight: "application",
      text: "Hier unterstütze ich dich später bei Bewerbungen, Unterlagen und den nächsten sinnvollen Schritten.",
      nextStep: "mode_selection",
    },
    {
      step: "mode_selection",
      highlight: "chat",
      text: "Wie willst du weitermachen? Wir können direkt miteinander sprechen, oder du schreibst mir hier im Chat.",
      nextStep: "completed",
    },
  ];
}

export function useVoiceOnboarding(userName?: string) {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>("idle");
  const [highlightTarget, setHighlightTarget] = useState<HighlightTarget>("none");
  const [ninaSpeaking, setNinaSpeaking] = useState(false);
  const [showModeSelection, setShowModeSelection] = useState(false);
  const [ttsAvailable, setTtsAvailable] = useState(true);
  const abortRef = useRef(false);
  const stepsRef = useRef(buildSteps(userName));

  // Update steps if userName changes
  if (userName) {
    stepsRef.current = buildSteps(userName);
  }

  const isActive = currentStep !== "idle" && currentStep !== "completed";

  const shouldStart = useCallback((): boolean => {
    return !isOnboardingCompleted();
  }, []);

  const runStep = useCallback(async (step: OnboardingStep) => {
    if (abortRef.current) return;
    const config = stepsRef.current.find((s) => s.step === step);
    if (!config) return;

    setCurrentStep(step);
    setHighlightTarget(config.highlight);

    if (step === "mode_selection") {
      setNinaSpeaking(true);
      try {
        await speak(config.text);
      } catch {
        setTtsAvailable(false);
      }
      setNinaSpeaking(false);
      setShowModeSelection(true);
      return; // Wait for user choice
    }

    // Speak and advance
    setNinaSpeaking(true);
    try {
      await speak(config.text);
    } catch {
      setTtsAvailable(false);
      // If TTS fails, wait 2s then advance anyway
      await new Promise((r) => setTimeout(r, 2000));
    }
    setNinaSpeaking(false);

    if (abortRef.current) return;

    // Brief pause between steps
    await new Promise((r) => setTimeout(r, 800));

    if (abortRef.current) return;

    // Advance to next step
    if (config.nextStep !== "completed") {
      runStep(config.nextStep);
    }
  }, []);

  const start = useCallback(() => {
    abortRef.current = false;
    runStep("greeting");
  }, [runStep]);

  const skip = useCallback(() => {
    abortRef.current = true;
    stopSpeaking();
    setNinaSpeaking(false);
    setCurrentStep("completed");
    setHighlightTarget("none");
    setShowModeSelection(false);
    setOnboardingCompleted();
  }, []);

  const selectMode = useCallback(async (mode: "voice" | "chat") => {
    setShowModeSelection(false);
    setPreferredMode(mode);

    const text = mode === "voice"
      ? "Perfekt. Dann sprechen wir direkt miteinander. Ich höre dir zu und frage dich Schritt für Schritt alles, was ich brauche."
      : "Alles klar. Dann schreiben wir hier ganz in Ruhe weiter. Wenn du später lieber mit mir sprechen willst, drück einfach auf den Sprech-Button.";

    setNinaSpeaking(true);
    try {
      await speak(text);
    } catch {
      // Silent fail
    }
    setNinaSpeaking(false);

    setCurrentStep("completed");
    setHighlightTarget("none");
    setOnboardingCompleted();
  }, []);

  return {
    currentStep,
    highlightTarget,
    ninaSpeaking,
    showModeSelection,
    isActive,
    ttsAvailable,
    shouldStart,
    start,
    skip,
    selectMode,
  };
}
