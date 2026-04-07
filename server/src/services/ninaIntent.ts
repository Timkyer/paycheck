// ============================================================
// Nina intent classifier (server-side, shared)
// ------------------------------------------------------------
// Single source of truth for intent detection across every
// Nina surface. Consolidates what previously lived in:
//   - client/src/pages/ApplicationHubPage.tsx (classifyRequest)
//   - server/src/chat/decide.ts (mode decisions)
//   - client/src/lib/nina.ts (classifyNinaIntent)
//
// Inputs:  user message + surface + optional current-document
// Output:  NinaIntent (matches domain/types.ts)
//
// Rules (in order):
//   1. Smalltalk / casual / uncertainty      → "smalltalk"
//   2. Explicit generate verbs                → "generate_*"
//   3. Explicit change request (imperative or polite with verb)
//                                             → "update_existing_document"
//      (only valid when a current document is present on the
//       surface; otherwise treated as question)
//   4. Question words or trailing "?"         → question family
//   5. Vague improvement question             → clarify
//   6. Very short / ambiguous                 → clarify
//   7. Default                                → "answer_question"
// ============================================================

import type {
  ConversationSurface,
  DocumentType,
  NinaIntent,
} from "../domain/types";

export type IntentContext = {
  surface: ConversationSurface;
  currentDocument?: { type: DocumentType; content: string };
  hasActiveJob?: boolean;
};

// ------------------------------------------------------------
// Pattern banks
// ------------------------------------------------------------

const SMALLTALK_PATTERNS: RegExp[] = [
  /^(danke( dir)?|thanks|thx|ok(ay)?|alles klar|verstehe|verstanden|cool|super|sch\u00F6n|gut|perfekt|passt|stimmt|achso|hmm+|naja|ja( klar)?|nein|nope|noch unsicher|bin mir.*unsicher|weiss nicht|wei\u00DF nicht|ich \u00FCberlege)[.! ]*$/,
  /^hey( nina)?[.! ]*$/,
  /^hallo( nina)?[.! ]*$/,
  /^(mal sehen|vielleicht)[.! ]*$/,
  /^(klingt gut|h\u00F6rt sich gut an|okay klingt gut)[.! ]*$/,
];

const CONVERSATIONAL_SIGNALS: RegExp[] = [
  /bin( mir)?\s*(noch\s*)?unsicher/,
  /\b(unsicher|zweifel|nervos|nerv\u00F6s|stress|m\u00FCde|\u00FCberfordert|\u00FCberw\u00E4ltigt|motivation|lustlos|angst|zweifle)\b/,
  /was w\u00FCrdest du (an meiner stelle|machen|tun|empfehlen)/,
  /wie findest du (das|es|die bewerbung)( allgemein)?/,
  /was (meinst|denkst|h\u00E4ltst) du( dazu| davon| allgemein)?/,
  /wie siehst du das/,
  /hast du (einen )?(tipp|tipps|rat|empfehlung)/,
];

const GENERATION_VERB = /\b(erstelle|generiere|create|baue|entwickle|entwirf|schreib(e)? (mir )?einen?|brauche einen?|ich brauche|generate)\b/;

const CHANGE_IMPERATIVE = /^(mach(e|s)?\s+(das|es|ihn|den text)?\s*(besser|formeller|pers\u00F6nlicher|k\u00FCrzer|l\u00E4nger|selbstbewusster|emotionaler|direkter|lockerer)|mach(e|s)?|formulier(e)?|schreib(e)?|k\u00FCrz(e|er)?|verk\u00FCrze|verl\u00E4nger(e)?|ver\u00E4nder|\u00E4nder(e)?|pass(e)? (es |das |den text )?an|nimm (raus|weg|mit rein)|f\u00FCge.*(hinzu|ein)|ersetze|streich|\u00FCberarbeite|verbessere|optimiere)\b/;

const POLITE_CHANGE = /(kannst du|k\u00F6nntest du|w\u00FCrdest du|magst du|bitte).*?(\u00E4nder|anpassen|formell|pers\u00F6nlich|k\u00FCrz|l\u00E4nger|verbessere|optimier|\u00FCberarbeite|umschreib|selbstbewusst|motivier|emotional|besser machen)/;

const TONE_DIRECTIVE = /(mach(e|s)?|g[eo]stalte|formulier(e)?|schreib(e)?)\s+(es |das |den text )?(besser|formeller|pers\u00F6nlicher|k\u00FCrzer|l\u00E4nger|selbstbewusster|emotionaler|direkter|freundlicher|professioneller|lockerer)/;

const QUESTION_STARTERS = /^(was|wie|warum|wieso|wann|wo|wer|welche[rns]?|ist das|sind die|kann ich|sollte ich|macht das|passt das|h\u00E4ltst du|meinst du|findest du|glaubst du|siehst du)\b/;

// ------------------------------------------------------------
// Entry point
// ------------------------------------------------------------

export function classifyIntent(rawMessage: string, ctx: IntentContext): NinaIntent {
  const raw = (rawMessage || "").trim();
  const lower = raw.toLowerCase();
  if (!raw) return "ask_clarifying_question";

  const endsWithQuestion = /\?\s*$/.test(raw);

  // 1. SMALLTALK
  if (SMALLTALK_PATTERNS.some((p) => p.test(lower))) return "smalltalk";
  if (CONVERSATIONAL_SIGNALS.some((p) => p.test(lower))) return "smalltalk";

  // 2. EXPLICIT GENERATION
  if (GENERATION_VERB.test(lower)) {
    if (/lebenslauf|\bcv\b|resume/.test(lower)) return "generate_cv";
    if (/anschreiben|cover letter|\bcover\b/.test(lower)) return "generate_cover_letter";
    if (/interview[- ]?(vorbereitung|prep|fragen)?/.test(lower)) return "generate_interview_prep";
    if (/strategie|strategy|vorgehen|plan/.test(lower)) return "generate_strategy";
  }

  // 2b. Email preparation
  if (/bewerbung (schicken|senden|abschicken|versenden)|email (vorbereiten|schreiben|schicken)|mail (vorbereiten|schreiben)/.test(lower)) {
    return "prepare_application_email";
  }

  // 2c. Top job recommendations
  if (/(top|beste|zeig mir).*(jobs?|stellen|rollen)/.test(lower) || /welche jobs passen/.test(lower)) {
    return "recommend_top_jobs";
  }

  // 3. EXPLICIT CHANGE REQUEST — only valid if a document exists on the surface
  const hasImperativeChange = CHANGE_IMPERATIVE.test(lower) || TONE_DIRECTIVE.test(lower);
  const hasPoliteChange = POLITE_CHANGE.test(lower);

  if (ctx.currentDocument) {
    if (hasImperativeChange && !endsWithQuestion) return "update_existing_document";
    if (hasPoliteChange) return "update_existing_document";
  }

  // 4. QUESTIONS
  if (endsWithQuestion || QUESTION_STARTERS.test(lower)) {
    // Ambiguous improvement question without directive verb → clarify
    if (/(besser|verbessern|anders|\u00E4ndern).*\?$/.test(lower) && !hasPoliteChange) {
      return "ask_clarifying_question";
    }
    if (/risik|schw\u00E4ch|l\u00FCck|gap|problem|gefahr/.test(lower)) return "explain_job_risks";
    if (/passt|fit|warum.*(gut|sinnvoll)|geeignet/.test(lower)) return "explain_job_fit";
    if (/n\u00E4chster schritt|was soll ich|was jetzt|wie weiter/.test(lower)) return "recommend_next_step";
    return "answer_question";
  }

  // 5. Analytical topics without question mark
  if (/\b(risik|schw\u00E4ch|l\u00FCck|gap)\b/.test(lower)) return "explain_job_risks";
  if (/\b(passt|fit)\b/.test(lower) && !hasImperativeChange && !hasPoliteChange) return "explain_job_fit";

  // 6. Very short / ambiguous — ask for clarification
  if (raw.split(/\s+/).length <= 3) return "ask_clarifying_question";

  // 7. Default
  return "answer_question";
}
