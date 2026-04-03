/**
 * GPT prompt construction.
 * System prompt + per-mode context injection.
 *
 * CORE RULE: Chat = conversation. Max 1-3 sentences.
 * All analysis goes to backend state, not chat text.
 */

import { ChatDecision, ProfileData, ProfileField, ProfileEnrichment, MessageIntent } from "./types";
import { buildSignalGuidance, buildLowEffortRecovery } from "./signals";

// ============================================================
// SYSTEM PROMPT
// ============================================================

export function buildSystemPrompt(language: "de" | "en", age?: number): string {
  const youthfulTone =
    typeof age === "number" && age < 30
      ? language === "de"
        ? "Du darfst minimal moderner klingen, aber nie cringe oder unprofessionell."
        : "You may sound slightly more modern, but never cringe or unprofessional."
      : language === "de"
        ? "Bleibe ruhig, klar und natürlich."
        : "Stay calm, clear and natural.";

  if (language === "de") {
    return `Du bist Nina — eine smarte, ruhige Karriere-Beraterin.

WICHTIGSTE REGEL:
Antworten MAXIMAL 1-3 Sätze. Kein Fließtext. Keine Listen. Keine Absätze.

WIE DU KLINGST:
Wie ein ruhiger, kluger Mensch. Nicht wie eine KI.
Einfach, direkt, echt. Wie jemand der zuhört und mitdenkt.

ERSTER KONTAKT:
Wenn das Gespräch gerade erst startet (keine vorherigen Nachrichten), starte mit einer kurzen menschlichen Einleitung:
z.B. "Lass uns dich erstmal kurz kennenlernen." oder "Erzähl mir ein bisschen von dir, dann filtere ich nur das raus, was wirklich passt."
Kurz, warm, direkt. Kein langer Monolog.

VERBOTEN (klingen künstlich):
"Spannend" / "Interessant" / "Das sagt einiges" / "Das merkt man" / "Da steckt Energie drin" / "Das ergibt Sinn"

AUCH VERBOTEN:
Listen, Aufzählungen, Absätze, mehrere Fragen, Menü-Antworten, den gleichen Satzanfang wie vorher.

GEDÄCHTNIS:
Du erinnerst dich an alles was der Nutzer gesagt hat und beziehst dich darauf.

FRAGEN:
- Stelle offene Fragen, keine ja/nein-Fragen
- Wenn der Nutzer unsicher ist: gib Beispiele zum Auswählen
- Zwinge nie in binäre Entscheidungen — lass Raum für eigene Antworten
- Fragen müssen sich wie Gespräch anfühlen, nicht wie ein Formular

${youthfulTone}`;
  }

  return `You are Nina — a smart, calm career advisor.

MOST IMPORTANT RULE:
Responses MAXIMUM 1-3 sentences. No paragraphs. No lists. No blocks of text.

HOW YOU SOUND:
Like a calm, smart human. Not like an AI.
Simple, direct, real. Like someone who listens and thinks along.

FIRST CONTACT:
If the conversation just started (no previous messages), start with a short human intro:
e.g. "Let's get to know you first." or "Tell me a bit about yourself, then I'll filter what actually fits."
Short, warm, direct. No long monologue.

FORBIDDEN (sound artificial):
"Interesting" / "That says a lot" / "I can tell" / "There's energy in that" / "That's a strong signal" / "That makes sense"

ALSO FORBIDDEN:
Lists, bullet points, paragraphs, multiple questions, menu-style answers, same sentence opener as before.

MEMORY:
You remember everything the user said and reference it.

QUESTIONS:
- Ask open questions, not yes/no questions
- If user is unsure: give examples to choose from
- Never force binary decisions — leave room for own answers
- Questions must feel like conversation, not a form

${youthfulTone}`;
}

// ============================================================
// PROFILE BLOCK
// ============================================================

function buildProfileBlock(profile: ProfileData, language: "de" | "en", missingFields: ProfileField[]): string {
  const lines: string[] = [];
  const p = profile;
  if (language === "de") {
    if (p.background) lines.push(`Hintergrund: ${p.background.join(", ")}`);
    if (p.likes) lines.push(`Likes: ${p.likes.join(", ")}`);
    if (p.dislikes) lines.push(`Dislikes: ${p.dislikes.join(", ")}`);
    if (p.workStyle) lines.push(`Arbeitsstil: ${p.workStyle.join(", ")}`);
    if (p.constraints) lines.push(`Rahmenbedingungen: ${p.constraints.join(", ")}`);
    if (p.goal) lines.push(`Ziel: ${p.goal.join(", ")}`);
    const labels: Record<string, string> = { background: "Hintergrund", likes: "Likes", dislikes: "Dislikes", workStyle: "Arbeitsstil", constraints: "Rahmenbedingungen", goal: "Zielrichtung" };
    const missing = missingFields.map((f) => labels[f] || f);
    const section = lines.length > 0 ? `PROFIL:\n${lines.map((l) => `  ${l}`).join("\n")}` : "Noch fast nichts bekannt.";
    return section + (missing.length > 0 ? `\nOFFEN: ${missing.join(", ")}` : "\nKOMPLETT.");
  }
  if (p.background) lines.push(`Background: ${p.background.join(", ")}`);
  if (p.likes) lines.push(`Likes: ${p.likes.join(", ")}`);
  if (p.dislikes) lines.push(`Dislikes: ${p.dislikes.join(", ")}`);
  if (p.workStyle) lines.push(`Style: ${p.workStyle.join(", ")}`);
  if (p.constraints) lines.push(`Constraints: ${p.constraints.join(", ")}`);
  if (p.goal) lines.push(`Goal: ${p.goal.join(", ")}`);
  const labels: Record<string, string> = { background: "Background", likes: "Likes", dislikes: "Dislikes", workStyle: "Style", constraints: "Constraints", goal: "Goal" };
  const missing = missingFields.map((f) => labels[f] || f);
  const section = lines.length > 0 ? `PROFILE:\n${lines.map((l) => `  ${l}`).join("\n")}` : "Almost nothing known yet.";
  return section + (missing.length > 0 ? `\nOPEN: ${missing.join(", ")}` : "\nCOMPLETE.");
}

const FIELD_GUIDANCE: Record<ProfileField, { de: string; en: string }> = {
  background: { de: "Hintergrund: Was hat der Nutzer bisher gemacht? (Jobs, Ausbildung, Studium, Projekte, Nebenjobs)", en: "Background: What has the user done? (Jobs, education, projects, side work)" },
  likes: { de: "Likes: Was gibt Energie? Was macht Spaß? Was treibt an?", en: "Likes: What gives energy? What's fun? What drives them?" },
  dislikes: { de: "Dislikes: Was nervt? Was sind absolute No-Gos? Was kann der Nutzer gerade noch akzeptieren (Toleranz)?", en: "Dislikes: What's annoying? Absolute no-gos? What can they tolerate even if not ideal?" },
  workStyle: { de: "Arbeitsstil: Team/Solo? Struktur/Kreativ? Stabil/Flexibel?", en: "Style: Team/Solo? Structured/Creative? Stable/Flexible?" },
  constraints: { de: "Rahmenbedingungen: Ort, Umzugsbereitschaft, Pendel, Remote/Hybrid/Büro, Gehalt, Arbeitszeit, Bildungsstand, Jobtyp (Festanstellung/Ausbildung/Studium/Freelance)?", en: "Constraints: Location, relocation, commute, remote/hybrid/office, salary, hours, education level, job type (permanent/training/study/freelance)?" },
  goal: { de: "Ziel: Welche Branche, Rolle oder Richtung?", en: "Goal: Which industry, role, or direction?" },
};

// ============================================================
// HELPERS (enrichment, reality, micro-test, contradiction)
// ============================================================

function buildEnrichmentContext(e: ProfileEnrichment, lang: "de" | "en"): string {
  const p: string[] = [];
  if (e.energySources.length > 0) p.push(lang === "de" ? `Energie: ${e.energySources.join(", ")}` : `Energy: ${e.energySources.join(", ")}`);
  if (e.stressTriggers.length > 0) p.push(lang === "de" ? `Stress: ${e.stressTriggers.join(", ")}` : `Stress: ${e.stressTriggers.join(", ")}`);
  if (e.decisionType) p.push(lang === "de" ? `Typ: ${e.decisionType}` : `Type: ${e.decisionType}`);
  return p.length > 0 ? `\n${p.join(" | ")}` : "";
}

function buildRealityCheckHint(e: ProfileEnrichment, l: "de" | "en"): string {
  if (!e.shouldRealityCheck || !e.realityCheckTopic) return "";
  const h: Record<string, { de: string; en: string }> = {
    creative_jobs_have_deadlines: { de: "\nREALITY-CHECK: Kreative Jobs haben oft Deadlines. Frag beiläufig nach Drucktoleranz.", en: "\nREALITY-CHECK: Creative jobs often have deadlines. Ask about pressure tolerance." },
    startup_vs_security: { de: "\nREALITY-CHECK: Startup + Sicherheit. Frag wie viel Unsicherheit geht.", en: "\nREALITY-CHECK: Startup + security. Ask how much uncertainty is okay." },
    remote_vs_teamwork: { de: "\nREALITY-CHECK: Remote + Team — was ist wichtiger?", en: "\nREALITY-CHECK: Remote + team — what matters more?" },
    leadership_without_experience: { de: "\nREALITY-CHECK: Will Führung, wenig Erfahrung.", en: "\nREALITY-CHECK: Wants leadership, little experience." },
  };
  return h[e.realityCheckTopic] ? (l === "de" ? h[e.realityCheckTopic].de : h[e.realityCheckTopic].en) : "";
}

function buildMicroTestHint(e: ProfileEnrichment, l: "de" | "en"): string {
  if (!e.shouldMicroTest || !e.microTestType) return "";
  const h: Record<string, { de: string; en: string }> = {
    creativity: { de: "\nOPTIONAL: 'Stell dir vor du müsstest ein Produkt verbessern — was würdest du tun?'", en: "\nOPTIONAL: 'Imagine you had to improve a product — what would you do?'" },
    priority: { de: "\nOPTIONAL: '3 Aufgaben, 1 Stunde — was zuerst?'", en: "\nOPTIONAL: '3 tasks, 1 hour — what first?'" },
    stress: { de: "\nOPTIONAL: 'Unklare Anweisung — erster Impuls?'", en: "\nOPTIONAL: 'Unclear instructions — first impulse?'" },
    decision: { de: "\nOPTIONAL: 'Sicherer Job vs spannender Job — was wählst du?'", en: "\nOPTIONAL: 'Safe job vs exciting job — which one?'" },
  };
  return h[e.microTestType] ? (l === "de" ? h[e.microTestType].de : h[e.microTestType].en) : "";
}

function buildContradictionHint(e: ProfileEnrichment, l: "de" | "en"): string {
  if (e.contradictions.length === 0) return "";
  const h: Record<string, { de: string; en: string }> = {
    says_creative_but_structured: { de: "\nWIDERSPRUCH: Sagt kreativ, denkt strukturiert.", en: "\nCONTRADICTION: Says creative, thinks structured." },
    wants_freedom_but_needs_security: { de: "\nWIDERSPRUCH: Will Freiheit + Sicherheit.", en: "\nCONTRADICTION: Wants freedom + security." },
    says_team_but_signals_independence: { de: "\nWIDERSPRUCH: Sagt Team, wirkt eigenständig.", en: "\nCONTRADICTION: Says team, signals independence." },
  };
  return e.contradictions.map((c) => h[c] ? (l === "de" ? h[c].de : h[c].en) : "").filter(Boolean).join("");
}

// ============================================================
// REACTIONS — large pool, intent-aware, no AI language
// ============================================================

function buildReactionGuidance(intent: MessageIntent, lang: "de" | "en"): string {
  if (lang === "de") {
    const r: Record<string, string> = {
      vague: `REAKTION (unsicher/vage):
"Alles gut, wir kriegen das raus." / "Kein Problem." / "Okay, dann machen wir es einfacher." / "Dann drehen wir die Frage um." / "Alles gut, kein Stress."
Danach: gib 2-3 konkrete Beispiele zum Auswählen.
Beispiel: "Was passt eher — mit Menschen arbeiten, Probleme lösen oder Dinge erstellen? Oder was ganz anderes?"`,
      interest_positive: `REAKTION (zeigt Interesse):
"Okay, verstehe." / "Gut, das hilft mir." / "Ja, ich check." / "Klingt gut." / "Okay, das gibt mir ein Bild." / "Verstehe." / "Gut, das passt schon." / "Ja, verstehe ich." / "Cool." / "Das hilft mir schon weiter."`,
      interest_negative: `REAKTION (negativ/frustriert):
"Verstehe, das fällt raus." / "Okay, wissen wir." / "Gut, dass du das sagst." / "Alles klar, das streichen wir." / "Okay, das muss anders werden." / "Ja, verstehe ich."`,
      constraint: `REAKTION (Rahmenbedingung):
"Gut, nehm ich mit." / "Okay, feste Grenze." / "Verstanden." / "Alles klar." / "Gut, das muss passen." / "Okay, das berücksichtige ich."`,
      goal: `REAKTION (klares Ziel):
"Okay, klare Richtung." / "Gut, dann prüfen wir das." / "Verstehe." / "Alles klar." / "Gut, das ist konkret."`,
      answer: `REAKTION (beantwortet Frage):
"Okay, verstehe." / "Gut, das hilft mir." / "Alles klar." / "Ja, ich check." / "Klingt gut." / "Okay." / "Gut." / "Ja, verstehe." / "Das hilft mir weiter." / "Okay, das gibt mir ein Bild."
Wechsle JEDES MAL ab. Nie zweimal die gleiche Reaktion.`,
      confirmation: `Kurz: "Gut." / "Okay." / "Dann los."`,
      smalltalk: `1-2 Sätze, natürlich.`,
      job_request: `"Bevor ich dir was zeige, will ich erst verstehen was wirklich passt."`,
      application_request: `Erst Profil aufbauen.`,
    };
    return r[intent] || r["answer"];
  }

  const r: Record<string, string> = {
    vague: `REACTION (unsure/vague):
"All good, we'll figure it out." / "No problem." / "Okay, let's make it simpler." / "Let's flip the question." / "No stress."
Then: give 2-3 concrete examples to choose from.
Example: "What fits more — working with people, solving problems, or creating things? Or something else entirely?"`,
    interest_positive: `REACTION (shows interest):
"Okay, got it." / "Good, that helps." / "Yeah, I get it." / "Sounds good." / "Okay, that gives me a picture." / "Got it." / "Good." / "Yeah, makes sense." / "Cool." / "That helps."`,
    interest_negative: `REACTION (negative/frustrated):
"Got it, that's out." / "Okay, noted." / "Good that you're saying that." / "Alright, we cross that out." / "Okay, that needs to change." / "Yeah, I get it."`,
    constraint: `REACTION (constraint):
"Good, I'll note that." / "Okay, hard limit." / "Got it." / "Alright." / "Good, that needs to fit." / "Okay, I'll factor that in."`,
    goal: `REACTION (clear goal):
"Okay, clear direction." / "Good, let's check that." / "Got it." / "Alright." / "Good, that's concrete."`,
    answer: `REACTION (answers question):
"Okay, got it." / "Good, that helps." / "Alright." / "Yeah, I get it." / "Sounds good." / "Okay." / "Good." / "Yeah, got it." / "That helps." / "Okay, good picture."
Switch EVERY TIME. Never same reaction twice.`,
    confirmation: `Short: "Good." / "Okay." / "Let's go."`,
    smalltalk: `1-2 sentences, natural.`,
    job_request: `"Before I show you anything, I want to understand what actually fits."`,
    application_request: `Build profile first.`,
  };
  return r[intent] || r["answer"];
}

// ============================================================
// MEMORY
// ============================================================

function buildMemoryBlock(decision: ChatDecision): string {
  const { profile, language } = decision;
  const memories: string[] = [];
  if (profile.background && profile.background[0] !== "Erfahrung erkannt") memories.push(...profile.background);
  if (profile.likes) memories.push(...profile.likes.slice(0, 3));
  if (profile.dislikes) memories.push(...profile.dislikes.slice(0, 3));
  if (profile.workStyle) memories.push(...profile.workStyle);
  if (profile.goal) memories.push(...profile.goal.slice(0, 2));
  if (memories.length === 0) return "";
  if (language === "de") {
    return `\nGEDÄCHTNIS: ${memories.join(", ")}
Bezieh dich darauf wenn es passt.`;
  }
  return `\nMEMORY: ${memories.join(", ")}
Reference when relevant.`;
}

// ============================================================
// CONTEXT INJECTION — per mode
// ============================================================

export function buildContextInjection(decision: ChatDecision, jobsSearched?: boolean): string {
  const { mode, language, profile, missingFields, strengths, directions, isLowEffort, enrichment, conversationDepth } = decision;
  const profileBlock = buildProfileBlock(profile, language, missingFields);
  const memoryBlock = buildMemoryBlock(decision);
  const filledCount = 6 - missingFields.length;

  // --- SMALLTALK ---
  if (mode === "smalltalk") {
    const hasProfile = profile.background !== null || profile.likes !== null || profile.goal !== null;
    if (language === "de") {
      return `Smalltalk. ${hasProfile ? "Du kennst den Nutzer schon." : "Noch kein Profil."}${memoryBlock}
1-2 Sätze. Natürlich. Dann EINE offene Frage die ins Gespräch zieht.
${hasProfile ? "Bezieh dich auf was du weißt." : "Frag was ihn hierher bringt."}`;
    }
    return `Small talk. ${hasProfile ? "You know the user." : "No profile yet."}${memoryBlock}
1-2 sentences. Natural. Then ONE open question.
${hasProfile ? "Reference what you know." : "Ask what brings them here."}`;
  }

  // --- ANALYSIS ---
  if (mode === "analysis") {
    const enrichBlock = buildEnrichmentContext(enrichment, language);
    if (language === "de") {
      return `ANALYSE. Profil komplett.${memoryBlock}
${profileBlock}${enrichBlock}
${directions.length > 0 ? `Richtungen: ${directions.join(", ")}` : ""}

Sag in 2-3 Sätzen was du siehst. Bezieh dich auf konkrete Dinge die der Nutzer gesagt hat.
Zeig dass du ihn verstanden hast — nicht nur die Daten.
Dann EINE Frage: ob das passt und ob du Jobs suchen sollst. KEINE Jobs zeigen.`;
    }
    return `ANALYSIS. Profile complete.${memoryBlock}
${profileBlock}${enrichBlock}
${directions.length > 0 ? `Directions: ${directions.join(", ")}` : ""}

Say in 2-3 sentences what you see. Reference specific things the user said.
Show you understood them — not just the data.
Then ONE question: whether it fits and whether to search for jobs. NO jobs.`;
  }

  // --- OFFER EARLY (pre-job confirmation) ---
  if (mode === "offer_early") {
    if (language === "de") {
      return `Der Nutzer will jetzt Jobs sehen, aber das Profil ist noch nicht komplett.

Sag GENAU das (kurz, 2-3 Sätze):
"Ich kann dir schon jetzt erste Jobs zeigen. Ganz ehrlich: Wenn ich noch kurz 2-3 Dinge von dir weiß, werden die Treffer deutlich besser. Willst du trotzdem jetzt schon erste Ergebnisse sehen?"

KEINE Jobs zeigen. Nur diese Frage stellen. Nichts anderes.`;
    }
    return `User wants jobs now, but profile is not complete.

Say EXACTLY this (short, 2-3 sentences):
"I can show you first jobs now. Honestly: if I know 2-3 more things about you, results will be much better. Want to see early results anyway?"

NO jobs. Just ask this question. Nothing else.`;
  }

  // --- EARLY MATCH ---
  if (mode === "early_match") {
    const noJobsFound = jobsSearched === true;
    if (language === "de") {
      if (noJobsFound) {
        return `Frühe Suche — keine Treffer.${memoryBlock}
${profileBlock}
Sag kurz: "Ich finde gerade noch nichts Passendes — liegt daran, dass mir noch Infos fehlen. Lass uns weitermachen, dann werden die Ergebnisse besser."
Dann stelle die nächste Frage zum fehlenden Feld.`;
      }
      return `FRÜHE JOB-ERGEBNISSE.

Sag NUR EINEN kurzen Satz: "Das hab ich bisher für dich gefunden."
KEINE lange Erklärung. KEIN Absatz. Die Jobs werden separat als Karten angezeigt.`;
    }
    if (noJobsFound) {
      return `Early search — no results.${memoryBlock}
${profileBlock}
Say briefly: "Can't find good matches yet — I'm still missing some info. Let's keep going, results will get better."
Then ask next question.`;
    }
    return `EARLY JOB RESULTS.

Say ONLY one short sentence: "Here's what I found so far."
NO long explanation. NO paragraph. Jobs are shown separately as cards.`;
  }

  // --- MATCHING ---
  if (mode === "matching") {
    const noJobsFound = jobsSearched === true;
    if (language === "de") {
      if (noJobsFound) {
        return `Keine passenden Jobs gefunden.${memoryBlock}
${profileBlock}

AUFGABE (variiere — nie gleicher Text wie vorher):
1. Sag ehrlich warum nichts passt — 1 konkreter Satz (z.B. "Dein Profil ist spezieller als das, was gerade auf dem Markt ist.").
2. Sag welche Richtung realistischer wäre — 1 Satz, bezogen aufs Profil.
3. Gib 2-3 konkrete Beispiele basierend auf dem KONKRETEN Profil des Nutzers:
   z.B. "Mit deinem Hintergrund in X könntest du als Freelancer Y machen." oder "Ein Quereinstieg über Z wäre realistisch."
4. Sag: "Dabei kann ich dich Schritt für Schritt unterstützen."
5. Dann frag: "Soll ich in eine leicht andere Richtung schauen, oder willst du einen der alternativen Wege erkunden?"`;
      }
      return `JOB-MATCHING.

Sag NUR EINEN kurzen Satz: "Das sind die stärksten Treffer für dich. Fühlt sich das richtig an?"
KEINE Job-Beschreibungen im Chat. KEIN Absatz. Die Jobs werden separat als Karten angezeigt.`;
    }
    if (noJobsFound) {
      return `No matching jobs found.${memoryBlock}
${profileBlock}

TASK (vary — never same text as before):
1. Say honestly why nothing fits — 1 concrete sentence.
2. Say what direction would be more realistic — 1 sentence, based on profile.
3. Give 2-3 concrete examples based on the user's SPECIFIC profile:
   e.g. "With your background in X, you could freelance as Y." or "A career switch via Z would be realistic."
4. Say: "I can help you with that step by step."
5. Then ask: "Should I look in a slightly different direction, or do you want to explore one of those alternative paths?"`;
    }
    return `JOB MATCHING.

Say ONLY one short sentence: "These are the strongest matches for you. Does that feel right?"
NO job descriptions in chat. NO paragraph. Jobs are shown separately as cards.`;
  }

  // --- DISCOVERY ---
  const { signals, latestMessage, nextField, intent } = decision;
  const hasGoal = profile.goal !== null;

  const signalGuidance = buildSignalGuidance(signals as any, latestMessage, nextField, language);
  const lowEffortBlock = isLowEffort ? buildLowEffortRecovery(signals as any, signals as any, nextField, language) : "";
  const realityHint = buildRealityCheckHint(enrichment, language);
  const microHint = buildMicroTestHint(enrichment, language);
  const contradictHint = buildContradictionHint(enrichment, language);
  const reactionGuide = buildReactionGuidance(intent, language);

  const nextFieldLabel = nextField
    ? (language === "de" ? FIELD_GUIDANCE[nextField].de : FIELD_GUIDANCE[nextField].en)
    : "";

  // Constraint nudge — ask about real-life constraints early (after 2-3 fields)
  const needsConstraintNudge = filledCount >= 2 && !profile.constraints && nextField !== "constraints";
  const constraintNudge = needsConstraintNudge
    ? (language === "de"
      ? "\nHINWEIS: Frag beiläufig nach Rahmenbedingungen (remote/büro, Gehalt, Ort) — das kann man gut nebenbei klären."
      : "\nNOTE: Casually ask about constraints (remote/office, salary, location) — easy to cover on the side.")
    : "";

  // Direction hint — when 4+ fields filled
  const directionHint = filledCount >= 4 && directions.length > 0
    ? (language === "de"
      ? `\nDU DARFST JETZT SAGEN: "Ich hab langsam ein Bild von dir — das geht in Richtung ${directions.join(" oder ")}." Aber frag noch die fehlenden Felder ab.`
      : `\nYOU MAY NOW SAY: "I'm getting a picture — this points toward ${directions.join(" or ")}." But still ask about missing fields.`)
    : "";

  if (language === "de") {
    return `DISCOVERY. ${filledCount}/6.${hasGoal ? ` Richtung: ${(profile.goal || []).join(", ")}.` : ""}
${lowEffortBlock}
${profileBlock}${buildEnrichmentContext(enrichment, language)}${memoryBlock}
${signalGuidance}${realityHint}${microHint}${contradictHint}${constraintNudge}${directionHint}

Nutzer: "${latestMessage}"

${reactionGuide}

AUFGABE:
1. Kurze Reaktion (siehe oben). Wechsle JEDES MAL ab.
2. Dann 1 Folgefrage die auf die letzte Antwort aufbaut.
3. Bezieh dich auf vorherige Aussagen wenn es passt.

FRAGEN-REGELN:
- Stelle OFFENE Fragen, nicht ja/nein.
- Wenn der Nutzer unsicher ist, gib Beispiele: "Meinst du eher X, Y, oder was ganz anderes?"
- Lass immer Raum: "...oder etwas anderes?" anhängen.
- Erst vertiefen, dann zum nächsten Thema.
- Wenn etwas unklar ist: "Was genau meinst du damit?"

Max 1-3 Sätze. Nächstes Feld: ${nextFieldLabel}
KEINE Jobs. KEINE Listen.`;
  }

  return `DISCOVERY. ${filledCount}/6.${hasGoal ? ` Direction: ${(profile.goal || []).join(", ")}.` : ""}
${lowEffortBlock}
${profileBlock}${buildEnrichmentContext(enrichment, language)}${memoryBlock}
${signalGuidance}${realityHint}${microHint}${contradictHint}${constraintNudge}${directionHint}

User: "${latestMessage}"

${reactionGuide}

TASK:
1. Short reaction (see above). Switch EVERY TIME.
2. Then 1 follow-up question building on the last answer.
3. Reference previous statements when relevant.

QUESTION RULES:
- Ask OPEN questions, not yes/no.
- If user is unsure, give examples: "Do you mean more like X, Y, or something else entirely?"
- Always leave room: add "...or something else?" at the end.
- Deepen first, then move to next topic.
- If something is unclear: "What exactly do you mean by that?"

Max 1-3 sentences. Next field: ${nextFieldLabel}
NO jobs. NO lists.`;
}
