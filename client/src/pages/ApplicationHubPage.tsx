import { useMemo, useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";
import { sendChatMessage, ninaRespond, rewriteEmail, generateDocument, parseDocument } from "../api/api";
import { useNina } from "../context/NinaContext";


type ActiveJob = {
id: string;
title: string;
company: string;
match: string;
meta: string;
why: string;
recommendation: string;
};


type HubDoc = {
id: string;
eyebrow: string;
title: string;
content: string;
};

type AIApplicationData = {
  cv?: string;
  coverLetter?: string;
  profileSummary?: string;
  interviewPrep?: string;
  strategy?: string;
};

type HubMode = "idle" | "write" | "voice";


function MiniWaveIcon() {
  return (
    <span style={miniBarsWrap}>
      <span
        style={{
          ...miniBar,
          height: "7px",
          transform: "translateY(1px)",
          animationDelay: "0s",
        }}
      />
      <span
        style={{
          ...miniBar,
          height: "15px",
          transform: "translateY(-1px)",
          animationDelay: "0.1s",
        }}
      />
      <span
        style={{
          ...miniBar,
          height: "22px",
          transform: "translateY(0px)",
          animationDelay: "0.2s",
        }}
      />
      <span
        style={{
          ...miniBar,
          height: "15px",
          transform: "translateY(-1px)",
          animationDelay: "0.1s",
        }}
      />
      <span
        style={{
          ...miniBar,
          height: "7px",
          transform: "translateY(1px)",
          animationDelay: "0s",
        }}
      />
    </span>
  );
}



// ---------------- Document namespace bridge ----------------
// Three namespaces exist in this file historically:
//   1. docs[] array ids used by the left tabs & selectedDoc:
//      "cv" | "cover" | "prep" | "strategy"  (= UiDocKey)
//   2. aiDocs (AIApplicationData) property names:
//      "cv" | "coverLetter" | "interviewPrep" | "strategy"
//   3. Domain DocumentType used by the orchestrator + repository:
//      "cv" | "cover_letter" | "interview_prep" | "strategy"
//
// UiDocKey is the canonical key used throughout Nina's routing.
// Everything else goes through these translation tables. These are pure
// constants and helpers with no component state, so they live at module
// scope to guarantee initialization order (avoids TDZ ReferenceError
// when visibleDoc reads ALL_UI_KEYS inside the component body).
type UiDocKey = "cv" | "cover" | "prep" | "strategy";
type AiDocKey = "cv" | "coverLetter" | "interviewPrep" | "strategy";
type DomainDocType = "cv" | "cover_letter" | "interview_prep" | "strategy";

const UI_TO_AIDOC: Record<UiDocKey, AiDocKey> = {
  cv: "cv",
  cover: "coverLetter",
  prep: "interviewPrep",
  strategy: "strategy",
};
const UI_TO_DOMAIN: Record<UiDocKey, DomainDocType> = {
  cv: "cv",
  cover: "cover_letter",
  prep: "interview_prep",
  strategy: "strategy",
};
const DOMAIN_TO_UI: Record<DomainDocType, UiDocKey> = {
  cv: "cv",
  cover_letter: "cover",
  interview_prep: "prep",
  strategy: "strategy",
};
const UI_LABEL: Record<UiDocKey, string> = {
  cv: "den Lebenslauf",
  cover: "das Anschreiben",
  prep: "die Interview-Vorbereitung",
  strategy: "die Strategie",
};

const ALL_UI_KEYS: UiDocKey[] = ["cv", "cover", "prep", "strategy"];

// Detect which document the user means from the message itself.
// Returns null if no document is explicitly mentioned — caller decides fallback.
function detectExplicitDoc(message: string): UiDocKey | null {
  const t = message.toLowerCase();
  if (/lebenslauf|\bcv\b|resume/.test(t)) return "cv";
  if (/anschreiben|cover\s*letter|motivations?schreiben/.test(t)) return "cover";
  if (/interview|vorbereitung|vorstell/.test(t)) return "prep";
  if (/strategie|strategy|vorgehen|plan/.test(t)) return "strategy";
  return null;
}

// Resolve to a concrete target: explicit mention wins, then current selection.
function resolveTargetDoc(message: string, currentSelected: string): UiDocKey {
  const explicit = detectExplicitDoc(message);
  if (explicit) return explicit;
  if ((ALL_UI_KEYS as string[]).includes(currentSelected)) return currentSelected as UiDocKey;
  return "cv";
}

// ---------------- CV completeness detector ----------------
// Scans CV content against a checklist of critical blocks. Returns
// the list of missing block ids in priority order. Nina uses this
// to ask focused follow-up questions instead of guessing.
export type CvBlockId =
  | "current_role"
  | "education"
  | "internships_or_experience"
  | "projects"
  | "tools"
  | "strengths"
  | "achievements";

export type CvBlock = {
  id: CvBlockId;
  label: string;
  detect: RegExp;
  question: string;
};

const CV_BLOCKS: CvBlock[] = [
  {
    id: "current_role",
    label: "Aktuelle Rolle / Status",
    detect: /\b(aktuell|derzeit|momentan|stand:|status:|zur\s*zeit|gegenw\u00E4rtig|ich\s*studier|ich\s*arbeit|student|sch\u00FCler|auszubildend|trainee)\b/i,
    question: "Was machst du aktuell beruflich oder in der Ausbildung?",
  },
  {
    id: "education",
    label: "Ausbildung / Studium",
    detect: /\b(studium|universit\u00E4t|hochschule|bachelor|master|diplom|ausbildung|abitur|schule|schulabschluss|abschluss)\b/i,
    question: "Welchen Ausbildungsweg oder welches Studium hast du abgeschlossen oder machst du gerade?",
  },
  {
    id: "internships_or_experience",
    label: "Praktika / Arbeitserfahrung",
    detect: /\b(praktikum|werkstudent|mini\s*job|nebenjob|erfahrung|berufserfahrung|gearbeitet|besch\u00E4ftigt|angestellt|t\u00E4tig\s*(als|bei))\b/i,
    question: "Hast du schon praktische Erfahrung, ein Praktikum oder Projekte in diesem Bereich gemacht?",
  },
  {
    id: "projects",
    label: "Projekte",
    detect: /\b(projekt|projekte|eigenes?\s*projekt|seitenprojekt|side\s*project|eigenleistung|selbst\s*entwickelt)\b/i,
    question: "Hast du konkrete Projekte oder eigene Arbeiten, die ich erw\u00E4hnen kann?",
  },
  {
    id: "tools",
    label: "Tools / Software",
    detect: /\b(tools|software|python|javascript|typescript|react|figma|photoshop|excel|powerpoint|sap|salesforce|notion|slack|jira|trello|canva|adobe|premiere|after\s*effects|blender|unity|git|office)\b/i,
    question: "Mit welchen Tools, Programmen oder Plattformen hast du schon gearbeitet?",
  },
  {
    id: "strengths",
    label: "St\u00E4rken",
    detect: /\b(st\u00E4rken|kompetenzen|soft\s*skills|hard\s*skills|f\u00E4higkeiten)\b/i,
    question: "Was sind deine gr\u00F6\u00DFten St\u00E4rken f\u00FCr diese Rolle?",
  },
  {
    id: "achievements",
    label: "Erfolge / Ergebnisse",
    detect: /\b(erfolg|erfolge|auszeichnung|preis|award|reichweite|umsatz|wachstum|steigerung|ergebnis|ergebnisse|kpi|ziele?\s*erreicht|abgeschlossen\s*mit)\b/i,
    question: "Gibt es Ergebnisse, Erfolge oder Leistungen, die man konkret nennen kann?",
  },
];

export type CvCompletenessReport = {
  missing: CvBlockId[];
  present: CvBlockId[];
  nextQuestion: string | null;
};

export function analyzeCvCompleteness(content: string): CvCompletenessReport {
  if (!content || content.trim().length < 40) {
    return {
      missing: CV_BLOCKS.map((b) => b.id),
      present: [],
      nextQuestion: CV_BLOCKS[0].question,
    };
  }
  const missing: CvBlockId[] = [];
  const present: CvBlockId[] = [];
  for (const block of CV_BLOCKS) {
    if (block.detect.test(content)) present.push(block.id);
    else missing.push(block.id);
  }
  const first = CV_BLOCKS.find((b) => missing.includes(b.id));
  return {
    missing,
    present,
    nextQuestion: first ? first.question : null,
  };
}

// ---------------- Action-based Nina system ----------------
//
// Nina is NOT a chat response system. She is an action engine that
// returns a structured { action, target, payload, message } object.
// The UI dispatches the action to the correct channel:
//
//   - update_document / create_document / update_multiple_documents
//     → mutate document state in the middle panel
//   - focus_document → switch the left tab + scroll
//   - chat_only / clarify → push a short bubble to the right panel
//
// Document content NEVER passes through the chat channel.
// ----------------------------------------------------------

export type NinaActionKind =
  | "chat_only"
  | "update_document"
  | "create_document"
  | "update_multiple_documents"
  | "focus_document"
  | "clarify";

export type NinaActionResult =
  | { action: "chat_only"; message: string }
  | { action: "update_document"; target: UiDocKey; payload: { content: string }; message: string }
  | { action: "create_document"; target: UiDocKey; payload: { content: string }; message: string }
  | { action: "update_multiple_documents"; targets: UiDocKey[]; payload: Partial<Record<UiDocKey, string>>; message: string }
  | { action: "focus_document"; target: UiDocKey; message: string }
  | { action: "clarify"; message: string }
  | { action: "prepare_email"; message: string };

// ---------------- Intent classification (rule-based) ----------------
// Pure, deterministic, rule-based classifier. Does NOT depend on an
// LLM for routing decisions — only for content generation later.
export type IntentKind =
  | "update_document"
  | "create_document"
  | "clarify_target"
  | "prepare_email"
  | "chat_only";

export type Intent = {
  kind: IntentKind;
  target?: UiDocKey;
};

// --- Smalltalk pattern bank (shared with local handler) ---
const SMALLTALK_PATTERNS: RegExp[] = [
  /^(danke( dir| sch\u00F6n)?|thanks|thx|ok(ay)?|alles klar|alles gut|verstehe|verstanden|cool|super|sch\u00F6n|gut|perfekt|passt|stimmt|achso|hmm+|naja|ja( klar)?|nein|nope|noch unsicher|bin mir.*unsicher|weiss nicht|wei\u00DF nicht|ich \u00FCberlege)[.! ]*$/,
  /^(hey|hi|hallo|moin|servus|n'?abend|guten (tag|morgen|abend))( nina)?[.! ]*$/,
  /^wie geht('?s| es dir)[\?.! ]*$/,
  /^(alles\s+gut|alles\s+klar)[\?.! ]*$/,
  /bin( mir)?\s*(noch\s*)?unsicher/,
  /\b(unsicher|zweifel|nerv\u00F6s|stress|lustlos|angst)\b/,
  /was w\u00FCrdest du (an meiner stelle|machen|tun|empfehlen)/,
  /wie findest du (das|es|die bewerbung)/,
  /was (meinst|denkst|h\u00E4ltst) du( dazu| davon)?/,
];

function classifyIntent(
  message: string,
  selectedTabId: string
): Intent {
  const raw = (message || "").trim();
  const lower = raw.toLowerCase();
  if (!raw) return { kind: "chat_only" };

  const endsWithQuestion = /\?\s*$/.test(raw);

  // --- 1. SMALLTALK / conversational signals → chat_only
  if (SMALLTALK_PATTERNS.some((p) => p.test(lower))) return { kind: "chat_only" };

  // --- 2. Explicit feedback questions → chat_only
  if (endsWithQuestion && /(ist das gut|passt das|reicht das|sollte ich|was w\u00FCrdest du verbessern|was fehlt)/.test(lower)) {
    return { kind: "chat_only" };
  }

  // --- 3a. Email preparation intent
  if (/(bewerbung (schicken|senden|abschicken|versenden|verschicken)|email (vorbereiten|schreiben|schicken|senden)|mail (vorbereiten|schreiben|senden)|jetzt bewerben|bewerbung vorbereiten|abschicken|versenden)/.test(lower)) {
    return { kind: "prepare_email" };
  }

  // --- 3. Explicit CREATE verb → create_document
  const createVerb = /\b(erstelle|generiere|baue|entwickle|entwirf|ich brauche|gib mir|create|generate)\b/;
  if (createVerb.test(lower)) {
    const mentioned = detectExplicitDoc(lower);
    if (mentioned) return { kind: "create_document", target: mentioned };
  }

  // --- 4. Explicit CHANGE intent — imperative, polite, tone directive
  const changeImperative = /^(mach(e|s)?\s+(das|es|ihn|den text)?\s*(besser|formeller|pers\u00F6nlicher|k\u00FCrzer|l\u00E4nger|selbstbewusster|emotionaler|direkter|lockerer)|mach(e|s)?|formulier(e)?|schreib(e)?\s+(in|rein|dazu|mehr|noch|bitte)|k\u00FCrz(e|er)?|verk\u00FCrze|verl\u00E4nger(e)?|ver\u00E4nder|\u00E4nder(e)?|pass(e)? (es |das |den text )?an|nimm (raus|weg|mit rein|mit auf)|f\u00FCg(e)?.*(hinzu|ein|rein|mit)|erg\u00E4nz(e)?|bau(e)? (es |das )?(ein|rein|mit rein)|pack(e)? (es |das )?(rein|mit rein|dazu)|leg(e)? (es |das )?(dazu|rein|hinzu)|ersetze|streich|\u00FCberarbeite|verbessere|optimiere|sch\u00E4rf(e)?|spitz(e)? (es |das )?zu|tailor(e)?)\b/;
  const politeChange = /(kannst du|k\u00F6nntest du|w\u00FCrdest du|magst du|bitte|w\u00FCrde).*?(\u00E4nder|anpassen|formell|pers\u00F6nlich|k\u00FCrz|l\u00E4nger|verbessere|optimier|\u00FCberarbeite|umschreib|selbstbewusst|motivier|emotional|besser machen|erg\u00E4nz|hinzuf\u00FCg|einbauen|reinschreib|reinpack|dazupack|reinnehmen|sch\u00E4rf|spitz.*zu|reinschreiben)/;
  const toneDirective = /(mach(e|s)?|formulier(e)?|schreib(e)?|gestalte)\s+(es |das |den text )?(besser|formeller|pers\u00F6nlicher|k\u00FCrzer|l\u00E4nger|selbstbewusster|emotionaler|direkter|freundlicher|professioneller|lockerer|sch\u00E4rfer|pr\u00E4ziser)/;

  const hasChangeIntent = changeImperative.test(lower) || politeChange.test(lower) || toneDirective.test(lower);

  if (hasChangeIntent && !endsWithQuestion) {
    const target = detectExplicitDoc(lower);
    if (target) return { kind: "update_document", target };
    if ((ALL_UI_KEYS as string[]).includes(selectedTabId)) {
      return { kind: "update_document", target: selectedTabId as UiDocKey };
    }
    return { kind: "clarify_target" };
  }

  // --- 5. IMPLICIT INFORMATION ADD
  // Personal facts, experiences, traits, creative work, skills, motivation.
  // These are auto-routed to the right document without asking.
  const factualSignals: Array<{ re: RegExp; defaultTarget: UiDocKey }> = [
    // Education
    { re: /ich\s*hab(e)?\s+.*(studier|abgeschlossen|bachelor|master|diplom|ausbildung|abi|schule|ausbildung)/, defaultTarget: "cv" },
    // Experience: internships, jobs, freelance work
    { re: /ich\s*hab(e)?\s+.*(praktikum|gearbeitet|job|stelle|erfahrung|projekt|freelance|selbst(st)?\u00E4ndig)/, defaultTarget: "cv" },
    // Time spent / roles
    { re: /ich\s*war\s+(bei|als|in)/, defaultTarget: "cv" },
    // Skills / abilities
    { re: /ich\s*kann\s+\w{3,}/, defaultTarget: "cv" },
    { re: /(meine\s+erfahrung|meine\s+st\u00E4rken|meine\s+kenntnisse|meine\s+f\u00E4higkeiten|meine\s+skills)/, defaultTarget: "cv" },
    // Tools / languages
    { re: /\b(python|javascript|typescript|react|figma|photoshop|excel|powerpoint|sap|salesforce|english|deutsch|spanish|franz\u00F6sisch|italienisch|chinesisch|figma|sketch|notion|slack|jira|trello|canva|adobe|premiere|after\s*effects|blender|unity|git)\b/i, defaultTarget: "cv" },
    // Creative work / content creation / social media
    { re: /ich\s*(mache|erstelle|produzier(e)?|drehe|schneide)\s+.*(video|tiktok|instagram|reels|content|podcast|blog|youtube|website|app|design|foto)/, defaultTarget: "cv" },
    { re: /\b(tiktok|instagram|youtube|reels|podcast|content\s*creation|social\s*media)\b/i, defaultTarget: "cv" },
    // Personality traits — "Ich bin sehr kreativ/strukturiert/..."
    { re: /ich\s*bin\s+(sehr\s+|ziemlich\s+|eher\s+)?(kreativ|strukturiert|analytisch|organisiert|kommunikativ|zuverl\u00E4ssig|motiviert|lernbereit|teamf\u00E4hig|belastbar|flexibel|neugierig|ehrgeizig|zielstrebig|empathisch|selbstst\u00E4ndig|eigeninitiat|detailorient|ergebnis|l\u00F6sungsorient)/, defaultTarget: "cv" },
    { re: /ich\s*bin\s+(gut\s+in|stark\s+in|erfahren\s+in)/, defaultTarget: "cv" },
    // Motivation / goals / aspirations
    { re: /(ich\s*will|ich\s*m\u00F6chte|ich\s*strebe|mein\s+ziel\s+ist|was\s+mich\s+antreibt|was\s+mich\s+motivier|ich\s+brenne\s+f\u00FCr)/, defaultTarget: "cover" },
  ];

  for (const { re, defaultTarget } of factualSignals) {
    if (re.test(lower) && !endsWithQuestion) {
      // Explicit doc mention overrides the default target.
      const explicit = detectExplicitDoc(lower);
      return { kind: "update_document", target: explicit || defaultTarget };
    }
  }

  // --- 6. Generic information-add fallback — if user mentions a specific
  // document AND drops a personal fact-ish sentence, route as update.
  const informationAdd = /(ich habe|ich bin|ich hab|mein praktikum|meine erfahrung|meine t\u00E4tigkeit|ich arbeite)/;
  if (informationAdd.test(lower) && !endsWithQuestion) {
    const target = detectExplicitDoc(lower);
    if (target) return { kind: "update_document", target };
    // No explicit target, no clear fact signature → default to CV (personal info).
    return { kind: "update_document", target: "cv" };
  }

  // --- 7. Default
  return { kind: "chat_only" };
}
// -----------------------------------------------------------

export default function ApplicationHubPage() {
const navigate = useNavigate();
const location = useLocation();
const { user } = useAuth();
const isPremium = !!user?.isPremium;

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {});
}


const nina = useNina();

// ── Entry animation ──
// 0=right+hero, 1=center, 2=docs header, 3=doc items, 4=improve header, 5=improve items, 6=premium, 7=done
const [appReveal, setAppReveal] = useState(0);

useEffect(() => {
  const b = 150;
  setTimeout(() => setAppReveal(1), b);        // center
  setTimeout(() => setAppReveal(2), b + 200);   // docs header
  setTimeout(() => setAppReveal(3), b + 380);   // doc items
  setTimeout(() => setAppReveal(4), b + 550);   // improve header
  setTimeout(() => setAppReveal(5), b + 720);   // improve items
  setTimeout(() => setAppReveal(6), b + 890);   // premium
  setTimeout(() => setAppReveal(7), b + 1050);  // done
}, []);

const appVis = (minStage: number, withSlide = false): React.CSSProperties =>
  appReveal >= minStage
    ? { opacity: 1, transform: "translateY(0)", transition: "opacity 0.5s ease-out, transform 0.5s ease-out" }
    : { opacity: 0, ...(withSlide ? { transform: "translateY(8px)" } : {}), pointerEvents: "none" as const, transition: "opacity 0.5s ease-out, transform 0.5s ease-out" };

const activeJob = (location.state?.activeJob as ActiveJob | undefined) || null;
const aiApplication = (location.state?.aiApplication as AIApplicationData | undefined) || null;

// Set active job in NinaContext if passed via route
useEffect(() => {
  if (activeJob) {
    nina.setActiveJob({
      id: activeJob.id,
      title: activeJob.title,
      company: activeJob.company,
      location: activeJob.meta?.split("·")[0]?.trim() || "",
      why: activeJob.why,
    });
  }
}, [activeJob?.id]); // eslint-disable-line react-hooks/exhaustive-deps

// Load saved drafts from NinaContext
useEffect(() => {
  if (nina.drafts.cv || nina.drafts.coverLetter || nina.drafts.interviewPrep || nina.drafts.strategy) {
    setAiDocs((prev) => ({
      ...prev,
      cv: nina.drafts.cv || prev?.cv,
      coverLetter: nina.drafts.coverLetter || prev?.coverLetter,
      interviewPrep: nina.drafts.interviewPrep || prev?.interviewPrep,
      strategy: nina.drafts.strategy || prev?.strategy,
    }));
  }
}, []); // eslint-disable-line react-hooks/exhaustive-deps

// Generate document via persisted application endpoint (Step 10 wiring).
// Routes through /api/applications/:id/generate-document so every generated
// asset becomes a versioned GeneratedDocument tied to a real Application.
// Falls back to the legacy direct-generation path if the new endpoint
// is unreachable, so the UI never breaks in dev without a server.
async function handleGenerate(type: "cv" | "coverLetter" | "interviewPrep" | "strategy") {
  setIsLoading(true);
  try {
    // Map the UI draft key to the domain DocumentType
    const domainType: "cv" | "cover_letter" | "interview_prep" | "strategy" =
      type === "cv" ? "cv" :
      type === "coverLetter" ? "cover_letter" :
      type === "interviewPrep" ? "interview_prep" :
      "strategy";

    const uid = (user?.email as string | undefined) || "demo-user";
    let text: string | null = null;
    try {
      text = await nina.generateServerDocumentForApplication(domainType, uid);
    } catch {
      text = null;
    }

    // Legacy fallback — direct generators — if the persisted path returned nothing
    if (!text) {
      if (type === "cv") text = await nina.generateServerCV();
      else if (type === "coverLetter") text = await nina.generateServerCoverLetter();
      else if (type === "interviewPrep") text = await nina.generateServerInterview();
      else if (type === "strategy") text = await nina.generateServerStrategy();
    }

    if (text) {
      // aiDocs keyed by AiDocKey (cv/coverLetter/interviewPrep/strategy)
      setAiDocs((prev) => ({ ...prev, [type]: text! }));
      // selectedDoc keyed by UiDocKey (cv/cover/prep/strategy) for left tabs
      const uiKey: UiDocKey =
        type === "cv" ? "cv" :
        type === "coverLetter" ? "cover" :
        type === "interviewPrep" ? "prep" :
        "strategy";
      setSelectedDoc(uiKey);
    }
  } catch (err) {
    console.error("Generation failed:", err);
  } finally {
    setIsLoading(false);
  }
}
const jobActionLinks = {
  apply: "https://company.com/apply/marketing-strategy-associate",
  original: "https://company.com/jobs/marketing-strategy-associate",
  linkedin: "https://www.linkedin.com/jobs/",
  website: "https://company.com",
  contactName: activeJob?.company || "Talent Team",
  contactMail: "jobs@company.com",
  location: activeJob?.meta?.split("·")[0]?.trim() || "Berlin, Deutschland",
};


const [selectedDoc, setSelectedDoc] = useState(
  (location.state?.selectedDocId as string | undefined) || "cv"
);
const [coachInput, setCoachInput] = useState("");
const coachTextareaRef = useRef<HTMLTextAreaElement | null>(null);
const [isLoading, setIsLoading] = useState(false);
const [aiDocs, setAiDocs] = useState<AIApplicationData | null>(aiApplication);
const [hubMode, setHubMode] = useState<HubMode>("idle");
const [hoveredButton, setHoveredButton] = useState<string | null>(null);
const [appMessages, setAppMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
const appMessagesEndRef = useRef<HTMLDivElement | null>(null);

// Right-panel inactivity blur — only after 24h of zero interaction.
const INACTIVITY_MS = 24 * 60 * 60 * 1000; // 24 hours
const STORAGE_KEY = "nina_last_interaction";
const [rightPanelBlurred, setRightPanelBlurred] = useState(false);

useEffect(() => {
  function touch() {
    localStorage.setItem(STORAGE_KEY, String(Date.now()));
    if (rightPanelBlurred) setRightPanelBlurred(false);
  }
  // Initialize — mark current time if no stored timestamp yet.
  if (!localStorage.getItem(STORAGE_KEY)) touch();

  // Check on mount whether 24h have passed since last interaction.
  const last = Number(localStorage.getItem(STORAGE_KEY) || Date.now());
  if (Date.now() - last >= INACTIVITY_MS) setRightPanelBlurred(true);

  // Periodic check every 60s for long-idle tabs.
  const interval = setInterval(() => {
    const t = Number(localStorage.getItem(STORAGE_KEY) || Date.now());
    if (Date.now() - t >= INACTIVITY_MS) setRightPanelBlurred(true);
  }, 60_000);

  // Any interaction resets the timer + unblurs instantly.
  const events = ["mousemove", "click", "keydown", "scroll", "touchstart"];
  events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") touch();
  });

  return () => {
    clearInterval(interval);
    events.forEach((e) => window.removeEventListener(e, touch));
  };
}, []); // eslint-disable-line react-hooks/exhaustive-deps

// ============================================================
// SESSION MEMORY — Nina's working memory for this Hub session.
// ------------------------------------------------------------
// Structured context that survives message truncation, chat
// scroll-out, and re-renders. Nina reads this on every turn to
// interpret new messages in context. Display history (appMessages)
// is NOT a reliable memory source — this ref is the source of truth.
// ============================================================
type SessionMemory = {
  activeDocumentId?: UiDocKey;
  lastChangedDocs: UiDocKey[];
  rememberedFacts: Array<{ text: string; target: UiDocKey; createdAt: number }>;
  appliedFactsByDoc: Partial<Record<UiDocKey, string[]>>;
  pendingFacts: string[];
  lastIntent?: IntentKind;
  lastActionType?: NinaActionKind;
  lastQuestionAskedByNina?: string;
  lastQuestionTarget?: UiDocKey;
  workflowStage: "idle" | "discovery" | "editing" | "reviewing" | "finalizing";
  userMessageCount: number;
  ninaMessageCount: number;
  // CV discovery queue — which blocks Nina has already asked about.
  askedCvBlocks: CvBlockId[];
  // Uploaded source document (text extracted from PDF/DOCX/TXT).
  uploadedCvText?: string;
  uploadedCvFilename?: string;
  // Profile photo from uploaded image or extracted from image-based CV.
  uploadedImageBase64?: string;
  uploadedImageMime?: string;
};

const sessionMemoryRef = useRef<SessionMemory>({
  lastChangedDocs: [],
  rememberedFacts: [],
  appliedFactsByDoc: {},
  pendingFacts: [],
  workflowStage: "idle",
  userMessageCount: 0,
  ninaMessageCount: 0,
  askedCvBlocks: [],
});

// Hidden file input ref — triggered by the "Hochladen" button.
const uploadInputRef = useRef<HTMLInputElement | null>(null);

function updateMemory(patch: Partial<SessionMemory>) {
  sessionMemoryRef.current = { ...sessionMemoryRef.current, ...patch };
}

// Record a fact as applied to a specific document, avoiding duplicates.
function recordAppliedFact(target: UiDocKey, fact: string) {
  const mem = sessionMemoryRef.current;
  const existing = mem.appliedFactsByDoc[target] || [];
  if (!existing.includes(fact)) {
    mem.appliedFactsByDoc[target] = [...existing, fact];
  }
  if (!mem.rememberedFacts.some((f) => f.text === fact && f.target === target)) {
    mem.rememberedFacts = [...mem.rememberedFacts, { text: fact, target, createdAt: Date.now() }];
  }
}

// Short-reply resolution: "ja"/"okay"/"lebenslauf" etc. → reinterpret
// against the last pending question. Returns a rewritten effective
// user message that can be re-classified, or null if no rewrite.
function resolveShortReplyFromContext(userText: string): string | null {
  const lower = userText.toLowerCase().trim();
  const mem = sessionMemoryRef.current;
  if (!mem.lastQuestionAskedByNina) return null;

  // "ja" / "genau" / "mach das" / "okay mach das" → confirm last question
  if (/^(ja|genau|passt|mach (das|es)|los|jop|jo|okay( mach)?|okay( los)?|klar)[.! ]*$/.test(lower)) {
    // If the pending question had a target, issue a generic update directive.
    if (mem.lastQuestionTarget) {
      return `Bitte ${UI_LABEL[mem.lastQuestionTarget]} entsprechend anpassen.`;
    }
  }

  // Short answer is a document name → treat as "focus that document and apply pending change"
  const targetFromShort = detectExplicitDoc(lower);
  if (targetFromShort && lower.split(/\s+/).length <= 3) {
    return `Bitte ${UI_LABEL[targetFromShort]} anpassen.`;
  }

  return null;
}


const applicantName = user?.firstName
? `${user.firstName} ${user?.lastName || ""}`.trim()
: "Max Mustermann";

const docs = useMemo<HubDoc[]>(() => {
const roleName = activeJob?.title || "Junior Operations / Product Associate";
const companyName =
activeJob?.company || "ein modernes Wachstumsunternehmen";
const roleContext = activeJob
? `Die Bewerbung ist gezielt auf ${activeJob.title} bei ${activeJob.company} ausgerichtet. Im Fokus stehen Motivation, Rollenfit, Lernfähigkeit, professionelles Auftreten und eine klare, recruiter-freundliche Darstellung.`
: "Die Bewerbung ist aktuell als starke allgemeine Basis vorbereitet und kann im nächsten Schritt exakt auf eine konkrete Stelle, Branche oder Firma zugeschnitten werden.";

return [
{
id: "cv",
eyebrow: "LEBENSLAUF",
title: "Optimierter Lebenslauf",
content:
aiApplication?.cv ||
`${applicantName}
Berlin, Deutschland \u00B7 Kontakt auf Anfrage \u00B7 LinkedIn-Profil verf\u00FCgbar

PROFIL
Engagierte und vielseitig einsetzbare Pers\u00F6nlichkeit mit klarer Ausrichtung auf ${roleName} und einem starken Antrieb, in dynamischen Umfeldern echten Mehrwert zu schaffen. Verbindet analytisches Denken mit kreativer Umsetzungsst\u00E4rke und bringt die F\u00E4higkeit mit, sich schnell in neue Fachgebiete einzuarbeiten, Verantwortung zu \u00FCbernehmen und Ergebnisse mit hohem Qualit\u00E4tsanspruch zu liefern.

BEWERBUNGSFOKUS
${roleContext}

ERFAHRUNG
Projektarbeit und organisatorische Mitverantwortung
Konzeption, Koordination und eigenst\u00E4ndige Umsetzung von Aufgabenpaketen in einem professionellen Umfeld. Verantwortung f\u00FCr die Aufbereitung und Strukturierung von Informationen, die als Entscheidungsgrundlage f\u00FCr interne Stakeholder dienten. Sicherstellung reibungsloser Abl\u00E4ufe durch vorausschauende Planung, klare Kommunikation und zuverl\u00E4ssige Einhaltung von Deadlines.

Eigenst\u00E4ndige Projektverantwortung
\u00DCbernahme und Steuerung eigener Arbeitsbereiche mit dem Ziel, Qualit\u00E4t und Effizienz zu steigern. Entwicklung pragmatischer L\u00F6sungsans\u00E4tze f\u00FCr wiederkehrende Herausforderungen und kontinuierliche Optimierung bestehender Prozesse. Aufbau eines stabilen Arbeitssystems, das Transparenz, Nachvollziehbarkeit und Ergebnisorientierung sicherstellt.

AUSBILDUNG
Relevanter Bildungshintergrund mit Fokus auf die angestrebte Fachrichtung. Praxisnahe Vertiefung durch Projekte, Eigeninitiative und gezielte Weiterbildung in Schl\u00FCsselkompetenzen der Zielbranche.

KOMPETENZEN
Strategische Planung \u00B7 Strukturierte Kommunikation \u00B7 Projektmanagement \u00B7 Datengest\u00FCtzte Analyse \u00B7 Content-Erstellung \u00B7 Stakeholder-Management \u00B7 Prozessoptimierung \u00B7 Pr\u00E4sentationsdesign \u00B7 Agiles Arbeiten \u00B7 Qualit\u00E4tssicherung

BERUFLICHES ZIEL
Eine Rolle, die analytisches Denken, kreative Umsetzung und echte Verantwortung vereint \u2014 idealerweise in einem Team, das Qualit\u00E4t, Eigeninitiative und Wachstum genauso sch\u00E4tzt wie professionelle Zusammenarbeit.`,
},
{
id: "cover",
eyebrow: "ANSCHREIBEN",
title: "Bewerbungsanschreiben",
content:
aiApplication?.coverLetter ||
`Sehr geehrte Damen und Herren,

mit großem Interesse bewerbe ich mich für die Position als ${roleName} bei ${companyName}.

Besonders angesprochen hat mich an der Stelle, dass ${
activeJob?.why ||
"die Rolle Verantwortung, Entwicklung, Struktur und echte Perspektive miteinander verbindet."
} Genau diese Mischung aus Entwicklung, Verantwortung und professioneller Zusammenarbeit entspricht der Art von Umfeld, in dem ich meine Stärken gezielt einbringen und gleichzeitig fachlich wachsen möchte.

Ich bringe eine strukturierte Arbeitsweise, hohe Lernbereitschaft und einen klaren Anspruch an Verlässlichkeit und Qualität mit. Neue Aufgaben und Themen arbeite ich mir schnell ein, weil ich nicht nur motiviert bin, sondern auch bewusst darauf achte, Anforderungen wirklich zu verstehen und sauber umzusetzen. Dabei ist mir wichtig, professionell aufzutreten, klar zu kommunizieren und einen positiven Beitrag zum Team und zu den Ergebnissen zu leisten.

Was mich zusätzlich an dieser Rolle überzeugt, ist die Möglichkeit, Verantwortung zu übernehmen und mich in einem leistungsorientierten Umfeld kontinuierlich weiterzuentwickeln. Ich suche bewusst nicht einfach irgendeine Position, sondern eine Aufgabe, in der ich mit Einsatz, Ernsthaftigkeit und Lernfähigkeit Schritt für Schritt mehr Verantwortung übernehmen kann.

Ich bin überzeugt, dass ich mit meiner Motivation, meiner schnellen Auffassungsgabe und meiner strukturierten Art eine gute Grundlage mitbringe, um mich rasch einzuarbeiten und Ihr Team zuverlässig zu unterstützen. Sehr gerne möchte ich Sie in einem persönlichen Gespräch davon überzeugen, dass ich nicht nur interessiert bin, sondern diese Chance mit echtem Anspruch und hoher Einsatzbereitschaft angehen möchte.

Ich freue mich auf Ihre Rückmeldung.

Mit freundlichen Grüßen

${applicantName}`,
},
{
id: "profile",
eyebrow: "PROFILSUMMARY",
title: "Kurze Profilzusammenfassung",
content:
aiApplication?.profileSummary ||
`${applicantName} ist eine motivierte und strukturierte Persönlichkeit mit klarer Entwicklungsbereitschaft und starker Passung zu ${roleName}. Besonders überzeugend sind die schnelle Auffassungsgabe, die professionelle Arbeitsweise, die Verlässlichkeit in der Umsetzung sowie die Fähigkeit, sich zügig in neue Themen und Prozesse einzuarbeiten.

WARUM DIESES PROFIL FUNKTIONIERT
- wirkt klar, professionell und recruiter-freundlich
- zeigt Motivation ohne übertrieben oder künstlich zu klingen
- vermittelt Lernfähigkeit, Struktur und Verlässlichkeit
- ist flexibel für CV, LinkedIn, Formulare und Interviews nutzbar
- lässt sich sehr schnell auf eine konkrete Rolle zuschneiden

KERNBOTSCHAFT
Die Bewerberperson bringt nicht nur Motivation mit, sondern auch die richtige Haltung: ernsthaft, lernstark, anpassungsfähig, zuverlässig und bereit, Verantwortung zu übernehmen.

EINSATZBEREICHE
- Kurzprofil im Lebenslauf
- Profiltext auf LinkedIn
- Bewerbungsformulare
- persönliche Vorstellung im Interview
- Zusammenfassung für Recruiter oder Hiring Manager`,
},
{
id: "strategy",
eyebrow: "BEWERBUNGSSTRATEGIE",
title: "Nina Strategie",
content:
aiApplication?.strategy ||
`NINA BEWERBUNGSSTRATEGIE

ZIEL
Die Bewerbung soll nicht nur gut formuliert sein, sondern so aufgebaut werden, dass sie klar, glaubwürdig, professionell und recruiter-kompatibel wirkt. Entscheidend ist ein sauberer Fit zwischen Profil, Motivation und Zielrolle.

1. LEBENSLAUF AUF ROLLENFIT SCHÄRFEN
- Zielrolle deutlich machen
- relevante Stärken nach oben ziehen
- Recruiter-Sprache statt allgemeiner Aussagen nutzen
- Keywords aus der Anzeige übernehmen
- Klarheit und Lesbarkeit priorisieren

2. ANSCHREIBEN AUF WIRKUNG BAUEN
- Motivation glaubwürdig zeigen
- Fit zur Rolle sauber erklären
- Lernfähigkeit und Haltung in Stärke übersetzen
- professionell, aber nicht steif formulieren
- keine generischen Standardfloskeln

3. PROFIL POSITIONIEREN
- aus einer „motivierten Person“ ein klares Bewerberprofil machen
- Stärken nicht nur aufzählen, sondern als Mehrwert beschreiben
- Struktur, Lernkurve, Zuverlässigkeit und Verantwortungsbereitschaft sichtbar machen

4. INTERVIEWLOGIK VORWEGNEHMEN
- typische Fragen schon in der Bewerbung vorbereiten
- Aussagen so formulieren, dass sie später auch mündlich stark funktionieren
- ein konsistentes Bild über alle Unterlagen hinweg erzeugen

5. FEINSCHLIFF
- ATS-Keywords prüfen
- Wiederholungen entfernen
- Tonalität an Branche und Firma anpassen
- Wirkung, Klarheit und Professionalität maximieren

EMPFEHLUNG
${
activeJob
? `Für ${activeJob.title} bei ${activeJob.company} sollte die Bewerbung besonders stark auf Motivation, professionelles Auftreten, Lernfähigkeit und direkten Rollenfit aufgebaut werden.`
: "Sobald ein konkreter Job gewählt ist, kann Nina die komplette Bewerbung noch präziser auf Stellenanforderungen, Unternehmenssprache und Gesprächswirkung zuschneiden."
}`,
},
];
}, [activeJob, applicantName, aiApplication]);


const fallbackDoc =
  docs.find((doc) => doc.id === selectedDoc) || docs[0];

// Read aiDocs through the UI → AiDoc key bridge so selectedDoc values
// like "cover" and "prep" correctly map to aiDocs.coverLetter and
// aiDocs.interviewPrep respectively.
const _aiDocKey = (ALL_UI_KEYS as string[]).includes(selectedDoc)
  ? UI_TO_AIDOC[selectedDoc as UiDocKey]
  : (selectedDoc as AiDocKey);
const visibleDoc =
  aiDocs && (aiDocs as any)[_aiDocKey]
    ? {
        id: selectedDoc,
        eyebrow: fallbackDoc.eyebrow,
        title: fallbackDoc.title,
        content: (aiDocs as any)[_aiDocKey],
      }
    : fallbackDoc;

// Dynamic left sections created by Nina
const [dynamicSections, setDynamicSections] = useState<{ id: string; title: string; eyebrow: string; content: string }[]>([]);

// Uploaded attachments — Zeugnisse, certificates, references, portfolio pieces.
// These are NOT generated by Nina — they are uploaded by the user and attached
// to the application email package.
type UploadedAttachment = {
  id: string;
  filename: string;
  label: string;
  mimeType: string;
  base64: string;
  uploadedAt: number;
};
const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
const attachInputRef = useRef<HTMLInputElement | null>(null);
// Profile image state — separate from sessionMemoryRef so React re-renders when it changes.
const [profileImage, setProfileImage] = useState<{ base64: string; mime: string } | null>(null);

// Classify user request
// ------------------------------------------------------------
// Strict intent classifier — prevents silent rewrites.
// Returns one of:
//   "question"         → answer only, never modify documents
//   "smalltalk"        → casual, warm reply, never modify
//   "change_request"   → user explicitly wants the text changed
//   "generate_cv" | "generate_cover" | "generate_interview" | "generate_strategy"
//   "create_section"   → new separate artifact (follow-up email, questions, etc.)
//   "explain_risks" | "explain_fit" → analytical answer, no rewrite
//   "unclear"          → ambiguous, Nina should ask for clarification
// ------------------------------------------------------------
function classifyRequest(text: string): string {
  const raw = text.trim();
  const lower = raw.toLowerCase();
  const endsWithQuestion = /\?\s*$/.test(raw);
  const startsWithQuestionWord = /^(was|wie|warum|wieso|wann|wo|wer|welche[rns]?|ist das|sind die|kann ich|sollte ich|macht das|passt das|h\u00E4ltst du|meinst du|findest du|glaubst du|siehst du)\b/.test(lower);

  // 1. SMALLTALK & GENERAL CONVERSATION — short acknowledgements,
  //    doubts, uncertainty, opinion-seeking, off-topic life questions.
  //    These should flow through as a natural chat reply, never a rewrite.
  const smalltalkPatterns = [
    /^(danke( dir)?|thanks|thx|ok(ay)?|alles klar|verstehe|verstanden|cool|super|sch\u00F6n|gut|perfekt|passt|stimmt|achso|hmm+|naja|ja( klar)?|nein|nope|noch unsicher|bin mir.*unsicher|weiss nicht|wei\u00DF nicht|ich \u00FCberlege)[.! ]*$/,
    /^hey( nina)?[.! ]*$/,
    /^hallo( nina)?[.! ]*$/,
    /^(mal sehen|vielleicht)[.! ]*$/,
    /^(klingt gut|h\u00F6rt sich gut an|okay klingt gut)[.! ]*$/,
  ];
  if (smalltalkPatterns.some((p) => p.test(lower))) return "smalltalk";

  // Broader conversational / supportive signals — uncertainty, self-doubt,
  // opinion-seeking, motivation, stress. Treat as general conversation.
  const conversationalSignals = [
    /bin( mir)?\s*(noch\s*)?unsicher/,
    /\b(unsicher|zweifel|nervos|nerv\u00F6s|stress|m\u00FCde|\u00FCberfordert|\u00FCberw\u00E4ltigt|motivation|lustlos|angst|zweifle)\b/,
    /was w\u00FCrdest du (an meiner stelle|machen|tun|empfehlen)/,
    /wie findest du (das|es|die bewerbung)( allgemein)?/,
    /was (meinst|denkst|h\u00E4ltst) du( dazu| davon| allgemein)?/,
    /wie siehst du das/,
    /hast du (einen )?(tipp|tipps|rat|empfehlung)/,
  ];
  if (conversationalSignals.some((p) => p.test(lower))) return "smalltalk";

  // 2. EXPLICIT GENERATION — only with clear creation verb at the start or imperative
  const generationVerb = /\b(erstelle|generiere|create|baue|entwickle|entwirf|schreib(e)? (mir )?einen?|brauche einen?|ich brauche|generate)\b/;
  if (generationVerb.test(lower)) {
    if (/lebenslauf|\bcv\b|resume/.test(lower)) return "generate_cv";
    if (/anschreiben|cover letter|cover/.test(lower)) return "generate_cover";
    if (/interview[- ]?(vorbereitung|prep|fragen)?/.test(lower)) return "generate_interview";
    if (/strategie|strategy|vorgehen|plan/.test(lower)) return "generate_strategy";
    if (/follow[- ]?up|nachfass|email|mail/.test(lower)) return "create_section";
    if (/fragen an.*(recruiter|unternehmen|hr)|questions/.test(lower)) return "create_section";
    if (/gehalt|salary|verhandlung/.test(lower)) return "create_section";
  }

  // 3. EXPLICIT CHANGE REQUEST — imperative rewrite verbs or clear directives
  // Must be a real instruction, not a question containing the word.
  // Clear imperative rewrite verbs at the start — Nina rewrites.
  // Includes "besser machen" which is a direct improvement command.
  const changeImperative = /^(mach(e|s)?\s+(das|es|ihn|den text)?\s*(besser|formeller|pers\u00F6nlicher|k\u00FCrzer|l\u00E4nger|selbstbewusster|emotionaler|direkter|lockerer)|mach(e|s)?|formulier(e)?|schreib(e)?|k\u00FCrz(e|er)?|verk\u00FCrze|verl\u00E4nger(e)?|ver\u00E4nder|\u00E4nder(e)?|pass(e)? (es |das |den text )?an|nimm (raus|weg|mit rein)|f\u00FCge.*(hinzu|ein)|ersetze|streich|\u00FCberarbeite|verbessere|optimiere)\b/;
  // Polite change requests — allowed to contain a question mark,
  // because "Kannst du es formeller machen?" is still a rewrite intent.
  const politeChange = /(kannst du|k\u00F6nntest du|w\u00FCrdest du|magst du|bitte).*?(\u00E4nder|anpassen|formell|pers\u00F6nlich|k\u00FCrz|l\u00E4nger|verbessere|optimier|\u00FCberarbeite|umschreib|selbstbewusst|motivier|emotional|besser machen)/;
  const toneDirective = /(mach(e|s)?|g[eo]stalte|formulier(e)?|schreib(e)?)\s+(es |das |den text )?(besser|formeller|pers\u00F6nlicher|k\u00FCrzer|l\u00E4nger|selbstbewusster|emotionaler|direkter|freundlicher|professioneller|lockerer)/;
  const hasImperativeChange = changeImperative.test(lower) || toneDirective.test(lower);
  const hasPoliteChange = politeChange.test(lower);

  // Clear rewrite intent (imperative without ?, or polite-with-change-verb even with ?)
  if (hasImperativeChange && !endsWithQuestion) return "change_request";
  if (hasPoliteChange) return "change_request";

  // 4. QUESTIONS — question mark or question words => answer only
  if (endsWithQuestion || startsWithQuestionWord) {
    // If the question only contains vague improvement words ("besser", "verbessern")
    // without a clear directive, it's ambiguous → ask for clarification.
    if (/(besser|verbessern|anders|\u00E4ndern).*\?$/.test(lower) && !hasPoliteChange) return "unclear";
    if (/risik|schw\u00E4ch|l\u00FCck|gap|problem|gefahr/.test(lower)) return "explain_risks";
    if (/passt|fit|warum.*(gut|sinnvoll)|geeignet/.test(lower)) return "explain_fit";
    return "question";
  }

  // 5. Known analytical topics without a question mark — still answer-only
  if (/\b(risik|schw\u00E4ch|l\u00FCck|gap)\b/.test(lower)) return "explain_risks";
  if (/\b(passt|fit)\b/.test(lower) && !hasChangeIntent) return "explain_fit";

  // 6. Short ambiguous input — ask for clarification
  if (raw.split(/\s+/).length <= 3) return "unclear";

  // Default: treat as a question/answer, never as a rewrite
  return "question";
}

function scrollMessagesToBottom(smooth: boolean = true) {
  // Scroll ONLY the internal chat container — never the page.
  // We walk up from the sentinel to its scrollable parent and scrollTop
  // that element directly, avoiding scrollIntoView's ancestor chaining.
  requestAnimationFrame(() => {
    const sentinel = appMessagesEndRef.current;
    if (!sentinel) return;
    let parent: HTMLElement | null = sentinel.parentElement;
    while (parent) {
      const style = getComputedStyle(parent);
      if (/(auto|scroll)/.test(style.overflowY)) break;
      parent = parent.parentElement;
    }
    if (parent) {
      parent.scrollTo({ top: parent.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    } else {
      // Fallback: only if no scroll container found
      sentinel.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "nearest" });
    }
  });
}

// Helper: push a Nina bubble + scroll the right panel.
// CRITICAL GUARANTEE: this is the SINGLE write path for Nina chat
// bubbles in the Application Hub. It hard-clamps the text so that
// no long, document-like content can ever leak into the right
// panel under any circumstance — even if a future code path
// accidentally pipes the wrong value here. The chat panel is
// strictly a control + confirmation layer.
function pushNinaBubble(text: string) {
  if (!text || !text.trim()) return;
  let safe = text.trim();

  // Structural detection: if the text looks like a document body
  // (multiple paragraphs, all-caps section headers, bullet lists,
  // or >350 chars total) we refuse to render it as a chat bubble
  // and replace it with a clarifier.
  const looksLikeDocument =
    safe.length > 350 ||
    /\n\n[A-Z\u00C4\u00D6\u00DC][A-Z\u00C4\u00D6\u00DC\s\-]{4,}/.test(safe) ||
    (safe.match(/\n/g) || []).length > 6;

  if (looksLikeDocument) {
    safe =
      "Auf welches Dokument soll ich das anwenden \u2014 Lebenslauf, Anschreiben, Interview-Vorbereitung oder Strategie?";
  }

  setAppMessages((prev) => [...prev, { role: "assistant", text: safe }]);
  scrollMessagesToBottom(true);
}

// Helper: update the middle panel content for a specific document,
// switch the left tab to it, and reset the doc body scroll to top.
// Also records the change in session memory so Nina knows what was
// last touched and can build on it in the next turn.
function applyDocumentContent(uiKey: UiDocKey, content: string) {
  if (!content) return;
  const aiKey = UI_TO_AIDOC[uiKey];
  setAiDocs((prev) => ({ ...(prev as any), [aiKey]: content }));
  setSelectedDoc(uiKey);
  requestAnimationFrame(() => {
    const docBody = document.querySelector('[data-doc-body="true"]') as HTMLElement | null;
    if (docBody) docBody.scrollTop = 0;
  });
  // --- memory update
  const mem = sessionMemoryRef.current;
  const lastChanged = [uiKey, ...mem.lastChangedDocs.filter((k) => k !== uiKey)].slice(0, 4);
  updateMemory({
    activeDocumentId: uiKey,
    lastChangedDocs: lastChanged,
    workflowStage: "reviewing",
  });
}

// Helper: build the "review + next step" confirmation for ONE doc change.
function buildOneDocConfirmation(uiKey: UiDocKey, wasCreated: boolean): string {
  const label = UI_LABEL[uiKey];
  const partA = wasCreated
    ? `Ich habe dir ${label} erstellt.`
    : `Ich habe ${label} angepasst.`;
  const partB = " Schau es dir kurz an und sag mir, ob noch etwas fehlt.";
  const naturalOrder: UiDocKey[] = ["cv", "cover", "prep", "strategy"];
  const next = naturalOrder.find((k) => k !== uiKey);
  const partC = next ? ` Als N\u00E4chstes w\u00FCrde ich ${UI_LABEL[next]} noch sch\u00E4rfer auf diese Rolle zuschneiden.` : "";
  return `${partA}${partB}${partC}`;
}

// =============================================================
// buildNinaAction — ACTION ENGINE
// -------------------------------------------------------------
// Input:  user message + current state
// Output: a fully-formed NinaActionResult with message + payload
//
// This function is the single place where Nina's behavior is
// decided. It returns a structured action object. The UI does
// not interpret Nina's text — it dispatches the action.
// =============================================================
async function buildNinaAction(userText: string): Promise<NinaActionResult> {
  const intent = classifyIntent(userText, selectedDoc);

  // ---- UPDATE DOCUMENT ----
  if (intent.kind === "update_document" && intent.target) {
    const uiKey = intent.target;
    const aiKey = UI_TO_AIDOC[uiKey];
    // Prefer uploaded CV as the working base when available.
    const mem0 = sessionMemoryRef.current;
    const uploadedBase =
      uiKey === "cv" && mem0.uploadedCvText ? mem0.uploadedCvText : "";
    const currentContent =
      uploadedBase ||
      ((aiDocs as any)?.[aiKey] as string | undefined) ||
      docs.find((d) => d.id === uiKey)?.content ||
      "";

    // No existing content → generate instead of rewrite
    if (!currentContent) {
      const profile = { ...nina.profile, name: applicantName };
      const apiType = uiKeyToApiType(uiKey);
      const newText = await generateDocument(apiType, profile, activeJob || undefined);
      const cleaned = typeof newText === "string" ? newText : "";
      if (!cleaned) {
        return {
          action: "chat_only",
          message: "Ich konnte den Text gerade nicht erstellen. Versuch es gleich noch mal.",
        };
      }
      return {
        action: "create_document",
        target: uiKey,
        payload: { content: cleaned },
        message: buildOneDocConfirmation(uiKey, true),
      };
    }

    // --- Systematic completeness check for CV updates ---------
    // Before heavily rewriting the CV, if there is critical info
    // still missing AND Nina hasn't asked about it yet this session,
    // ask the next focused question instead of a weak rewrite.
    if (uiKey === "cv") {
      const report = analyzeCvCompleteness(currentContent);
      const mem = sessionMemoryRef.current;
      const unaskedMissing = report.missing.filter(
        (id) => !mem.askedCvBlocks.includes(id)
      );
      // Only gate when at least 3 critical blocks are still missing
      // AND the user's current turn is a vague directive (not a
      // concrete fact they just provided).
      const vagueDirective = /^(mach|verbessere|optimiere|pass an|sch\u00E4rf|tailor|stronger|besser)/i.test(userText);
      if (unaskedMissing.length >= 3 && vagueDirective) {
        const nextBlock = CV_BLOCKS.find((b) => b.id === unaskedMissing[0]);
        if (nextBlock) {
          updateMemory({
            askedCvBlocks: [...mem.askedCvBlocks, nextBlock.id],
            lastQuestionAskedByNina: nextBlock.question,
            lastQuestionTarget: "cv",
          });
          return {
            action: "clarify",
            message: `Bevor ich den Lebenslauf st\u00E4rker ausrichte, fehlt mir noch ein Punkt: ${nextBlock.question}`,
          };
        }
      }
    }

    // Existing content → rewrite with the user's instruction
    const contextString = buildProfileContextString();
    const rewritten = await rewriteEmail(currentContent, userText, contextString);
    const cleaned = typeof rewritten === "string" ? rewritten : "";
    if (!cleaned || cleaned.length < 20) {
      return {
        action: "chat_only",
        message:
          "Ich konnte die Anpassung gerade nicht durchf\u00FChren. Sag mir kurz anders, was du \u00E4ndern willst.",
      };
    }
    return {
      action: "update_document",
      target: uiKey,
      payload: { content: cleaned },
      message: buildOneDocConfirmation(uiKey, false),
    };
  }

  // ---- CREATE DOCUMENT ----
  if (intent.kind === "create_document" && intent.target) {
    const uiKey = intent.target;
    const profile = { ...nina.profile, name: applicantName };
    const apiType = uiKeyToApiType(uiKey);
    const newText = await generateDocument(apiType, profile, activeJob || undefined);
    const cleaned = typeof newText === "string" ? newText : "";
    if (!cleaned || cleaned.length < 20) {
      return {
        action: "chat_only",
        message: "Ich konnte das Dokument gerade nicht erstellen. Versuch es gleich noch mal.",
      };
    }
    return {
      action: "create_document",
      target: uiKey,
      payload: { content: cleaned },
      message: buildOneDocConfirmation(uiKey, true),
    };
  }

  // ---- PREPARE EMAIL ----
  if (intent.kind === "prepare_email") {
    // Open the compose overlay — it already handles email preview,
    // document attachments, and explicit send confirmation.
    nina.openCompose();
    return {
      action: "prepare_email",
      message: "Ich habe die Bewerbungs-Email vorbereitet. Du kannst Empf\u00E4nger, Text und Anh\u00E4nge jetzt \u00FCberpr\u00FCfen und anpassen.",
    };
  }

  // ---- CLARIFY ----
  if (intent.kind === "clarify_target") {
    return {
      action: "clarify",
      message:
        "Auf welches Dokument soll ich das anwenden \u2014 Lebenslauf, Anschreiben, Interview-Vorbereitung oder Strategie?",
    };
  }

  // ---- CHAT ONLY ----
  // Fast path: canned warm smalltalk without hitting the LLM.
  const localSmalltalk = getLocalSmalltalkReply(userText);
  if (localSmalltalk) {
    return { action: "chat_only", message: localSmalltalk };
  }

  // Build history from session memory + visible chat. The memory
  // summary is prepended as a system-style context so the server
  // sees the full working state even if older chat bubbles have
  // scrolled out of the visible panel.
  const mem = sessionMemoryRef.current;
  const memorySummary: string[] = [];
  if (mem.activeDocumentId) memorySummary.push(`Aktives Dokument: ${UI_LABEL[mem.activeDocumentId]}`);
  if (mem.lastChangedDocs.length) memorySummary.push(`Zuletzt bearbeitet: ${mem.lastChangedDocs.map((k) => UI_LABEL[k]).join(", ")}`);
  if (mem.rememberedFacts.length) memorySummary.push(`Bekannte Fakten: ${mem.rememberedFacts.slice(-6).map((f) => f.text).join(" | ")}`);
  if (mem.lastQuestionAskedByNina) memorySummary.push(`Letzte Nina-R\u00FCckfrage: ${mem.lastQuestionAskedByNina}`);

  const history = [
    ...(memorySummary.length
      ? [{ role: "system" as const, content: `SESSION-KONTEXT:\n${memorySummary.join("\n")}` }]
      : []),
    ...appMessages.slice(-10).map((m) => ({
      role: m.role === "user" ? ("user" as const) : ("assistant" as const),
      content: m.text,
    })),
  ];
  const result = await ninaRespond({
    surface: "application",
    mode: "text",
    userId: (user?.email as string | undefined) || "demo-user",
    activeJobId: activeJob?.id,
    applicationId: nina.currentApplicationId || undefined,
    // Intentionally no currentDocument — already decided chat-only.
    message: userText,
    history,
    profile: nina.profile,
  });
  if (!result || !result.success) {
    return { action: "chat_only", message: "Ich konnte dich gerade nicht erreichen. Versuch es noch mal." };
  }
  const actions: any[] = Array.isArray(result.actions) ? result.actions : [];
  const replyAction = actions.find((a: any) => a.type === "reply");
  const clarificationAction = actions.find((a: any) => a.type === "clarification_requested");
  const chatText =
    (clarificationAction?.question as string | undefined) ||
    (replyAction?.text as string | undefined) ||
    result.reply ||
    "Ich bin bei dir.";
  return { action: "chat_only", message: chatText };
}

// Canned smalltalk responses — warm, natural, not robotic.
// Used by buildNinaAction to bypass the LLM for common greetings
// so replies are guaranteed to feel human and avoid forced
// document-nudge behavior from the server orientation prompt.
function getLocalSmalltalkReply(message: string): string | null {
  const lower = message.toLowerCase().trim();

  const pick = (pool: string[]) => pool[Math.floor(Math.random() * pool.length)];

  if (/^(hey|hi|hallo|moin|servus|n'?abend|guten (tag|morgen|abend))( nina)?[.! ]*$/.test(lower)) {
    return pick([
      "Hallo \u2014 ich freue mich, dass wir das hier zusammen machen.",
      "Hey, sch\u00F6n dass du wieder da bist.",
      "Hallo, ich freue mich, dass du mir hier vertraust.",
    ]);
  }

  if (/^wie geht('?s| es dir)[\?.! ]*$/.test(lower)) {
    return pick([
      "Alles gut bei mir \u2014 und bei dir?",
      "Mir geht's gut, danke der Nachfrage. Wie f\u00FChlst du dich heute?",
    ]);
  }

  if (/^(danke( dir| sch\u00F6n)?|thanks|thx)[.! ]*$/.test(lower)) {
    return pick([
      "Gerne \u2014 ich bin froh, dass wir das gemeinsam Schritt f\u00FCr Schritt aufbauen.",
      "Sehr gern. Wir kriegen das zusammen sauber hin.",
      "Jederzeit. Sag mir einfach, wenn du weitermachen willst.",
    ]);
  }

  if (/^(ok(ay)?|alles klar|alles gut|verstehe|verstanden|passt|stimmt|cool|perfekt)[.! ]*$/.test(lower)) {
    return pick([
      "Alles klar.",
      "Gut, dann mache ich weiter, wenn du so weit bist.",
      "Passt. Sag mir, wenn du den n\u00E4chsten Schritt willst.",
    ]);
  }

  if (/bin( mir)?\s*(noch\s*)?unsicher/.test(lower) || /\b(unsicher|zweifel|nerv\u00F6s|stress|lustlos|angst)\b/.test(lower)) {
    return pick([
      "Das ist v\u00F6llig okay. Nimm dir die Zeit, die du brauchst \u2014 ich bin hier, wann immer du weitermachen willst.",
      "Verstehe. Wenn du magst, gehen wir das in Ruhe zusammen durch. Kein Druck.",
    ]);
  }

  return null;
}

// Small helpers used by buildNinaAction
function uiKeyToApiType(uiKey: UiDocKey): "cv" | "cover-letter" | "interview" | "strategy" {
  return uiKey === "cv"
    ? "cv"
    : uiKey === "cover"
    ? "cover-letter"
    : uiKey === "prep"
    ? "interview"
    : "strategy";
}

function buildProfileContextString(): string {
  const mem = sessionMemoryRef.current;
  const recentFacts = mem.rememberedFacts.slice(-6).map((f) => f.text);
  const appliedSummary = Object.entries(mem.appliedFactsByDoc)
    .map(([k, facts]) => `${UI_LABEL[k as UiDocKey] || k}: ${(facts as string[]).join(" | ")}`)
    .join(" // ");

  return `Rolle: ${activeJob?.title || "nicht angegeben"}${
    activeJob?.company ? ` bei ${activeJob.company}` : ""
  }. Profil: ${[
    nina.profile.goal?.length ? `Richtung ${nina.profile.goal.join(", ")}` : "",
    nina.profile.likes?.length ? `St\u00E4rken ${nina.profile.likes.join(", ")}` : "",
    nina.profile.background?.length ? `Hintergrund ${nina.profile.background.join(", ")}` : "",
    recentFacts.length ? `Bereits genannte Fakten: ${recentFacts.join(" | ")}` : "",
    appliedSummary ? `Bereits integriert: ${appliedSummary}` : "",
    mem.activeDocumentId ? `Zuletzt bearbeitet: ${UI_LABEL[mem.activeDocumentId]}` : "",
  ]
    .filter(Boolean)
    .join("; ")}`;
}

// =============================================================
// dispatchNinaAction — ACTION DISPATCHER
// -------------------------------------------------------------
// Takes a structured action and applies it to the correct UI
// channel. Document actions → middle panel. Chat actions →
// right panel. The two channels never cross.
// =============================================================
function dispatchNinaAction(result: NinaActionResult) {
  switch (result.action) {
    case "update_document":
    case "create_document": {
      applyDocumentContent(result.target, result.payload.content);
      pushNinaBubble(result.message);
      return;
    }
    case "update_multiple_documents": {
      for (const target of result.targets) {
        const content = result.payload[target];
        if (content) applyDocumentContent(target, content);
      }
      if (result.targets.length > 0) {
        applyDocumentContent(result.targets[0], result.payload[result.targets[0]] || "");
      }
      pushNinaBubble(result.message);
      return;
    }
    case "focus_document": {
      setSelectedDoc(result.target);
      requestAnimationFrame(() => {
        const docBody = document.querySelector('[data-doc-body="true"]') as HTMLElement | null;
        if (docBody) docBody.scrollTop = 0;
      });
      pushNinaBubble(result.message);
      return;
    }
    case "prepare_email": {
      pushNinaBubble(result.message);
      return;
    }
    case "clarify":
    case "chat_only": {
      pushNinaBubble(result.message);
      return;
    }
  }
}

async function handleSendToNina(directText?: unknown) {
  // Accept either a direct string (suggested prompt) or nothing (button/key click).
  // Guard against a stray event object being passed via onClick.
  const safeDirect = typeof directText === "string" ? directText : "";
  const rawText = (safeDirect || coachInput).trim();
  if (!rawText || isLoading) return;
  setCoachInput("");
  // Reset the textarea's auto-grown height back to its default.
  if (coachTextareaRef.current) {
    coachTextareaRef.current.style.height = "";
  }
  setAppMessages((prev) => [...prev, { role: "user", text: rawText }]);
  setIsLoading(true);
  scrollMessagesToBottom(true);

  // --- MEMORY: increment user turn counter
  updateMemory({ userMessageCount: sessionMemoryRef.current.userMessageCount + 1 });

  // --- CONTEXT RESOLUTION: interpret short replies against memory.
  // If Nina last asked a question and the user's reply is short/ambiguous
  // (e.g. "ja", "lebenslauf", "mach das"), rewrite the effective user
  // message to carry the question's context forward.
  const contextualized = resolveShortReplyFromContext(rawText);
  const userText = contextualized || rawText;

  try {
    // ACTION-BASED FLOW: build a structured action, then dispatch it.
    // Nina is NOT a chat response system — she is an action engine.
    const actionResult = await buildNinaAction(userText);

    // --- MEMORY: record the outcome so future turns can build on it.
    const mem = sessionMemoryRef.current;
    if (actionResult.action === "update_document" || actionResult.action === "create_document") {
      // The original raw fact from the user is what we remember as the
      // integrated piece, not the full rewritten text.
      recordAppliedFact(actionResult.target, rawText);
      updateMemory({
        lastActionType: actionResult.action,
        activeDocumentId: actionResult.target,
        workflowStage: "editing",
        // Any pending question is now resolved by this action.
        lastQuestionAskedByNina: undefined,
        lastQuestionTarget: undefined,
        ninaMessageCount: mem.ninaMessageCount + 1,
      });
    } else if (actionResult.action === "clarify") {
      // Nina just asked a question → remember it for the next turn.
      updateMemory({
        lastActionType: "clarify",
        lastQuestionAskedByNina: actionResult.message,
        lastQuestionTarget: mem.activeDocumentId,
        ninaMessageCount: mem.ninaMessageCount + 1,
      });
    } else {
      updateMemory({
        lastActionType: actionResult.action,
        ninaMessageCount: mem.ninaMessageCount + 1,
      });
    }

    dispatchNinaAction(actionResult);
  } catch (e) {
    console.error("Application Nina error", e);
    pushNinaBubble("Es gab ein Problem. Versuche es nochmal.");
  } finally {
    setIsLoading(false);
    setTimeout(() => scrollMessagesToBottom(true), 120);
  }
}

const idleWriteHovered = hoveredButton === "idle-write";
const idleVoiceHovered = hoveredButton === "idle-voice";
const writeVoiceHovered = hoveredButton === "write-voice";
const voiceBackHovered = hoveredButton === "voice-back";


// ------------------------------------------------------------
// Upload handler — sends the file to the server for proper
// parsing (pdf-parse for PDFs, OpenAI Vision for images,
// UTF-8 decode for text files). Then auto-improves the
// extracted text via Nina before showing it in the middle panel.
// ------------------------------------------------------------

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip the data URL prefix: "data:...;base64,"
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function handleUploadCv(e: React.ChangeEvent<HTMLInputElement>) {
  const file = e.target.files?.[0];
  if (!file) return;

  setIsLoading(true);
  pushNinaBubble("Ich lese dein Dokument ein\u2026");
  scrollMessagesToBottom(true);

  try {
    // --- DEBUG: log upload pipeline steps ---
    console.log("[UPLOAD] Step 1: file received", {
      name: file.name,
      type: file.type,
      size: file.size,
      sizeKB: Math.round(file.size / 1024),
    });

    // 1. Convert file to base64 and send to server for parsing.
    const base64 = await fileToBase64(file);
    console.log("[UPLOAD] Step 2: base64 encoded", {
      base64Length: base64.length,
      base64Preview: base64.slice(0, 40) + "...",
    });

    const parsed = await parseDocument(base64, file.type, file.name);
    console.log("[UPLOAD] Step 3: server response", {
      success: parsed.success,
      textLength: parsed.text?.length || 0,
      method: parsed.method,
      error: parsed.error,
      textPreview: (parsed.text || "").slice(0, 100),
    });

    if (!parsed.success || !parsed.text || parsed.text.length < 30) {
      console.warn("[UPLOAD] FAILED: extraction returned insufficient text");
      // Only show the error once per upload attempt.
      const lastMsg = appMessages[appMessages.length - 1];
      const alreadyShown = lastMsg?.role === "assistant" && lastMsg?.text.includes("nicht sauber lesen");
      if (!alreadyShown) {
        const detail = parsed.error ? ` (${parsed.method || "?"}: ${parsed.error})` : "";
        pushNinaBubble(
          `Ich konnte den Text leider nicht sauber lesen${detail}. Versuch es bitte mit einer anderen Datei \u2014 am besten als PDF mit echtem Text, als Bild (.jpg/.png) oder als .txt.`
        );
      }
      return;
    }

    console.log("[UPLOAD] Step 4: extraction successful, proceeding to improve...");

    const extracted = parsed.text;

    // 2. Store the raw extracted text + optional image in session memory + state.
    updateMemory({
      uploadedCvText: extracted,
      uploadedCvFilename: file.name,
      uploadedImageBase64: parsed.imageBase64 || undefined,
      uploadedImageMime: parsed.imageMime || undefined,
      activeDocumentId: "cv",
    });
    // Also set React state so the profile image re-renders immediately.
    if (parsed.imageBase64) {
      setProfileImage({ base64: parsed.imageBase64, mime: parsed.imageMime || "image/png" });
    }

    // 3. Auto-improve: Nina reconstructs the extracted text into a clean,
    //    structured CV using the profile/job context.
    const contextString = buildProfileContextString();
    const improveInstruction =
      "Rekonstruiere diesen Lebenslauf als professionellen, tabellarischen deutschen Lebenslauf nach aktuellem Bewerbungsstandard. " +
      "Behalte ALLE vorhandenen Informationen vollst\u00E4ndig bei. " +
      "PFLICHTSTRUKTUR (exakte Reihenfolge): " +
      "1. Erste Zeile: Name. 2. Kontaktzeile (Ort \u00B7 Kontakt \u00B7 LinkedIn). " +
      "3. PROFIL: 2\u20134 starke S\u00E4tze \u2014 wer die Person ist, Spezialisierung, Mehrwert f\u00FCr die Zielrolle. " +
      "4. ERFAHRUNG: Antichronologisch. Jede Station: Rolle, Unternehmen, Zeitraum, dann 2\u20133 S\u00E4tze mit Impact. " +
      "Aktive Verben (Entwicklung, Konzeption, Steuerung, Optimierung). VERBOTEN: 'Ich habe', 'Verantwortlich f\u00FCr', Bullet-Points mit '-'. " +
      "5. AUSBILDUNG: Antichronologisch. Abschluss + Institution + Jahr. " +
      "6. KOMPETENZEN: Als Keyword-Cluster mit \u00B7 getrennt (z.B. Social Media Strategy \u00B7 Performance Marketing \u00B7 Content Creation). " +
      "Recruiter-optimiert, ATS-freundlich, auf die Zielrolle zugeschnitten. " +
      "Gib NUR den fertigen Dokumenttext zur\u00FCck.";

    let improvedText: string | null = null;
    try {
      improvedText = await rewriteEmail(extracted, improveInstruction, contextString);
    } catch {
      improvedText = null;
    }

    // 4. Show the improved CV version in the middle panel.
    const finalText = (improvedText && improvedText.length > 60) ? improvedText : extracted;
    applyDocumentContent("cv", finalText);

    // 5. GLOBAL FACT SYNC — propagate extracted information across all
    //    application modules that already have content. This runs in
    //    the background so the user sees the CV immediately.
    const syncCtx = buildProfileContextString();
    const newFactsSummary = `Neue Informationen aus dem hochgeladenen Dokument:\n${extracted.slice(0, 800)}`;
    const docsToSync: Array<{ uiKey: UiDocKey; aiKey: AiDocKey; instruction: string }> = [];

    const coverContent = (aiDocs as any)?.coverLetter;
    if (coverContent && coverContent.length > 60) {
      docsToSync.push({
        uiKey: "cover", aiKey: "coverLetter",
        instruction: `Aktualisiere dieses Anschreiben mit den neuen Fakten. Behalte Struktur und Ton bei. Integriere nur relevante neue Informationen (Erfahrung, Studium, St\u00E4rken, Projekte). ${newFactsSummary}`,
      });
    }
    const prepContent = (aiDocs as any)?.interviewPrep;
    if (prepContent && prepContent.length > 60) {
      docsToSync.push({
        uiKey: "prep", aiKey: "interviewPrep",
        instruction: `Aktualisiere diese Interview-Vorbereitung mit den neuen Fakten. Passe Antwortvorschl\u00E4ge und Positionierung an. ${newFactsSummary}`,
      });
    }
    const strategyContent = (aiDocs as any)?.strategy;
    if (strategyContent && strategyContent.length > 60) {
      docsToSync.push({
        uiKey: "strategy", aiKey: "strategy",
        instruction: `Aktualisiere diese Bewerbungsstrategie mit den neuen Fakten. Passe Positionierung und Schritte an. ${newFactsSummary}`,
      });
    }

    // Fire sync updates in parallel (non-blocking — CV is already shown)
    const syncedDocs: string[] = [];
    if (docsToSync.length > 0) {
      const syncResults = await Promise.allSettled(
        docsToSync.map(async ({ uiKey, aiKey, instruction }) => {
          try {
            const current = (aiDocs as any)?.[aiKey] || "";
            const updated = await rewriteEmail(current, instruction, syncCtx);
            if (updated && updated.length > 60) {
              setAiDocs((prev) => ({ ...(prev as any), [aiKey]: updated }));
              syncedDocs.push(UI_LABEL[uiKey]);
              return true;
            }
          } catch { /* silent */ }
          return false;
        })
      );
      void syncResults;
    }

    // 6. Analyze completeness and decide the next step.
    const report = analyzeCvCompleteness(finalText);

    const syncNote = syncedDocs.length > 0
      ? ` Zus\u00E4tzlich habe ich ${syncedDocs.join(" und ")} entsprechend aktualisiert.`
      : "";

    if (report.missing.length >= 3 && report.nextQuestion) {
      const missingLabels = report.missing
        .map((id) => CV_BLOCKS.find((b) => b.id === id)?.label)
        .filter(Boolean) as string[];
      updateMemory({
        askedCvBlocks: [...sessionMemoryRef.current.askedCvBlocks, report.missing[0]],
        lastQuestionAskedByNina: report.nextQuestion,
        lastQuestionTarget: "cv",
      });
      pushNinaBubble(
        `Ich habe deinen Lebenslauf \u00FCbernommen und aufbereitet.${syncNote} F\u00FCr diese Rolle fehlen mir noch: ${missingLabels
          .slice(0, 3)
          .join(", ")}.\n${report.nextQuestion}`
      );
    } else if (report.nextQuestion) {
      updateMemory({
        askedCvBlocks: [...sessionMemoryRef.current.askedCvBlocks, report.missing[0]],
        lastQuestionAskedByNina: report.nextQuestion,
        lastQuestionTarget: "cv",
      });
      pushNinaBubble(
        `Ich habe deinen Lebenslauf \u00FCbernommen und aufbereitet.${syncNote} Schau ihn dir kurz an. Ein Punkt w\u00FCrde ihn noch st\u00E4rker machen: ${report.nextQuestion}`
      );
    } else {
      updateMemory({
        lastQuestionAskedByNina: "Soll ich den Lebenslauf direkt auf diese Rolle zuschneiden?",
        lastQuestionTarget: "cv",
      });
      pushNinaBubble(
        `Ich habe deinen Lebenslauf \u00FCbernommen und sauber aufbereitet.${syncNote} Er sieht schon stark aus \u2014 soll ich ihn direkt auf diese Rolle zuschneiden?`
      );
    }
  } catch (err) {
    console.error("Upload error:", err);
    pushNinaBubble(
      "Beim Hochladen ist etwas schiefgelaufen. Versuch es bitte mit einer anderen Datei."
    );
  } finally {
    if (e.target) e.target.value = "";
    setIsLoading(false);
    setTimeout(() => scrollMessagesToBottom(true), 120);
  }
}

// Attachment upload handler — for Zeugnisse, Zertifikate, Nachweise.
// These are stored as-is (not parsed/improved), ready to attach to the email.
async function handleAttachmentUpload(e: React.ChangeEvent<HTMLInputElement>) {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const base64 = await fileToBase64(file);
    const label = file.name.replace(/\.[^.]+$/, "")
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const attachment: UploadedAttachment = {
      id: `att_${Date.now()}`,
      filename: file.name,
      label,
      mimeType: file.type || "application/octet-stream",
      base64,
      uploadedAt: Date.now(),
    };
    setAttachments((prev) => [...prev, attachment]);
    pushNinaBubble(`Ich habe \u201E${label}\u201C als Anlage hinzugef\u00FCgt.`);
  } catch {
    pushNinaBubble("Beim Hochladen der Anlage ist etwas schiefgelaufen.");
  } finally {
    if (e.target) e.target.value = "";
  }
}

function handleCopy() {
navigator.clipboard.writeText(visibleDoc.content).catch(() => {});
}


function enterWriteMode() {
if (hubMode === "write") return;
setHubMode("write");
// Auto opening message — proactive, context-aware, drives the optimization flow.
setAppMessages((prev) => {
  if (prev.some((m) => m.role === "assistant" && m.text.startsWith("Gut, wir machen direkt weiter \u2013 jetzt wird"))) return prev;
  const text = "Gut, wir machen direkt weiter \u2013 jetzt wird\u2019s entscheidend.\n\nIch habe dir bereits die Dokumente grob vorbereitet. Lies sie dir in Ruhe durch und sag mir konkret, was noch fehlt oder anders sein soll \u2013 ich passe alles direkt f\u00FCr dich an.";
  return [
    ...prev,
    { role: "assistant", text },
  ];
});
}

function applyPrompt(prompt: string) {
if (hubMode === "idle") enterWriteMode();
handleSendToNina(prompt);
}
return (
<div style={page}>
<Navbar />



<main style={main}>
<section style={hero}>
<div style={heroCoreWrap}>
<div style={heroGlow} />
<div style={heroRingA} />
<div style={heroRingB} />
<div style={heroArcA} />
<div style={heroArcB} />
<div style={heroCore} />
</div>


<div>
<div style={heroEyebrow}>APPLICATION HUB</div>
<h1 style={heroTitle}>Nina Application Hub</h1>
<p style={heroSubtitle}>
Nina erstellt, schärft und strukturiert alles, was du für eine
starke Bewerbung brauchst.
</p>
</div>
</section>


{activeJob ? (
<section style={activeJobBanner}>
<div>
<div style={activeJobEyebrow}>AKTIVE BEWERBUNG</div>
<div style={activeJobTitle}>
{activeJob.title} · {activeJob.company}
</div>
<div style={activeJobText}>
{activeJob.meta} · {activeJob.match} Match
</div>
</div>


<div style={activeJobRight}>
<div style={activeJobRecommendation}>
{activeJob.recommendation}
</div>
<button
type="button"
style={ghostNavButton}
onClick={() => navigate("/chat")}
>
Zurück zum Hub
</button>
</div>
</section>
) : (
<section style={emptyJobBanner}>
<div>
<div style={activeJobEyebrow}>NOCH KEIN AKTIVER JOB</div>
<div style={activeJobTitle}>
Allgemeine Bewerbungsbasis vorbereitet
</div>
<div style={activeJobText}>
Wähle später einen konkreten Job in Nina Hub, damit alles exakt
darauf zugeschnitten wird.
</div>
</div>
</section>
)}


<section style={layout}>
<aside style={leftColumn}>
<div style={{ ...panel, ...appVis(2, true) }}>
<div style={panelEyebrow}>DOKUMENTE</div>
<div style={panelTitle}>Deine Bewerbungs-Module</div>


<div style={{ ...docList, ...appVis(3, true) }}>
{docs.map((doc, idx) => (
<button
key={doc.id}
type="button"
onClick={() => setSelectedDoc(doc.id)}
style={{
...docButton,
border:
selectedDoc === doc.id
? "1px solid rgba(128,160,255,0.22)"
: "1px solid rgba(255,255,255,0.08)",
background:
selectedDoc === doc.id
? "rgba(96,126,255,0.10)"
: "rgba(255,255,255,0.03)",
opacity: appReveal >= 3 ? 1 : 0,
transform: appReveal >= 3 ? "translateY(0)" : "translateY(6px)",
transition: "opacity 0.4s ease-out, transform 0.4s ease-out, border 0.2s ease, background 0.2s ease",
transitionDelay: appReveal >= 3 ? `${idx * 80}ms` : "0ms",
}}
>
<div style={docEyebrow}>{doc.eyebrow}</div>
<div style={docTitle}>{doc.title}</div>
</button>
))}
</div>


<div style={{ ...improveBox, ...appVis(4, true) }}>
<div style={improveTitle}>Wichtige Optimierungen</div>


<div style={{ ...improveGrid, ...appVis(5, true) }}>
<button
type="button"
style={improveButton}
onClick={() =>
applyPrompt("Passe meinen Lebenslauf stärker an diesen Job an")
}
>
Auf Job anpassen
</button>


<button
type="button"
style={improveButton}
onClick={() =>
applyPrompt("Verbessere meine Bulletpoints und mach sie stärker")
}
>
Bulletpoints verbessern
</button>


<button
type="button"
style={improveButton}
onClick={() =>
applyPrompt("Optimiere mein Anschreiben für mehr Wirkung")
}
>
Anschreiben stärken
</button>


<button
type="button"
style={improveButton}
onClick={() =>
applyPrompt("Finde Schwächen in meiner Bewerbung")
}
>
Schwächen finden
</button>
</div>
</div>

<div style={{ ...premiumBenefitBox, ...appVis(6, true) }}>
<div style={premiumBenefitTitle}>Was Premium dir bringt</div>


<div style={premiumBenefitIntro}>
Premium hilft Nina dabei, tiefer, präziser und stärker zu
schreiben. Deine Bewerbung wird nicht nur schöner formuliert,
sondern gezielter auf Job, Recruiter, Keywords, Wirkung und
Interview-Passung ausgerichtet.
</div>


<div style={premiumBenefitList}>
{[
"ATS Optimierung",
"Recruiter Simulation",
"Mehrere Versionen pro Bewerbung",
"Deep Job Match Anpassung",
].map((item) => (
<div key={item} style={premiumBenefitRow}>
<Lock
size={14}
color="#4f6fd8"
style={{ marginTop: "2px" }}
/>
<span style={premiumBenefitText}>{item}</span>
<span style={premiumTag}>Premium</span>
</div>
))}
</div>


{!isPremium ? (
<button
type="button"
onClick={() => navigate("/premium")}
style={upgradeButton}
>
Premium freischalten
</button>
) : (
<div style={premiumActiveBadge}>Premium aktiv</div>
)}
</div>

{/* Dynamic sections created by Nina */}
{dynamicSections.map((section) => (
  <div key={section.id} style={{ ...panel, ...appVis(7, true), marginTop: "14px" }}>
    <div style={panelEyebrow}>{section.eyebrow}</div>
    <div style={panelTitle}>{section.title}</div>
    <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif", fontSize: "13px", lineHeight: 1.7, color: "rgba(255,255,255,0.8)" }}>{section.content}</pre>
  </div>
))}
</div>
</aside>


<div style={{ ...centerColumn, ...appVis(1), ...(hubMode === "idle" ? { filter: "blur(4px)", opacity: 0.55 } : {}), transition: "opacity 0.5s ease-out, filter 0.4s ease, transform 0.5s ease-out" }}>
<div style={panelLarge}>
<div style={docHeader}>
<div>
<div style={panelEyebrow}>{visibleDoc.eyebrow}</div>
<div style={panelTitle}>{visibleDoc.title}</div>
</div>


<div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "10px" }}>
  <div style={docActions}>
    <button
      type="button"
      onClick={() => nina.openCompose()}
      style={applyButtonTop}
    >
      Jetzt bewerben
    </button>
    <button
      type="button"
      onClick={() => uploadInputRef.current?.click()}
      style={uploadButtonTop}
      title="Bestehenden Lebenslauf hochladen"
    >
      Hochladen
    </button>
    <input
      ref={uploadInputRef}
      type="file"
      accept=".pdf,.txt,.docx,.md,.doc,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,image/*"
      onChange={handleUploadCv}
      style={{ display: "none" }}
    />
  </div>
  {profileImage && (
    <img
      src={`data:${profileImage.mime};base64,${profileImage.base64}`}
      alt=""
      style={{
        width: "58px",
        height: "58px",
        borderRadius: "14px",
        objectFit: "cover",
        border: "1px solid rgba(80,115,200,0.22)",
        boxShadow: "0 6px 20px rgba(0,0,0,0.30), 0 0 0 1px rgba(80,115,200,0.08), 0 0 24px rgba(80,115,200,0.06)",
      }}
    />
  )}
</div>
</div>


{/* Premium document renderer — detects section headers and renders
    them with proper visual hierarchy instead of raw monospace text */}
<div data-doc-body="true" style={docBody}>
  {(visibleDoc.content || "").split("\n").map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} style={{ height: "12px" }} />;
    // ALL-CAPS section header (like PROFIL, ERFAHRUNG, KOMPETENZEN)
    if (
      trimmed.length > 2 &&
      trimmed.length < 60 &&
      trimmed === trimmed.toUpperCase() &&
      /[A-Z\u00C4\u00D6\u00DC]/.test(trimmed) &&
      !trimmed.startsWith("-") &&
      !trimmed.startsWith("\u2022")
    ) {
      return (
        <div key={i} style={{
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.12em",
          color: "rgba(140,170,240,0.70)",
          marginTop: i > 0 ? "28px" : "0",
          marginBottom: "10px",
          paddingBottom: "6px",
          borderBottom: "1px solid rgba(120,155,230,0.10)",
        }}>
          {trimmed}
        </div>
      );
    }
    // Keyword cluster line (contains · separator)
    if (trimmed.includes("\u00B7") && trimmed.length > 20) {
      return (
        <div key={i} style={{
          fontSize: "13.5px",
          lineHeight: 1.9,
          color: "rgba(255,255,255,0.72)",
          letterSpacing: "0.01em",
        }}>
          {trimmed}
        </div>
      );
    }
    // Name / header line (first non-empty line, likely the applicant name)
    if (i <= 2 && trimmed.length < 80 && !trimmed.includes("\n")) {
      const isFirstContent = (visibleDoc.content || "").split("\n").slice(0, i).every((l: string) => !l.trim());
      if (isFirstContent) {
        return (
          <div key={i} style={{
            fontSize: "22px",
            fontWeight: 700,
            color: "rgba(240,245,255,0.96)",
            letterSpacing: "-0.02em",
            marginBottom: "4px",
          }}>
            {trimmed}
          </div>
        );
      }
    }
    // Contact / subtitle line (short, after name)
    if (i <= 3 && (trimmed.includes("\u00B7") || trimmed.includes("|") || trimmed.includes("@")) && trimmed.length < 120) {
      return (
        <div key={i} style={{
          fontSize: "13px",
          color: "rgba(255,255,255,0.42)",
          letterSpacing: "0.02em",
          marginBottom: "6px",
        }}>
          {trimmed}
        </div>
      );
    }
    // Normal paragraph line
    return (
      <div key={i} style={{
        fontSize: "15px",
        lineHeight: 1.82,
        color: "rgba(255,255,255,0.84)",
      }}>
        {trimmed}
      </div>
    );
  })}
</div>
</div>
</div>


<aside style={rightColumn}>
  <div
    className={hubMode === "write" ? "nina-scroll" : undefined}
    style={{
      ...panelRight,
      minHeight: hubMode === "idle" ? "auto" : hubMode === "write" ? "840px" : "auto",
      filter: rightPanelBlurred ? "blur(6px)" : "none",
      opacity: rightPanelBlurred ? 0.6 : 1,
      transition: "filter 0.8s ease, opacity 0.8s ease",
      ...(hubMode === "write"
        ? {
            position: "sticky",
            top: "24px",
            maxHeight: "calc(100vh - 48px)",
            overflowY: "auto",
            overscrollBehavior: "contain",
          }
        : null),
    }}
  >

    {/* IDLE: Mode selection */}
    {hubMode === "idle" && (
      <div style={chooserWrap}>
        <div style={chooserTopMini}>Nina</div>
        <div style={chooserTopTextClean}>
          Nina hilft dir, deine Bewerbungsunterlagen zu erstellen, zu verbessern und auf den Job zuzuschneiden.
        </div>
        <div style={chooserCoreStage}>
          <div style={chooserAmbientGlow} />
          <div style={chooserCoreGlowLarge} />
          <div style={chooserCoreGlowSoft} />
          <div style={chooserRingOuter} />
          <div style={chooserRingMid} />
          <div style={chooserRingInner} />
          <div style={chooserArcOuter} />
          <div style={chooserArcInner} />
          <div style={chooserCoreDotLarge} />
        </div>
        <div style={modeRow}>
          <button type="button" onClick={enterWriteMode} onMouseEnter={() => setHoveredButton("idle-write")} onMouseLeave={() => setHoveredButton(null)} style={idleWriteHovered ? modeButtonHover : modeButtonBase}>
            Schreiben
          </button>
          <button type="button" onClick={() => setHubMode("voice")} onMouseEnter={() => setHoveredButton("idle-voice")} onMouseLeave={() => setHoveredButton(null)} style={idleVoiceHovered ? modeButtonHover : modeButtonBase}>
            <MiniWaveIcon />
            <span>Sprechen</span>
          </button>
        </div>
      </div>
    )}

    {/* WRITE: Chat mode */}
    {hubMode === "write" && (
      <div style={rightWriteShell}>
        <div style={rightTopBlock}>
          <div style={writeHeader}>
            <div style={writeCoreWrap}>
              <div style={writeCoreGlow} />
              <div style={writeRingA} />
              <div style={writeRingB} />
              <div style={writeArcA} />
              <div style={writeArcB} />
              <div style={writeCoreDot} />
            </div>
            <div>
              <div style={panelEyebrow}>WRITE MODE</div>
              <div style={panelTitle}>Mit Nina schreiben</div>
              <div style={writeShortText}>
                Für das beste Ergebnis beschreibe dein Ziel, deine Erfahrung und was genau du von Nina brauchst so klar wie möglich.
              </div>
              <div style={writeUploadHint}>
                Du kannst auch einen bestehenden Lebenslauf <span style={writeUploadLink} onClick={() => uploadInputRef.current?.click()}>hochladen</span>, damit Nina ihn direkt gezielt verbessern kann.
              </div>
            </div>
          </div>

          {/* Profile image preview — only when an uploaded CV had an image */}
          {profileImage && (
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "14px 16px",
              marginTop: "12px",
              borderRadius: "16px",
              border: "1px solid rgba(70,100,180,0.14)",
              background: "linear-gradient(180deg, rgba(10,16,32,0.50), rgba(8,12,24,0.35))",
            }}>
              <img
                src={profileImage ? `data:${profileImage.mime};base64,${profileImage.base64}` : ""}
                alt=""
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "12px",
                  objectFit: "cover",
                  border: "1px solid rgba(255,255,255,0.08)",
                  flexShrink: 0,
                }}
              />
              <div>
                <div style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.10em", color: "rgba(150,180,240,0.60)", marginBottom: "3px" }}>KURZPROFIL</div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "rgba(240,245,255,0.88)", lineHeight: 1.4 }}>
                  {sessionMemoryRef.current.uploadedCvFilename
                    ? sessionMemoryRef.current.uploadedCvFilename.replace(/\.[^.]+$/, "")
                    : "Hochgeladenes Dokument"}
                </div>
              </div>
            </div>
          )}

          {appMessages.length > 0 && (
            <div
              className="nina-scroll"
              style={{
                display: "grid",
                gap: "10px",
                marginTop: "14px",
                padding: "4px 6px 4px 2px",
                maxHeight: "440px",
                overflowY: "auto",
                overscrollBehavior: "contain",
                scrollBehavior: "smooth",
              }}
            >
              {appMessages.map((msg, i) => (
                <div key={i} style={{
                  padding: "11px 15px",
                  borderRadius: msg.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                  fontSize: "13.5px", lineHeight: 1.65, whiteSpace: "pre-wrap" as const,
                  justifySelf: msg.role === "user" ? "end" : "start",
                  maxWidth: "90%",
                  ...(msg.role === "user"
                    ? {
                        background: "rgba(121,154,255,0.10)",
                        border: "1px solid rgba(121,154,255,0.14)",
                        color: "rgba(240,248,255,0.92)",
                      }
                    : {
                        background: "rgba(255,255,255,0.025)",
                        border: "1px solid rgba(255,255,255,0.05)",
                        color: "rgba(240,245,255,0.88)",
                      }),
                }}>
                  <div style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.10em", color: msg.role === "user" ? "rgba(160,190,255,0.50)" : "rgba(140,170,240,0.50)", marginBottom: "4px" }}>
                    {msg.role === "user" ? "DU" : "NINA"}
                  </div>
                  {msg.text}
                </div>
              ))}
              <div ref={appMessagesEndRef} />
            </div>
          )}
        </div>

        <div style={coachInputWrap}>
          <textarea ref={coachTextareaRef} value={coachInput} onChange={(e) => { setCoachInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }} placeholder="Was soll ich anpassen?" rows={1} style={coachTextarea} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendToNina(); } }} />
          <button type="button" style={primaryButtonWide} onClick={() => handleSendToNina()} disabled={isLoading}>
            {isLoading ? "Nina analysiert ..." : "An Nina senden"}
          </button>
          <button type="button" onClick={() => setHubMode("voice")} onMouseEnter={() => setHoveredButton("write-voice")} onMouseLeave={() => setHoveredButton(null)} style={{ ...(writeVoiceHovered ? actionButtonHover : actionButtonBase), paddingRight: "34px" }}>
            <MiniWaveIcon />
            <span>Mit Nina sprechen</span>
          </button>
        </div>
      </div>
    )}

    {/* VOICE: Speaking mode — compact */}
    {hubMode === "voice" && (
      <div style={{ ...voiceOnlyWrap, minHeight: "auto", paddingTop: "16px", paddingBottom: "20px", gap: "0px" }}>
        <div style={voiceTopLabel}>VOICE MODE</div>
        <div style={{ ...voiceCoreTitle, marginBottom: "8px" }}>Nina Core</div>
        <div style={{ ...voiceCoreStage, height: "300px" }}>
          <div style={coreSideGlow} />
          <div style={coreAura} />
          <div style={coreGlowSoft} />
          <div style={coreGlowStrong} />
          <div style={coreRingOuter} />
          <div style={coreRingMid} />
          <div style={coreRingInner} />
          <div style={coreArcA} />
          <div style={coreArcB} />
          <div style={coreDot} />
        </div>
        <div style={{ ...voiceInfoText, marginBottom: "16px" }}>
          Sprich mit Nina — sie hilft dir bei deiner Bewerbung in Echtzeit.
        </div>
        <button type="button" onClick={enterWriteMode} onMouseEnter={() => setHoveredButton("voice-back")} onMouseLeave={() => setHoveredButton(null)} style={voiceBackHovered ? actionButtonHover : actionButtonBase}>
          Zurück zum Schreiben
        </button>
      </div>
    )}

  </div>
</aside>
</section>
</main>


<style>{`
@keyframes orbitSpin {
0% { transform: rotate(0deg); }
100% { transform: rotate(360deg); }
}


@keyframes orbitSpinReverse {
0% { transform: rotate(360deg); }
100% { transform: rotate(0deg); }
}


@keyframes pulseRing {
0%, 100% { transform: scale(0.98); opacity: 0.40; }
50% { transform: scale(1.03); opacity: 0.85; }
}


@keyframes coreFloat {
0%, 100% { transform: translateY(0px) scale(1); }
50% { transform: translateY(-4px) scale(1.03); }
}





textarea {
scrollbar-width: none;
}


textarea::-webkit-scrollbar {
display: none;
}


textarea::placeholder {
color: rgba(255,255,255,0.48);
font-size: 15px;
font-weight: 600;
letter-spacing: -0.02em;
}


textarea:focus {
border: 1px solid rgba(120,150,255,0.45);
box-shadow:
0 0 0 1px rgba(120,150,255,0.22),
0 0 16px rgba(120,150,255,0.12);
}

@keyframes miniBarsPulse {
0%, 100% {
transform: scaleY(0.72);
opacity: 0.7;
}
50% {
transform: scaleY(1.18);
opacity: 1;
}
}

`}</style>
</div>
);
}
const page: React.CSSProperties = {
minHeight: "100vh",
background:
"radial-gradient(circle at 18% 20%, rgba(50,85,220,0.16), transparent 24%), radial-gradient(circle at 82% 18%, rgba(60,95,220,0.10), transparent 22%), radial-gradient(circle at 50% 80%, rgba(25,40,110,0.14), transparent 34%), #050810",
color: "white",
};


const main: React.CSSProperties = {
padding: "24px 32px 80px",
maxWidth: "1580px",
margin: "0 auto",
};

const applyButtonTop: React.CSSProperties = {
  border: "none",
  borderRadius: "12px",
  padding: "10px 18px",
  background:
    "linear-gradient(135deg, rgba(130,160,255,0.95), rgba(75,115,245,0.85))",
  color: "white",
  cursor: "pointer",
  fontSize: "12.5px",
  fontWeight: 700,
  letterSpacing: "0.01em",
  boxShadow: "0 4px 14px rgba(80,120,240,0.20)",
  transition: "all 0.2s ease",
};

const uploadButtonTop: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "12px",
  padding: "10px 18px",
  background: "rgba(255,255,255,0.03)",
  color: "rgba(255,255,255,0.55)",
  cursor: "pointer",
  fontSize: "12.5px",
  fontWeight: 600,
  letterSpacing: "0.01em",
  transition: "all 0.2s ease",
};


const hero: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "120px 1fr",
alignItems: "center",
gap: "22px",
marginBottom: "22px",
padding: "8px 6px 8px",
};


const heroCoreWrap: React.CSSProperties = {
position: "relative",
width: "112px",
height: "112px",
display: "grid",
placeItems: "center",
};


const heroGlow: React.CSSProperties = {
position: "absolute",
width: "170px",
height: "170px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(84,122,255,0.18), transparent 68%)",
filter: "blur(10px)",
animation: "pulseRing 5s ease-in-out infinite",
};


const heroRingA: React.CSSProperties = {
position: "absolute",
width: "112px",
height: "112px",
borderRadius: "50%",
border: "1px solid rgba(146,178,255,0.14)",
animation: "pulseRing 5s ease-in-out infinite",
};


const heroRingB: React.CSSProperties = {
position: "absolute",
width: "78px",
height: "78px",
borderRadius: "50%",
border: "1px solid rgba(146,178,255,0.10)",
animation: "pulseRing 5s ease-in-out infinite",
animationDelay: "0.6s",
};


const heroArcA: React.CSSProperties = {
position: "absolute",
width: "126px",
height: "126px",
borderRadius: "50%",
borderTop: "1px solid rgba(124,164,255,0.18)",
borderLeft: "1px solid rgba(124,164,255,0.04)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 14s linear infinite",
};


const heroArcB: React.CSSProperties = {
position: "absolute",
width: "92px",
height: "92px",
borderRadius: "50%",
borderRight: "1px solid rgba(160,194,255,0.16)",
borderBottom: "1px solid rgba(160,194,255,0.05)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-26deg)",
animation: "orbitSpinReverse 10s linear infinite",
};


const heroCore: React.CSSProperties = {
width: "32px",
height: "32px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #d6e5ff 34%, #88adff 68%, #4b72ff 100%)",
boxShadow:
"0 0 36px rgba(111,156,255,0.58), 0 0 84px rgba(111,156,255,0.18)",
animation: "coreFloat 5s ease-in-out infinite",
zIndex: 4,
};


const heroEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.86)",
fontSize: "12px",
letterSpacing: "0.10em",
marginBottom: "10px",
};


const heroTitle: React.CSSProperties = {
fontSize: "42px",
lineHeight: 1,
fontWeight: 700,
letterSpacing: "-0.05em",
margin: "0 0 10px 0",
};


const heroSubtitle: React.CSSProperties = {
fontSize: "16px",
color: "rgba(255,255,255,0.62)",
lineHeight: 1.7,
margin: 0,
maxWidth: "820px",
};


const activeJobBanner: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "18px",
alignItems: "center",
borderRadius: "26px",
padding: "20px 22px",
marginBottom: "22px",
border: "1px solid rgba(100,130,220,0.12)",
background:
"linear-gradient(180deg, rgba(50,75,160,0.10), rgba(10,16,30,0.20))",
};


const emptyJobBanner: React.CSSProperties = {
borderRadius: "26px",
padding: "20px 22px",
marginBottom: "22px",
border: "1px solid rgba(255,255,255,0.06)",
background: "rgba(10,16,30,0.25)",
};


const activeJobEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.86)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "8px",
};


const activeJobTitle: React.CSSProperties = {
fontSize: "28px",
fontWeight: 700,
letterSpacing: "-0.03em",
marginBottom: "8px",
};


const activeJobText: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "15px",
lineHeight: 1.7,
};


const activeJobRight: React.CSSProperties = {
display: "grid",
gap: "12px",
maxWidth: "460px",
};


const activeJobRecommendation: React.CSSProperties = {
color: "rgba(255,255,255,0.78)",
fontSize: "14px",
lineHeight: 1.7,
};


const layout: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "300px minmax(0, 1fr) 360px",
gap: "18px",
alignItems: "start",
};


const leftColumn: React.CSSProperties = {
position: "sticky",
top: "96px",
};


const centerColumn: React.CSSProperties = {
minWidth: 0,
};


const rightColumn: React.CSSProperties = {
position: "sticky",
top: "96px",
};


const panel: React.CSSProperties = {
borderRadius: "30px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
boxShadow:
"0 24px 100px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
};


const panelLarge: React.CSSProperties = {
borderRadius: "28px",
padding: "36px 38px",
minHeight: "880px",
border: "1px solid rgba(255,255,255,0.06)",
background:
"linear-gradient(180deg, rgba(10,15,30,0.50), rgba(6,9,18,0.40))",
boxShadow:
"0 32px 120px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.03)",
};


const panelRight: React.CSSProperties = {
borderRadius: "28px",
padding: "24px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
boxShadow:
"0 24px 100px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
transition: "min-height 0.4s ease-in-out",
};


const panelEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.86)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};


const panelTitle: React.CSSProperties = {
fontSize: "24px",
fontWeight: 700,
letterSpacing: "-0.03em",
marginBottom: "10px",
};


const docList: React.CSSProperties = {
display: "grid",
gap: "10px",
};


const docButton: React.CSSProperties = {
textAlign: "left",
padding: "14px",
borderRadius: "18px",
color: "white",
cursor: "pointer",
};


const docEyebrow: React.CSSProperties = {
fontSize: "11px",
color: "rgba(255,255,255,0.44)",
letterSpacing: "0.08em",
marginBottom: "4px",
};


const docTitle: React.CSSProperties = {
fontSize: "14px",
fontWeight: 700,
};


const improveBox: React.CSSProperties = {
marginTop: "16px",
borderRadius: "18px",
padding: "16px",
background: "rgba(255,255,255,0.03)",
border: "1px solid rgba(255,255,255,0.08)",
};


const improveTitle: React.CSSProperties = {
fontSize: "16px",
fontWeight: 700,
marginBottom: "10px",
};


const improveGrid: React.CSSProperties = {
display: "grid",
gap: "10px",
};


const improveButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "14px",
padding: "11px 12px",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.9)",
cursor: "pointer",
fontSize: "13px",
fontWeight: 600,
textAlign: "left",
};


const premiumBenefitBox: React.CSSProperties = {
marginTop: "16px",
borderRadius: "18px",
padding: "16px",
background: "rgba(255,255,255,0.03)",
border: "1px solid rgba(255,255,255,0.08)",
};


const premiumBenefitTitle: React.CSSProperties = {
fontSize: "16px",
fontWeight: 700,
marginBottom: "10px",
};


const premiumBenefitIntro: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "13px",
lineHeight: 1.7,
marginBottom: "14px",
};


const premiumBenefitList: React.CSSProperties = {
display: "grid",
gap: "10px",
marginBottom: "14px",
};


const premiumBenefitRow: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "18px 1fr auto",
alignItems: "center",
gap: "10px",
};


const premiumBenefitText: React.CSSProperties = {
color: "rgba(255,255,255,0.82)",
fontSize: "13px",
fontWeight: 600,
};


const premiumTag: React.CSSProperties = {
borderRadius: "999px",
padding: "6px 9px",
background: "rgba(96,126,255,0.10)",
border: "1px solid rgba(128,160,255,0.18)",
color: "#cfe0ff",
fontSize: "10px",
fontWeight: 700,
letterSpacing: "0.06em",
};


const premiumActiveBadge: React.CSSProperties = {
borderRadius: "999px",
padding: "10px 12px",
background: "rgba(96,126,255,0.10)",
border: "1px solid rgba(128,160,255,0.18)",
color: "white",
fontSize: "12px",
fontWeight: 700,
textAlign: "center",
};


const upgradeButton: React.CSSProperties = {
width: "100%",
border: "none",
borderRadius: "14px",
padding: "12px 14px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
};


const docHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "20px",
marginBottom: "28px",
paddingBottom: "20px",
borderBottom: "1px solid rgba(255,255,255,0.04)",
};


const docActions: React.CSSProperties = {
display: "flex",
gap: "10px",
};


const ghostButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "14px",
padding: "12px 14px",
background: "rgba(255,255,255,0.03)",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
};


const ghostNavButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "14px",
padding: "12px 14px",
background: "rgba(255,255,255,0.03)",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
width: "fit-content",
};


const primaryButtonWide: React.CSSProperties = {
border: "none",
borderRadius: "16px",
padding: "14px 18px",
background:
"linear-gradient(135deg, rgba(140,170,255,1), rgba(80,120,255,0.9))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
width: "100%",
letterSpacing: "-0.02em",
boxShadow: "0 8px 28px rgba(90,130,255,0.28)",
display: "flex",
alignItems: "center",
justifyContent: "center",
minHeight: "50px",
};


const modeButtonBase: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "16px",
padding: "13px 14px",
background:
"linear-gradient(180deg, rgba(52,58,74,0.9), rgba(34,38,50,0.92))",
color: "rgba(232,238,248,0.88)",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
display: "flex",
alignItems: "center",
justifyContent: "center",
gap: "10px",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};


const modeButtonHover: React.CSSProperties = {
...modeButtonBase,
border: "1px solid rgba(116,146,255,0.22)",
background:
"linear-gradient(180deg, rgba(58,78,132,0.92), rgba(40,54,96,0.92))",
color: "rgba(244,248,255,0.98)",
boxShadow:
"inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 24px rgba(34,52,110,0.18)",
};


const actionButtonBase: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "16px",
padding: "14px 18px",
background:
"linear-gradient(180deg, rgba(52,58,74,0.9), rgba(34,38,50,0.92))",
color: "rgba(232,238,248,0.88)",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
width: "100%",
display: "flex",
alignItems: "center",
justifyContent: "center",
minHeight: "50px",
gap: "8px",
position: "relative",
zIndex: 20,
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};


const actionButtonHover: React.CSSProperties = {
...actionButtonBase,
border: "1px solid rgba(116,146,255,0.22)",
background:
"linear-gradient(180deg, rgba(58,78,132,0.92), rgba(40,54,96,0.92))",
color: "rgba(244,248,255,0.98)",
boxShadow:
"inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 24px rgba(34,52,110,0.18)",
};
const miniBarsWrap: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "3px",
  height: "20px",
  marginRight: "4px",
};


const miniBar: React.CSSProperties = {
  width: "3px",
  borderRadius: "999px",
  background:
    "linear-gradient(180deg, rgba(245,248,255,0.95), rgba(180,205,255,0.75))",
  transformOrigin: "center center",
  animation: "miniBarsPulse 1.2s ease-in-out infinite",
  boxShadow: "0 0 6px rgba(120,150,255,0.12)",
};

const docBody: React.CSSProperties = {
margin: 0,
whiteSpace: "pre-wrap",
fontFamily:
"'SF Pro Text', -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif",
fontSize: "15.5px",
lineHeight: 1.82,
color: "rgba(255,255,255,0.88)",
letterSpacing: "-0.01em",
fontWeight: 400,
};


const chooserWrap: React.CSSProperties = {
display: "flex",
flexDirection: "column",
alignItems: "center",
justifyContent: "space-between",
textAlign: "center",
paddingTop: "24px",
paddingBottom: "16px",
flex: 1,
};


const chooserTopMini: React.CSSProperties = {
color: "rgba(242,246,255,0.98)",
fontSize: "30px",
fontWeight: 700,
letterSpacing: "-0.05em",
marginBottom: "10px",
};


const chooserTopTextClean: React.CSSProperties = {
color: "rgba(255,255,255,0.66)",
fontSize: "14px",
lineHeight: 1.75,
maxWidth: "300px",
marginBottom: "22px",
};


const chooserCoreStage: React.CSSProperties = {
position: "relative",
width: "100%",
height: "360px",
display: "grid",
placeItems: "center",
overflow: "visible",
marginBottom: "18px",
};


const chooserAmbientGlow: React.CSSProperties = {
position: "absolute",
width: "620px",
height: "420px",
left: "50%",
top: "52%",
transform: "translate(-50%, -50%)",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(86,132,255,0.18), rgba(86,132,255,0.06) 42%, transparent 72%)",
filter: "blur(52px)",
pointerEvents: "none",
};


const chooserCoreGlowLarge: React.CSSProperties = {
position: "absolute",
width: "300px",
height: "300px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(126,176,255,0.16), transparent 72%)",
filter: "blur(18px)",
pointerEvents: "none",
};


const chooserCoreGlowSoft: React.CSSProperties = {
position: "absolute",
width: "200px",
height: "200px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(255,255,255,0.14), transparent 72%)",
filter: "blur(8px)",
pointerEvents: "none",
};


const chooserRingOuter: React.CSSProperties = {
position: "absolute",
width: "220px",
height: "220px",
borderRadius: "50%",
border: "1px solid rgba(170,204,255,0.16)",
pointerEvents: "none",
};


const chooserRingMid: React.CSSProperties = {
position: "absolute",
width: "156px",
height: "156px",
borderRadius: "50%",
border: "1px solid rgba(170,204,255,0.13)",
pointerEvents: "none",
};


const chooserRingInner: React.CSSProperties = {
position: "absolute",
width: "102px",
height: "102px",
borderRadius: "50%",
border: "1px solid rgba(170,204,255,0.10)",
pointerEvents: "none",
};


const chooserArcOuter: React.CSSProperties = {
position: "absolute",
width: "246px",
height: "246px",
borderRadius: "50%",
borderTop: "1px solid rgba(144,184,255,0.16)",
borderLeft: "1px solid rgba(144,184,255,0.05)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 14s linear infinite",
pointerEvents: "none",
};


const chooserArcInner: React.CSSProperties = {
position: "absolute",
width: "178px",
height: "178px",
borderRadius: "50%",
borderRight: "1px solid rgba(178,216,255,0.14)",
borderBottom: "1px solid rgba(178,216,255,0.05)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-26deg)",
animation: "orbitSpinReverse 10s linear infinite",
pointerEvents: "none",
};


const chooserCoreDotLarge: React.CSSProperties = {
width: "42px",
height: "42px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #dbe9ff 34%, #9cc1ff 66%, #4c75ff 100%)",
boxShadow:
"0 0 44px rgba(111,156,255,0.62), 0 0 120px rgba(111,156,255,0.18)",
animation: "coreFloat 5s ease-in-out infinite",
zIndex: 5,
pointerEvents: "none",
};


const modeRow: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "10px",
width: "100%",
marginTop: "auto",
};


const revealedWrap: React.CSSProperties = {
display: "grid",
alignContent: "start",
};


const writeHeader: React.CSSProperties = {
display: "grid",
justifyItems: "center",
textAlign: "center",
marginBottom: "18px",
};


const writeCoreWrap: React.CSSProperties = {
position: "relative",
width: "104px",
height: "104px",
display: "grid",
placeItems: "center",
marginBottom: "16px",
};


const writeCoreGlow: React.CSSProperties = {
position: "absolute",
width: "160px",
height: "160px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(84,122,255,0.18), transparent 68%)",
filter: "blur(10px)",
};


const writeRingA: React.CSSProperties = {
position: "absolute",
width: "104px",
height: "104px",
borderRadius: "50%",
border: "1px solid rgba(146,178,255,0.14)",
};


const writeRingB: React.CSSProperties = {
position: "absolute",
width: "72px",
height: "72px",
borderRadius: "50%",
border: "1px solid rgba(146,178,255,0.10)",
};


const writeArcA: React.CSSProperties = {
position: "absolute",
width: "118px",
height: "118px",
borderRadius: "50%",
borderTop: "1px solid rgba(124,164,255,0.18)",
borderLeft: "1px solid rgba(124,164,255,0.04)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 14s linear infinite",
};


const writeArcB: React.CSSProperties = {
position: "absolute",
width: "86px",
height: "86px",
borderRadius: "50%",
borderRight: "1px solid rgba(160,194,255,0.16)",
borderBottom: "1px solid rgba(160,194,255,0.05)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-26deg)",
animation: "orbitSpinReverse 10s linear infinite",
};


const writeCoreDot: React.CSSProperties = {
width: "28px",
height: "28px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #d6e5ff 34%, #88adff 68%, #4b72ff 100%)",
boxShadow:
"0 0 30px rgba(111,156,255,0.58), 0 0 70px rgba(111,156,255,0.18)",
animation: "coreFloat 5s ease-in-out infinite",
zIndex: 4,
};


const writeShortText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.7,
maxWidth: "290px",
};

const writeUploadHint: React.CSSProperties = {
color: "rgba(255,255,255,0.44)",
fontSize: "12.5px",
lineHeight: 1.6,
marginTop: "8px",
maxWidth: "290px",
};

const writeUploadLink: React.CSSProperties = {
color: "rgba(160,188,255,0.95)",
cursor: "pointer",
textDecoration: "underline",
textUnderlineOffset: "2px",
};


const coachInfoBoxCompact: React.CSSProperties = {
borderRadius: "18px",
padding: "14px 16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
marginBottom: "14px",
};


const coachInfoTitle: React.CSSProperties = {
fontSize: "15px",
fontWeight: 700,
marginBottom: "8px",
};


const coachInfoListCompact: React.CSSProperties = {
fontSize: "13px",
color: "rgba(255,255,255,0.66)",
lineHeight: 1.55,
display: "grid",
gap: "2px",
};


const coachInputWrap: React.CSSProperties = {
  display: "grid",
  gap: "10px",
  marginTop: "auto",
  paddingTop: "14px",
};


const coachTextarea: React.CSSProperties = {
width: "100%",
resize: "none",
minHeight: "56px",
height: "56px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.025))",
color: "white",
padding: "15px 15px",
fontFamily:
"-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
fontSize: "15.5px",
fontWeight: 600,
lineHeight: 1.55,
letterSpacing: "-0.02em",
outline: "none",
};


const jobActionPanel: React.CSSProperties = {
  borderRadius: "22px",
  padding: "18px",
  border: "1px solid rgba(117,155,255,0.16)",
  background:
    "linear-gradient(180deg, rgba(96,130,255,0.10), rgba(255,255,255,0.03))",
  display: "grid",
  gap: "12px",
};

const jobActionEyebrow: React.CSSProperties = {
  fontSize: "11px",
  letterSpacing: "0.08em",
  color: "rgba(160,188,255,0.82)",
};

const jobActionTitle: React.CSSProperties = {
  fontSize: "18px",
  fontWeight: 700,
  color: "rgba(246,248,255,0.97)",
  letterSpacing: "-0.02em",
};

const jobActionText: React.CSSProperties = {
  fontSize: "13px",
  lineHeight: 1.7,
  color: "rgba(255,255,255,0.68)",
};

const jobActionButtonStack: React.CSSProperties = {
  display: "grid",
  gap: "8px",
};

const jobActionPrimaryLink: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
  borderRadius: "16px",
  padding: "14px 16px",
  background:
    "linear-gradient(135deg, rgba(140,170,255,1), rgba(80,120,255,0.9))",
  color: "white",
  fontSize: "14px",
  fontWeight: 700,
  boxShadow: "0 8px 28px rgba(90,130,255,0.22)",
};

const jobActionSecondaryLink: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
  borderRadius: "14px",
  padding: "12px 14px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.03)",
  color: "rgba(240,244,255,0.90)",
  fontSize: "13px",
  fontWeight: 600,
};

const jobActionMetaBox: React.CSSProperties = {
  marginTop: "2px",
  borderRadius: "16px",
  padding: "12px 14px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.03)",
  display: "grid",
  gap: "8px",
};

const jobActionMetaRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "76px 1fr",
  gap: "10px",
  alignItems: "center",
};

const jobActionMetaLabel: React.CSSProperties = {
  fontSize: "12px",
  color: "rgba(160,188,255,0.74)",
  fontWeight: 600,
};

const jobActionMetaValue: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(245,248,255,0.92)",
  lineHeight: 1.5,
};

const jobActionCopyButton: React.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "rgba(245,248,255,0.92)",
  fontSize: "13px",
  fontWeight: 600,
  padding: 0,
  textAlign: "left",
  cursor: "pointer",
};

const jobActionInlineLink: React.CSSProperties = {
  color: "rgba(245,248,255,0.92)",
  fontSize: "13px",
  fontWeight: 600,
  textDecoration: "none",
};



const rightWriteShell: React.CSSProperties = {
  minHeight: "796px",
  display: "grid",
  gridTemplateRows: "auto 1fr",
};

const rightTopBlock: React.CSSProperties = {
  display: "grid",
  alignContent: "start",
  gap: "8px",
};

const voiceInfoText: React.CSSProperties = {
  color: "rgba(255,255,255,0.66)",
  fontSize: "14px",
  lineHeight: 1.7,
  maxWidth: "292px",
  marginBottom: "16px",
};

const voiceOnlyWrap: React.CSSProperties = {
display: "grid",
alignContent: "start",
justifyItems: "center",
textAlign: "center",
paddingTop: "0px",
minHeight: "100%",
};


const voiceTopLabel: React.CSSProperties = {
color: "rgba(160,188,255,0.86)",
fontSize: "12px",
letterSpacing: "0.10em",
marginBottom: "10px",
textAlign: "center",
};


const voiceCoreTitle: React.CSSProperties = {
fontSize: "28px",
fontWeight: 700,
letterSpacing: "-0.04em",
marginBottom: "16px",
textAlign: "center",
color: "white",
};


const voiceCoreStage: React.CSSProperties = {
position: "relative",
width: "115%",
height: "400px",
display: "grid",
placeItems: "center",
overflow: "visible",
borderRadius: "24px",
marginBottom: "20px",
};


const coreSideGlow: React.CSSProperties = {
position: "absolute",
width: "140%",
height: "100%",
left: "50%",
transform: "translateX(-50%)",
borderRadius: "50%",
background:
"radial-gradient(circle at center, rgba(90,140,255,0.18), rgba(90,140,255,0.06) 40%, transparent 70%)",
filter: "blur(50px)",
zIndex: 0,
};


const coreAura: React.CSSProperties = {
position: "absolute",
width: "460px",
height: "600px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(70,110,255,0.18), transparent 70%)",
filter: "blur(26px)",
};


const coreGlowSoft: React.CSSProperties = {
position: "absolute",
width: "320px",
height: "320px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(140,180,255,0.16), transparent 72%)",
filter: "blur(16px)",
};


const coreGlowStrong: React.CSSProperties = {
position: "absolute",
width: "220px",
height: "220px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(255,255,255,0.18), transparent 70%)",
filter: "blur(8px)",
};


const coreRingOuter: React.CSSProperties = {
position: "absolute",
width: "240px",
height: "240px",
borderRadius: "50%",
border: "1px solid rgba(150,180,255,0.14)",
};


const coreRingMid: React.CSSProperties = {
position: "absolute",
width: "170px",
height: "170px",
borderRadius: "50%",
border: "1px solid rgba(150,180,255,0.12)",
};


const coreRingInner: React.CSSProperties = {
position: "absolute",
width: "110px",
height: "110px",
borderRadius: "50%",
border: "1px solid rgba(150,180,255,0.10)",
};


const coreArcA: React.CSSProperties = {
position: "absolute",
width: "268px",
height: "268px",
borderRadius: "50%",
borderTop: "1px solid rgba(120,160,255,0.16)",
borderLeft: "1px solid rgba(120,160,255,0.05)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 14s linear infinite",
};


const coreArcB: React.CSSProperties = {
position: "absolute",
width: "190px",
height: "190px",
borderRadius: "50%",
borderRight: "1px solid rgba(160,200,255,0.14)",
borderBottom: "1px solid rgba(160,200,255,0.05)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-28deg)",
animation: "orbitSpinReverse 10s linear infinite",
};


const coreDot: React.CSSProperties = {
width: "48px",
height: "48px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #dbe8ff 34%, #9ec2ff 66%, #4b72ff 100%)",
boxShadow:
"0 0 48px rgba(111,156,255,0.62), 0 0 130px rgba(111,156,255,0.22)",
animation: "coreFloat 5s ease-in-out infinite",
zIndex: 4,
};


