export type NovaThemeMode = "darkBlue" | "lightOrange";

export const novaThemes = {
  darkBlue: {
    pageBackground:
      "radial-gradient(circle at 18% 20%, rgba(63,103,255,0.18), transparent 24%), radial-gradient(circle at 82% 18%, rgba(76,115,255,0.10), transparent 22%), radial-gradient(circle at 50% 80%, rgba(31,48,124,0.14), transparent 34%), #05070f",
    panelBackground:
      "linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
    cardBackground:
      "linear-gradient(180deg, rgba(96,130,255,0.10), rgba(255,255,255,0.03))",
    border: "rgba(255,255,255,0.08)",
    accentBorder: "rgba(117,155,255,0.16)",
    textPrimary: "white",
    textSecondary: "rgba(255,255,255,0.66)",
    textSoft: "rgba(160,188,255,0.86)",
    accent: "#4b72ff",
    accentSoft: "rgba(96,130,255,0.10)",
    accentGlow: "rgba(111,156,255,0.58)",
    buttonGradient:
      "linear-gradient(135deg, rgba(140,170,255,1), rgba(80,120,255,0.9))",
    coreGradient:
      "radial-gradient(circle at 30% 30%, #ffffff, #d6e5ff 34%, #88adff 68%, #4b72ff 100%)",
  },

  lightOrange: {
    pageBackground:
      "radial-gradient(circle at 18% 20%, rgba(255,153,102,0.10), transparent 24%), radial-gradient(circle at 82% 18%, rgba(255,170,120,0.08), transparent 22%), radial-gradient(circle at 50% 80%, rgba(255,145,70,0.08), transparent 34%), #f7f7f4",
    panelBackground:
      "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(248,246,242,0.92))",
    cardBackground:
      "linear-gradient(180deg, rgba(255,145,70,0.08), rgba(255,255,255,0.72))",
    border: "rgba(20,20,20,0.08)",
    accentBorder: "rgba(255,145,70,0.18)",
    textPrimary: "#111111",
    textSecondary: "rgba(17,17,17,0.68)",
    textSoft: "rgba(200,95,20,0.92)",
    accent: "#ff7a2f",
    accentSoft: "rgba(255,145,70,0.10)",
    accentGlow: "rgba(255,122,47,0.30)",
    buttonGradient:
      "linear-gradient(135deg, #ff8a3d, #ff6f1f)",
    coreGradient:
      "radial-gradient(circle at 30% 30%, #ffffff, #ffe3d1 34%, #ff9a57 68%, #ff6f1f 100%)",
  },
} as const;