/**
 * Signal detection — reads between the lines of what the user says.
 * Extracts underlying personality, motivation and work-style signals
 * that inform WHAT to ask next and HOW to phrase it.
 */

export type Signal =
  | "strategy"
  | "competition"
  | "creativity"
  | "structure"
  | "people"
  | "independence"
  | "risk"
  | "focus"
  | "security"
  | "meaning"
  | "growth"
  | "variety"
  | "calm"
  | "leadership"
  | "technical"
  | "hands-on";

type SignalRule = {
  signal: Signal;
  patterns: string[];
};

const SIGNAL_RULES: SignalRule[] = [
  {
    signal: "strategy",
    patterns: [
      "strateg", "planen", "denken", "schach", "taktik", "optimier",
      "zocken", "gaming", "spiel", "game", "chess", "plan", "thinking",
      "entscheid", "decision", "analysier", "kalkulier",
    ],
  },
  {
    signal: "competition",
    patterns: [
      "gewinnen", "wettbewerb", "competition", "sport", "wettkampf",
      "challenge", "herausforder", "win", "compete", "ehrgeiz", "ambition",
      "leistung", "performance", "beste", "top",
    ],
  },
  {
    signal: "creativity",
    patterns: [
      "kreativ", "creative", "design", "gestalten", "kunst", "art",
      "ideen", "ideas", "erfind", "invent", "schreiben", "writing",
      "musik", "music", "film", "foto", "photo", "content",
      "visuell", "visual", "ästhetik",
    ],
  },
  {
    signal: "structure",
    patterns: [
      "struktur", "ordnung", "organisier", "organize", "prozess",
      "system", "regeln", "rules", "klar", "clear", "plan",
      "sauber", "clean", "genau", "precise", "detail",
    ],
  },
  {
    signal: "people",
    patterns: [
      "menschen", "leute", "team", "kolleg", "kunden", "customer",
      "people", "zusammen", "together", "helfen", "help", "beraten",
      "counsel", "communicate", "kommunik", "sozial", "social",
      "kontakt", "contact",
    ],
  },
  {
    signal: "independence",
    patterns: [
      "allein", "solo", "eigenständig", "independent", "freiheit",
      "freedom", "selbst", "own", "autonom", "flexible", "flexibel",
      "frei", "free", "eigene", "selber",
    ],
  },
  {
    signal: "risk",
    patterns: [
      "risiko", "risk", "startup", "gründ", "found", "wagnis",
      "venture", "abenteuer", "adventure", "mutig", "bold",
      "neu", "new", "unbekannt", "unknown",
    ],
  },
  {
    signal: "focus",
    patterns: [
      "fokus", "focus", "tief", "deep", "konzentrier", "concentrate",
      "eintauchen", "immerse", "flow", "vertieft", "absorbed",
      "ruhig", "quiet", "zone", "drin sein",
    ],
  },
  {
    signal: "security",
    patterns: [
      "sicher", "secure", "stabil", "stable", "verlässlich", "reliable",
      "festanstellung", "permanent", "unbefristet", "gehalt",
      "planbar", "vorhersehbar", "predictable",
    ],
  },
  {
    signal: "meaning",
    patterns: [
      "sinn", "meaning", "purpose", "wirkung", "impact", "wichtig",
      "important", "beitrag", "contribution", "welt", "world",
      "veränder", "change", "nachhaltig", "sustainable",
    ],
  },
  {
    signal: "growth",
    patterns: [
      "lernen", "learn", "entwickl", "develop", "wachs", "grow",
      "weiterbildung", "training", "karriere", "career", "aufstieg",
      "promotion", "besser", "better", "skills",
    ],
  },
  {
    signal: "variety",
    patterns: [
      "abwechslung", "variety", "unterschied", "different",
      "langweilig", "boring", "eintönig", "monoton", "routine",
      "jeden tag anders", "vielfalt", "diverse",
    ],
  },
  {
    signal: "calm",
    patterns: [
      "ruhig", "calm", "kein stress", "no stress", "kein druck",
      "no pressure", "entspannt", "relaxed", "work-life",
      "balance", "gelassen",
    ],
  },
  {
    signal: "leadership",
    patterns: [
      "führ", "lead", "verantwort", "responsib", "manage",
      "chef", "boss", "anleiten", "guide", "mentor",
      "entscheid", "decision",
    ],
  },
  {
    signal: "technical",
    patterns: [
      "techni", "code", "program", "daten", "data", "system",
      "software", "hardware", "digital", "maschine", "machine",
      "entwickl", "engineer",
    ],
  },
  {
    signal: "hands-on",
    patterns: [
      "praktisch", "practical", "hand", "bauen", "build",
      "werkstatt", "workshop", "reparier", "repair", "machen",
      "anpacken", "anfassen", "physisch", "physical",
    ],
  },
];

/**
 * Extract signals from the user's latest message.
 * Returns an array of detected signal types, ordered by relevance.
 */
export function extractSignals(text: string): Signal[] {
  const lower = text.toLowerCase();
  const detected: Signal[] = [];

  for (const rule of SIGNAL_RULES) {
    const matchCount = rule.patterns.filter((p) => lower.includes(p)).length;
    if (matchCount > 0) {
      detected.push(rule.signal);
    }
  }

  return detected;
}

/**
 * Extract signals from the full conversation (user messages only).
 */
export function extractConversationSignals(userTexts: string[]): Signal[] {
  const combined = userTexts.join(" ");
  return extractSignals(combined);
}

// ============================================================
// SIGNAL-BASED QUESTION GUIDANCE
// ============================================================

type QuestionHint = {
  contextDe: string;
  contextEn: string;
};

/**
 * Generate dynamic questioning guidance based on detected signals.
 * This replaces the static FIELD_GUIDANCE with context-aware instructions.
 */
export function buildSignalGuidance(
  signals: Signal[],
  latestMessage: string,
  nextField: string | null,
  language: "de" | "en"
): string {
  if (signals.length === 0 && !nextField) return "";

  const signalLabels: Record<Signal, { de: string; en: string }> = {
    strategy: { de: "Strategisches Denken", en: "Strategic thinking" },
    competition: { de: "Wettbewerb / Ehrgeiz", en: "Competition / Ambition" },
    creativity: { de: "Kreativität / Gestaltung", en: "Creativity / Design" },
    structure: { de: "Struktur / Ordnung", en: "Structure / Order" },
    people: { de: "Menschenkontakt", en: "People interaction" },
    independence: { de: "Eigenständigkeit / Freiheit", en: "Independence / Freedom" },
    risk: { de: "Risikobereitschaft", en: "Risk tolerance" },
    focus: { de: "Tiefe Konzentration / Flow", en: "Deep focus / Flow" },
    security: { de: "Sicherheit / Stabilität", en: "Security / Stability" },
    meaning: { de: "Sinn / Wirkung", en: "Meaning / Impact" },
    growth: { de: "Wachstum / Lernen", en: "Growth / Learning" },
    variety: { de: "Abwechslung", en: "Variety" },
    calm: { de: "Ruhe / Balance", en: "Calm / Balance" },
    leadership: { de: "Führung / Verantwortung", en: "Leadership / Responsibility" },
    technical: { de: "Technik / Daten", en: "Technical / Data" },
    "hands-on": { de: "Praktisch / Anpacken", en: "Hands-on / Practical" },
  };

  const signalList = signals.map((s) =>
    language === "de" ? signalLabels[s].de : signalLabels[s].en
  );

  if (language === "de") {
    let guidance = "";

    if (signals.length > 0) {
      guidance += `\nERKANNTE SIGNALE im letzten Input: ${signalList.join(", ")}`;
      guidance += `\nDer Nutzer sagte: "${latestMessage}"`;
      guidance += `\n\nNutze diese Signale, um deine nächste Frage DIREKT darauf aufzubauen.`;
      guidance += `\nBeziehe dich auf das, was der Nutzer gesagt hat — nicht auf eine generische Vorlage.`;

      // Signal-specific follow-up hints
      if (signals.includes("strategy") || signals.includes("focus")) {
        guidance += `\nDer Nutzer zeigt Interesse an tiefem, strategischem Denken. Frag nach, ob er das beruflich auch sucht — z.B. Analyse, Planung, komplexe Probleme lösen.`;
      }
      if (signals.includes("creativity")) {
        guidance += `\nKreativität ist ein klares Signal. Frag, ob es eher visuell/gestalterisch ist oder konzeptionell — und in welchem Kontext.`;
      }
      if (signals.includes("people")) {
        guidance += `\nMenschenkontakt ist wichtig. Kläre: Teamarbeit, Kundenkontakt, Beratung — oder eher Führung?`;
      }
      if (signals.includes("independence")) {
        guidance += `\nFreiheit/Eigenständigkeit ist ein Wert. Frag, ob das bedeutet: eigene Projekte, remote, flexible Zeiten oder eigene Entscheidungen.`;
      }
      if (signals.includes("security")) {
        guidance += `\nSicherheit ist prioritär. Frag nach: Festanstellung, planbares Gehalt, oder eher Branchensicherheit?`;
      }
      if (signals.includes("variety")) {
        guidance += `\nAbwechslung ist wichtig — monotone Arbeit nervt. Frag, was Abwechslung für den Nutzer konkret bedeutet.`;
      }
    }

    guidance += `\n\nFRAGE-REGELN:`;
    guidance += `\n- Bau die Frage auf der letzten Antwort auf, nicht auf einer Vorlage.`;
    guidance += `\n- Vergleiche Optionen: "Ist es eher X oder eher Y?"`;
    guidance += `\n- Verenge: "Du sagst Z — meinst du damit eher A oder B?"`;
    guidance += `\n- Kleine Reaktion erlaubt: "Okay, das sagt einiges." / "Spannend." / "Das ist schon mal klar."`;
    guidance += `\n- Dann EINE scharfe Folgefrage.`;
    guidance += `\n- NIEMALS die gleiche Fragestruktur wie in der letzten Nachricht wiederholen.`;

    return guidance;
  }

  // English
  let guidance = "";

  if (signals.length > 0) {
    guidance += `\nDETECTED SIGNALS in latest input: ${signalList.join(", ")}`;
    guidance += `\nUser said: "${latestMessage}"`;
    guidance += `\nUse these signals to build your next question DIRECTLY on what the user said.`;
    guidance += `\nReference their actual words — not a generic template.`;

    if (signals.includes("strategy") || signals.includes("focus")) {
      guidance += `\nUser shows interest in deep, strategic thinking. Ask if they want that professionally — e.g. analysis, planning, complex problem solving.`;
    }
    if (signals.includes("creativity")) {
      guidance += `\nCreativity is a clear signal. Ask: visual/design or conceptual — and in what context.`;
    }
    if (signals.includes("people")) {
      guidance += `\nPeople interaction matters. Clarify: teamwork, customer contact, consulting — or leadership?`;
    }
    if (signals.includes("independence")) {
      guidance += `\nFreedom/independence is a value. Ask what that means: own projects, remote, flexible hours, or own decisions.`;
    }
    if (signals.includes("security")) {
      guidance += `\nSecurity is priority. Ask: permanent contract, predictable salary, or industry stability?`;
    }
    if (signals.includes("variety")) {
      guidance += `\nVariety matters — monotony is a problem. Ask what variety means concretely.`;
    }
  }

  guidance += `\n\nQUESTION RULES:`;
  guidance += `\n- Build the question on the last answer, not a template.`;
  guidance += `\n- Compare options: "Is it more X or more Y?"`;
  guidance += `\n- Narrow down: "You said Z — do you mean more A or B?"`;
  guidance += `\n- Small reactions allowed: "Okay, that says a lot." / "Interesting." / "That's already clear."`;
  guidance += `\n- Then ONE sharp follow-up question.`;
  guidance += `\n- NEVER repeat the same question structure as the previous message.`;

  return guidance;
}

/**
 * Generate low-effort recovery guidance based on detected signals.
 * Instead of a generic "give examples", uses signals to craft a smart pivot.
 */
export function buildLowEffortRecovery(
  signals: Signal[],
  conversationSignals: Signal[],
  nextField: string | null,
  language: "de" | "en"
): string {
  // Use conversation-level signals if the latest message has none
  const activeSignals = signals.length > 0 ? signals : conversationSignals;

  if (language === "de") {
    let recovery = `\nLOW-EFFORT-ANTWORT — der Nutzer weicht aus.`;
    recovery += `\nGib nicht nach, aber sei cool.`;

    if (activeSignals.length > 0) {
      // Signal-aware pivot
      if (activeSignals.includes("creativity")) {
        recovery += `\nBeispiel-Pivot: "Alles gut. Lass es uns anders angehen — wenn du dir deinen perfekten Arbeitstag vorstellen könntest: wäre da eher Gestalten, Schreiben oder Ideen entwickeln dabei?"`;
      } else if (activeSignals.includes("people")) {
        recovery += `\nBeispiel-Pivot: "Kein Stress. Einfache Frage: Arbeitest du lieber mit Menschen oder lieber für dich?"`;
      } else if (activeSignals.includes("strategy") || activeSignals.includes("focus")) {
        recovery += `\nBeispiel-Pivot: "Okay — dann drehen wir es um. Was hat dich beim Arbeiten zuletzt eher gestört: zu viel Routine, zu wenig Tiefe oder die falschen Aufgaben?"`;
      } else {
        recovery += `\nBeispiel-Pivot: "Alles gut. Lass es uns einfacher machen — was war bei deinem letzten Job eher positiv: Menschenkontakt, Struktur oder Freiheit?"`;
      }
    } else {
      // No signals — general pivot
      if (nextField === "likes") {
        recovery += `\nBeispiel-Pivot: "Kein Stress. Denk mal an einen richtig guten Tag — nicht unbedingt Arbeit. Was hat den gut gemacht?"`;
      } else if (nextField === "dislikes") {
        recovery += `\nBeispiel-Pivot: "Okay, dann anders. Was war bei deinem letzten Job eher nervig: die Aufgaben, die Leute oder die Struktur?"`;
      } else if (nextField === "workStyle") {
        recovery += `\nBeispiel-Pivot: "Einfache Frage — kein richtig oder falsch: Montag morgen, neues Projekt. Startest du lieber allein oder im Team-Call?"`;
      } else {
        recovery += `\nBeispiel-Pivot: "Alles gut — muss nicht perfekt sein. Was war bei deinem letzten Job eher okay und was eher nicht?"`;
      }
    }

    recovery += `\n\nREGELN:`;
    recovery += `\n- Zeig Verständnis, kein Druck.`;
    recovery += `\n- Biete 2-3 konkrete Optionen an.`;
    recovery += `\n- Oder drehe die Frage um ("Was war eher negativ?").`;
    recovery += `\n- Kleine Reaktion: "Alles gut." / "Kein Stress." / "Okay, drehen wir es um."`;

    return recovery;
  }

  // English
  let recovery = `\nLOW-EFFORT ANSWER — user is deflecting.`;
  recovery += `\nDon't give up, but stay cool.`;

  if (activeSignals.length > 0) {
    if (activeSignals.includes("creativity")) {
      recovery += `\nExample pivot: "No worries. Let's try it differently — if you could design your perfect work day, would it involve creating, writing, or brainstorming?"`;
    } else if (activeSignals.includes("people")) {
      recovery += `\nExample pivot: "No stress. Simple question: do you prefer working with people or on your own?"`;
    } else {
      recovery += `\nExample pivot: "All good. Let's make it simpler — in your last job, what was more positive: the people, the structure, or the freedom?"`;
    }
  } else {
    if (nextField === "likes") {
      recovery += `\nExample pivot: "No stress. Think of a really good day — not necessarily work. What made it good?"`;
    } else if (nextField === "dislikes") {
      recovery += `\nExample pivot: "Okay, let's flip it. In your last job, what bugged you more: the tasks, the people, or the structure?"`;
    } else {
      recovery += `\nExample pivot: "All good — doesn't have to be perfect. What was okay in your last job and what wasn't?"`;
    }
  }

  recovery += `\n\nRULES:`;
  recovery += `\n- Show understanding, no pressure.`;
  recovery += `\n- Offer 2-3 concrete options.`;
  recovery += `\n- Or flip the question ("What was more negative?").`;
  recovery += `\n- Small reaction: "No worries." / "All good." / "Okay, let's flip it."`;

  return recovery;
}
