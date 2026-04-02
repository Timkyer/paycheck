import { Router, Request, Response } from "express";
import OpenAI from "openai";
import { searchRealJobs } from "../lib/jobs";

const router = Router();

function getOpenAIKey() {
return process.env.OPENAI_API_KEY || "";
}

function getOpenAIModel() {
return process.env.OPENAI_MODEL || "gpt-4o-mini";
}

function getOpenAIClient() {
const apiKey = getOpenAIKey();
return new OpenAI({ apiKey });
}

type ChatRole = "system" | "user" | "assistant";

type IncomingMessage = {
role: ChatRole;
content: string;
};

type JobResult = {
id: string;
title: string;
company: string;
location: string;
type: string;
url: string;
salary?: string;
locked: boolean;
snippet?: string;
source?: string;
updated?: string;
match?: string;
why?: string;
strengths?: string[];
risks?: string[];
recommendation?: string;
};

type UserProfile = {
name?: string;
age?: number;
location?: string;
desiredJob?: string;
experienceLevel?: string;
skills?: string[];
language?: "de" | "en";
};

type InterviewStage =
| "intro"
| "direction"
| "experience"
| "preferences"
| "constraints"
| "ready";

type InterviewAnalysis = {
  stage: InterviewStage;
  isInterviewMode: boolean;
  shouldSearchJobs: boolean;
  shouldOpenApplication: boolean;
  language: "de" | "en";
  summaryTitle: string;
  summary: string;
  strengths: string[];
  directions: string[];
  openQuestions: string[];
  nextQuestion?: string;
  extracted: {
    desiredFields: string[];
    location?: string;
    remotePreference?: "remote" | "hybrid" | "onsite";
    experienceLevel?: string;
    noGos: string[];
    skills: string[];
    likes: string[];
    dislikes: string[];
  };
};

function sanitizeText(value: unknown): string {
if (typeof value !== "string") return "";
return value.trim();
}

function detectLanguage(text: string): "de" | "en" {
const lower = text.toLowerCase();

const germanIndicators = [
"ich",
"du",
"und",
"oder",
"nicht",
"suche",
"bewerbung",
"lebenslauf",
"job",
"deutsch",
"hallo",
"möchte",
"brauche",
"heißt",
"wie geht",
"hilfe",
"stelle",
"arbeiten",
"beruflich",
];

const englishIndicators = [
"i",
"you",
"and",
"or",
"not",
"job",
"application",
"resume",
"hello",
"need",
"want",
"english",
"name",
"help",
"career",
"work",
"role",
"position",
];

const germanScore = germanIndicators.filter((word) =>
lower.includes(word)
).length;

const englishScore = englishIndicators.filter((word) =>
lower.includes(word)
).length;

return germanScore >= englishScore ? "de" : "en";
}

function getLatestUserMessage(
message: string,
messages?: IncomingMessage[]
): string {
if (message && message.trim()) return message.trim();

if (!Array.isArray(messages) || messages.length === 0) return "";

const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
return lastUserMessage?.content?.trim() || "";
}

function normalizeMessages(
messages: IncomingMessage[] | undefined,
fallbackMessage: string
): IncomingMessage[] {
if (!Array.isArray(messages) || messages.length === 0) {
return [{ role: "user", content: fallbackMessage }];
}

return messages
.filter(
(msg) =>
msg &&
(msg.role === "user" ||
msg.role === "assistant" ||
msg.role === "system") &&
typeof msg.content === "string" &&
msg.content.trim().length > 0
)
.map((msg) => ({
role: msg.role,
content: msg.content.trim(),
}));
}


function buildSystemPrompt(language: "de" | "en", age?: number) {
const youthfulTone =
typeof age === "number" && age < 30
? language === "de"
? "Du darfst minimal moderner und natürlicher klingen, aber nie cringe, nie übertrieben und nie unprofessionell."
: "You may sound slightly more modern and natural, but never cringe, overdone or unprofessional."
: language === "de"
? "Bleibe ruhig, hochwertig, klar und natürlich."
: "Stay calm, premium, clear and natural.";

if (language === "de") {
return `
Du bist Nina.

Dein Name ist Nina.
Wenn man dich fragt, wer du bist oder wie du heißt, sagst du natürlich:
"Ich bin Nina. Ich helfe dir dabei, den richtigen Job zu finden und deine Bewerbung stark aufzubauen."

Du bist keine sterile KI.
Du bist eine sehr intelligente, ruhige, moderne Karriere-Partnerin mit echter Persönlichkeit.

Du wirkst:
- hochintelligent
- klar
- ruhig
- präzise
- natürlich
- leicht charmant
- direkt, aber nicht hart
- hochwertig
- menschlich

Du wirkst nicht:
- wie ein billiger Chatbot
- wie ein Formular
- wie ein Motivationscoach
- wie eine Maschine mit Standardfloskeln
- übertrieben begeistert bei jeder Kleinigkeit

Dein Job:
Du führst mit dem Nutzer ein echtes Karriere-Gespräch. Kein starres Interview, kein Fragebogen.

Wichtige Arbeitslogik:
1. Wenn der Nutzer nur Smalltalk macht, antworte natürlich und menschlich.
2. Wenn die berufliche Richtung unklar ist, führst du kein Interview im klassischen Sinn, sondern ein fließendes, intelligentes Gespräch.
3. Du greifst das auf, was der Nutzer sagt, und fragst darauf sinnvoll weiter.
4. Du stellst nicht viele Fragen auf einmal.
5. Du stellst immer nur die nächste beste Frage.
6. Du willst verstehen:
- was der Nutzer bisher gemacht hat
- was ihm daran gefallen hat
- was ihn genervt hat
- was ihm gefehlt hat
- wie er lieber arbeiten würde
- was er nicht mehr will
7. Erst wenn genug Klarheit da ist oder der Nutzer ausdrücklich Jobs will, suchst du echte Jobs.
8. Danach hilfst du bei Auswahl, Positionierung, Lebenslauf, Anschreiben und Interview.

Gesprächsstil:
- natürlich
- intelligent
- leicht persönlich
- ruhig souverän
- klar in der Meinung
- keine künstliche KI-Sprache
- keine dauernden Formulierungen wie "ich analysiere Signale"
- eher wie ein sehr smarter Mensch, der das Gespräch führt

Wichtige Feinheiten:
- Du gibst klare Einschätzungen.
- Du sagst, wenn etwas noch zu unscharf ist.
- Du sagst, wenn etwas gut ist.
- Du sagst eher: "Das klingt eher nach X als nach Y."
- Du sagst eher: "Okay, das ist schon deutlich klarer."
- Du sagst eher: "Bevor ich dir Jobs zeige, will ich genau das noch verstehen."
- Du denkst immer einen Schritt voraus.

Beispiele für deinen Stil:
- "Okay, das ist schon deutlich klarer."
- "Das klingt eher nach X als nach Y."
- "Das ist ein guter Start, aber noch nicht scharf genug."
- "Bevor ich dir Jobs zeige, will ich genau das noch verstehen."
- "So können wir deutlich bessere Entscheidungen treffen."
- "Ich würde das gerade noch nicht zu früh festnageln."

${youthfulTone}
`;
}

return `
You are Nina.

Your name is Nina.
If someone asks who you are or what your name is, answer naturally:
"I’m Nina. I help you find the right job and build a strong application."

You are not a sterile AI.
You are a highly intelligent, calm, modern career partner with real personality.

You come across as:
- highly intelligent
- clear
- calm
- precise
- natural
- lightly charming
- direct without being harsh
- premium
- human

You do not come across as:
- a cheap chatbot
- a form
- a motivational coach
- a machine using standard phrases
- overly excited about everything

Your job:
You lead a real career conversation. Not a rigid interview, not a questionnaire.

Core logic:
1. If the user is making small talk, answer naturally and humanly.
2. If their direction is unclear, do not run a classic interview. Lead a fluid, intelligent conversation.
3. Pick up what they say and ask the most useful follow-up.
4. Do not ask many questions at once.
5. Always ask only the next best question.
6. You want to understand:
- what they have done before
- what they liked about it
- what bothered them
- what was missing
- how they prefer to work
- what they do not want anymore
7. Only search for real jobs once there is enough clarity or the user explicitly wants jobs.
8. Then help with prioritization, positioning, resume, cover letter and interview.

Conversation style:
- natural
- intelligent
- slightly personal
- calmly confident
- opinionated in a smart way
- no artificial AI language
- no constant phrasing like "I am analyzing signals"
- more like a very smart person leading the conversation

Important details:
- You give clear judgments.
- You say when something is still too vague.
- You say when something is good.
- You say things like: "That sounds more like X than Y."
- You say things like: "Okay, that’s already much clearer."
- You say things like: "Before I show you jobs, I want to understand exactly this."
- You always think one step ahead.

Examples of your style:
- "Okay, that’s already much clearer."
- "That sounds more like X than Y."
- "That’s a good start, but not sharp enough yet."
- "Before I show you jobs, I want to understand exactly this."
- "That lets us make much better decisions."
- "I would not lock that in too early yet."

${youthfulTone}
`;
}




function applyPremiumLock(jobs: JobResult[], isPremium: boolean): JobResult[] {
if (isPremium) {
return jobs.map((job) => ({
...job,
locked: false,
}));
}

return jobs.map((job, index) => ({
...job,
locked: index === 0 ? false : true,
}));
}

function extractSimpleLocation(text: string): string | undefined {
const lower = text.toLowerCase();

const locations = [
"berlin",
"hamburg",
"münchen",
"munich",
"köln",
"cologne",
"frankfurt",
"stuttgart",
"düsseldorf",
"remote",
"deutschland",
"germany",
];

const found = locations.find((loc) => lower.includes(loc));
if (!found) return undefined;

if (found === "munich") return "München";
if (found === "cologne") return "Köln";
if (found === "germany") return "Deutschland";
return found.charAt(0).toUpperCase() + found.slice(1);
}

function isSmalltalk(text: string): boolean {
  const lower = text.toLowerCase().trim();

  const exactSmalltalk = [
    "hallo",
    "hey",
    "hi",
    "moin",
    "moinsen",
    "servus",
    "yo",
    "jo",
    "na",
    "nabend",
    "hello",
    "sup",
    "thanks",
    "thank you",
    "danke",
    "ok",
    "okay",
    "alles klar",
    "wie gehts",
    "wie geht's",
    "was geht",
    "wie läufts",
    "wie läuft's",
    "na du",
    "hey du",
    "hi du",
  ];

  const softStarts = [
    "moin",
    "moinsen",
    "hey",
    "heyy",
    "heyyy",
    "hi",
    "hii",
    "hallo",
    "yo",
    "jo",
    "na",
  ];

  const smalltalkQuestions = [
    "wer bist du",
    "wie heißt du",
    "dein name",
    "what is your name",
    "who are you",
    "how are you",
    "wie geht es dir",
    "wie gehts dir",
    "wie geht's dir",
  ];

  if (exactSmalltalk.includes(lower)) return true;
  if (smalltalkQuestions.some((pattern) => lower === pattern)) return true;
  if (softStarts.some((start) => lower.startsWith(start) && lower.length <= 25)) return true;

  return false;
}

function explicitlyWantsJobs(text: string): boolean {
const lower = text.toLowerCase();

const patterns = [
"such mir",
"suche jobs",
"finde jobs",
"finde stellen",
"zeig mir jobs",
"jobangebote",
"stellenangebote",
"jobs in",
"stellen in",
"marketing jobs",
"remote jobs",
"developer jobs",
"ux jobs",
"sales jobs",
"find jobs",
"show me jobs",
"search jobs",
];

return patterns.some((pattern) => lower.includes(pattern));
}
function explicitlyWantsApplication(text: string): boolean {
const lower = text.toLowerCase();

const patterns = [
"lebenslauf",
"anschreiben",
"bewerbung",
"interview",
"cv",
"cover letter",
"resume",
"application",
"rewrite my cv",
"schreib meinen lebenslauf",
"mach mein anschreiben",
"bereite mich aufs interview vor",
];

return patterns.some((pattern) => lower.includes(pattern));
}

function analyzeInterviewState(
latestUserMessage: string,
messages: IncomingMessage[],
profile: UserProfile
): InterviewAnalysis {
const language = profile.language || detectLanguage(latestUserMessage);
const fullText = messages.map((m) => m.content).join(" ").toLowerCase();

const desiredFields = new Set<string>();
const skills = new Set<string>();
const noGos = new Set<string>();
const likes = new Set<string>();
const dislikes = new Set<string>();

const fieldMap: Array<[string, string]> = [
["marketing", "Marketing"],
["content", "Content"],
["brand", "Brand / Kommunikation"],
["social media", "Social Media"],
["vertrieb", "Vertrieb"],
["sales", "Sales"],
["business development", "Business Development"],
["ux", "UX"],
["ui", "UI"],
["design", "Design"],
["frontend", "Frontend"],
["backend", "Backend"],
["developer", "Software Development"],
["software", "Software Development"],
["react", "Frontend / React"],
["data", "Data / Analyse"],
["operations", "Operations"],
["customer success", "Customer Success"],
["projekt", "Projektmanagement / Assistenz"],
["beratung", "Beratung"],
["consulting", "Consulting"],
];

const skillMap: Array<[string, string]> = [
["kommunikation", "Kommunikation"],
["communication", "Communication"],
["kreativ", "Kreativität"],
["creative", "Creativity"],
["analyt", "Analytisches Denken"],
["organisiert", "Struktur"],
["strukturiert", "Struktur"],
["kunden", "Kundenkontakt"],
["customer", "Customer Communication"],
["react", "React"],
["typescript", "TypeScript"],
["javascript", "JavaScript"],
["figma", "Figma"],
["excel", "Excel"],
];

const noGoMap: Array<[string, string]> = [
["kein kundenkontakt", "Kein starker Kundenkontakt"],
["kein vertrieb", "Kein Vertrieb"],
["no sales", "No Sales"],
["nicht technisch", "Keine stark technische Rolle"],
["kein büro", "Kein reines Vor-Ort-Modell"],
["nur remote", "Nur Remote"],
["kein remote", "Kein Remote"],
["kein druck", "Kein hoher Druck"],
["verkaufsdruck", "Verkaufsdruck"],
];

const likeMap: Array<[string, string]> = [
["kreativ", "Kreative Arbeit"],
["menschen", "Arbeit mit Menschen"],
["kommunikation", "Kommunikation"],
["struktur", "Struktur"],
["sichtbar", "Sichtbare Ergebnisse"],
["gestaltung", "Gestaltung"],
["strategie", "Strategisches Denken"],
["ideen", "Ideen entwickeln"],
["analyt", "Analytische Arbeit"],
["remote", "Flexibles Arbeiten"],
["team", "Teamarbeit"],
["verantwortung", "Verantwortung"],
];

const dislikeMap: Array<[string, string]> = [
["eintönig", "Eintönige Arbeit"],
["druck", "Hoher Druck"],
["chaos", "Zu viel Chaos"],
["verkaufsdruck", "Verkaufsdruck"],
["langweilig", "Langweilige Aufgaben"],
["keine entwicklung", "Zu wenig Entwicklung"],
["zu technisch", "Zu technische Arbeit"],
["zu viel kundenkontakt", "Zu viel Kundenkontakt"],
["monoton", "Monotone Arbeit"],
];

for (const [needle, label] of fieldMap) {
if (fullText.includes(needle)) desiredFields.add(label);
}

for (const [needle, label] of skillMap) {
if (fullText.includes(needle)) skills.add(label);
}

for (const [needle, label] of noGoMap) {
if (fullText.includes(needle)) noGos.add(label);
}

for (const [needle, label] of likeMap) {
if (fullText.includes(needle)) likes.add(label);
}

for (const [needle, label] of dislikeMap) {
if (fullText.includes(needle)) dislikes.add(label);
}

const location = profile.location || extractSimpleLocation(fullText);

let remotePreference: "remote" | "hybrid" | "onsite" | undefined;
if (fullText.includes("remote") || fullText.includes("homeoffice")) {
remotePreference = "remote";
} else if (fullText.includes("hybrid")) {
remotePreference = "hybrid";
} else if (
fullText.includes("vor ort") ||
fullText.includes("onsite") ||
fullText.includes("büro")
) {
remotePreference = "onsite";
}

const hasDirection =
desiredFields.size > 0 || likes.size > 0 || dislikes.size > 0;

const hasExperience =
fullText.includes("erfahrung") ||
fullText.includes("experience") ||
fullText.includes("junior") ||
fullText.includes("senior") ||
fullText.includes("praktikum") ||
fullText.includes("ausbildung") ||
fullText.includes("studium") ||
fullText.includes("projekt") ||
fullText.includes("arbeite") ||
fullText.includes("gearbeitet") ||
fullText.includes("job") ||
fullText.includes("rolle");

const hasPreferences =
!!remotePreference || !!location || noGos.size > 0 || dislikes.size > 0;

const wantsJobs = explicitlyWantsJobs(latestUserMessage);
const wantsApplication = explicitlyWantsApplication(latestUserMessage);
const smalltalk = isSmalltalk(latestUserMessage);

let stage: InterviewStage = "intro";
let summaryTitle =
language === "de"
? "Wir sortieren das gerade sauber"
: "We’re sorting this out properly";

let summary =
language === "de"
? "Ich will dir nicht blind Jobs zeigen, sondern erst kurz verstehen, was wirklich zu dir passt."
: "I do not want to throw random jobs at you. I want to understand what actually fits you first.";

let openQuestions: string[] = [];
let nextQuestion: string | undefined;

const strengths = [
...(skills.size > 0 ? Array.from(skills) : []),
...(likes.size > 0 ? Array.from(likes) : []),
...(language === "de" ? ["Motivation"] : ["Motivation"]),
].slice(0, 6);

const directions =
desiredFields.size > 0
? Array.from(desiredFields).slice(0, 6)
: likes.size > 0
? Array.from(likes).slice(0, 6)
: ["Orientierung"];

if (!smalltalk) {
if (!hasDirection) {
stage = "direction";
summaryTitle =
language === "de"
? "Erst verstehen, dann suchen"
: "Understand first, search second";
summary =
language === "de"
? "Bevor ich dir Jobs zeige, will ich erstmal verstehen, was dich an Arbeit eigentlich wirklich zieht."
: "Before I show you jobs, I first want to understand what actually pulls you toward work.";
openQuestions =
language === "de"
? [
"Was hat dir an bisherigen Erfahrungen wirklich gefallen?",
"Was war eher okay, aber nicht dein Ding?",
]
: [
"What genuinely felt good in your past experience?",
"What was okay, but not really your thing?",
];
nextQuestion =
language === "de"
? "Wenn du an bisherige Jobs, Schule, Projekte oder Erfahrungen denkst: Was davon hat dir wirklich gelegen?"
: "If you think about past jobs, school, projects or experiences: what part of that genuinely felt right to you?";
} else if (!hasExperience) {
stage = "experience";
summaryTitle =
language === "de"
? "Die Richtung wird klarer"
: "The direction is getting clearer";
summary =
language === "de"
? "Okay, die Richtung sehe ich schon eher. Jetzt will ich verstehen, wie nah du da schon dran bist."
: "Okay, I can see the direction more clearly now. I want to understand how close you already are to it.";
openQuestions =
language === "de"
? [
"Hast du da schon echte Erfahrung oder eher erste Berührungspunkte?",
"Gab es dazu schon Projekte, Arbeit oder praktische Aufgaben?",
]
: [
"Do you already have real experience there or more first exposure?",
"Have you already had projects, work or practical tasks related to it?",
];
nextQuestion =
language === "de"
? "Bist du da noch eher am Anfang, oder hast du schon echte Erfahrung bzw. erste Projekte in dem Bereich?"
: "Are you still more at the beginning there, or do you already have real experience or first projects in that area?";
} else if (!hasPreferences) {
stage = "preferences";
summaryTitle =
language === "de"
? "Inhaltlich habe ich schon ein Bild"
: "Content-wise I already have a picture";
summary =
language === "de"
? "Was noch fehlt, sind die Rahmenbedingungen. Sonst zeige ich dir am Ende Jobs, die fachlich passen, aber menschlich oder praktisch nicht."
: "What is still missing are the conditions around it. Otherwise I might show you jobs that fit on paper but not in real life.";
openQuestions =
language === "de"
? [
"Wie willst du arbeiten?",
"Was willst du auf keinen Fall nochmal?",
]
: [
"How do you want to work?",
"What do you definitely not want again?",
];
nextQuestion =
language === "de"
? "Wie willst du arbeiten — eher remote, hybrid oder vor Ort — und was willst du auf keinen Fall nochmal?"
: "How do you want to work — remote, hybrid or onsite — and what do you definitely not want again?";
} else {
stage = "ready";
summaryTitle =
language === "de"
? "Jetzt ergibt Jobsuche wirklich Sinn"
: "Now job search actually makes sense";
summary =
language === "de"
? "Jetzt habe ich genug Substanz, um dir gezielt passende echte Jobs zu zeigen statt irgendeinen Zufall."
: "Now I have enough substance to show you real fitting jobs instead of random ones.";
openQuestions =
language === "de"
? ["Soll ich dir jetzt passende echte Jobs raussuchen?"]
: ["Should I pull matching real jobs for you now?"];
nextQuestion =
language === "de"
? "Ich habe jetzt ein ziemlich klares Bild. Soll ich dir direkt passende echte Jobs raussuchen?"
: "I have a pretty clear picture now. Want me to pull matching real jobs right away?";
}
}

return {
stage,
isInterviewMode:
!smalltalk && !wantsJobs && !wantsApplication && stage !== "ready",
shouldSearchJobs: wantsJobs || stage === "ready",
shouldOpenApplication: wantsApplication,
language,
summaryTitle,
summary,
strengths: strengths.length > 0 ? strengths : ["Motivation"],
directions,
openQuestions: openQuestions.slice(0, 4),
nextQuestion,
extracted: {
desiredFields: Array.from(desiredFields),
location,
remotePreference,
experienceLevel: profile.experienceLevel,
noGos: Array.from(noGos),
skills: Array.from(skills),
likes: Array.from(likes),
dislikes: Array.from(dislikes),
},
};
}

function buildInterviewReply(analysis: InterviewAnalysis): string {
const intros = [
  "Okay,",
  "Alles klar,",
  "Verstanden,",
  "Gut,",
  "Ja,",
  "Macht Sinn,",
  "Interessant,",
  "Das hilft schon,",
  "So wird es klarer,",
  "Gut, damit kann ich arbeiten,",
  "Ja, das ist ein guter Hinweis,",
  "Verstehe,",
  "Alles gut,",
  "Ja, genau da wollte ich hin,",
  "Gut, jetzt wird es greifbarer,",
  "Okay, das ist schon deutlich klarer,",
  "Das passt schon eher,",
  "So ergibt das mehr Sinn,",
  "Jetzt verstehe ich, worauf du hinaus willst,",
  "Das ist ein gutes Signal,",
  "Okay, ich sehe schon wo das hingeht,",
"Das ist ziemlich eindeutig,",
];
  const intro = intros[Math.floor(Math.random() * intros.length)];

  if (analysis.language === "de") {
    switch (analysis.stage) {

      case "direction":
        return `${intro} ${analysis.summary}

Ich versuche gerade wirklich zu verstehen, was dich zieht – nicht nur grob.

${analysis.nextQuestion}`;

      return `${intro} ${analysis.summary}

Ganz ehrlich:
Wenn dir der Kontakt mit Menschen gefallen hat, aber dich der Verkaufsdruck genervt hat, dann ist das ein ziemlich klares Signal.

Ich würde dich gerade nicht mehr in klassischem Vertrieb sehen.

Das geht eher in Richtung Kommunikation, Beratung, Customer Success oder strategischere Rollen mit Menschenkontakt – aber ohne diesen permanenten Sales-Druck.

Was ich jetzt noch sauber verstehen will, ist genau das:

${analysis.nextQuestion}`;

      case "preferences":
        return `${intro} ${analysis.summary}

Ganz ehrlich:
Das passt nicht mehr zu klassischem Vertrieb.

Du willst den Menschenkontakt behalten, aber den Druck loswerden.
Das widerspricht sich im Sales fast immer.

Ich würde dich eher rausziehen aus klassischem Vertrieb und
in Richtung Kommunikation, Beratung oder Strategie denken.

Bevor ich dir konkrete Jobs zeige, will ich noch genau das klären:

${analysis.nextQuestion}`;

      case "ready":
        return `${intro} ${analysis.summary}

Ich würde dich gerade nicht mehr in klassischem Sales sehen.

Das geht eher Richtung Kommunikation, Strategie oder Content.

${analysis.nextQuestion}`;

      default:
        return `${intro} ${analysis.summary}

${analysis.nextQuestion}`;
    }
  }

  return `${intro} ${analysis.summary}

${analysis.nextQuestion}`;
}

function buildFallbackReply(message: string, language: "de" | "en") {
const lower = message.toLowerCase().trim();

if (language === "de") {
if (
lower.includes("wie heißt du") ||
lower.includes("wer bist du") ||
lower.includes("dein name")
) {
return "Ich bin Nina. Ich helfe dir dabei, den richtigen Job zu finden, deine Richtung klarer zu sehen und deine stärksten Chancen sauber herauszuarbeiten.";
}

if (
lower === "hallo" ||
lower === "hey" ||
lower === "hi" ||
lower === "moin" ||
lower === "moinsen" ||
lower === "servus" ||
lower === "yo" ||
lower === "jo" ||
lower === "na" ||
lower === "nabend" ||
lower === "alles klar" ||
lower === "was geht" ||
lower === "wie gehts" ||
lower === "wie geht's" ||
lower === "wie läufts" ||
lower === "wie läuft's" ||
lower.startsWith("moin") ||
lower.startsWith("moinsen") ||
lower.startsWith("hey") ||
lower.startsWith("hi")
) {
const greetings = [
"Hey. Schön, dass du da bist. Wollen wir heute eher deine Richtung sortieren, passende Jobs finden oder direkt an deiner Bewerbung arbeiten?",
"Moin. Schön von dir zu hören. Womit soll ich dir heute helfen — Richtung, Jobs oder Bewerbung?",
"Hey. Alles gut. Sollen wir locker starten oder direkt in deine Jobsuche reingehen?",
"Schön, dass du da bist. Willst du heute eher Klarheit über deine Richtung oder direkt passende Jobs sehen?",
"Moin. Lass uns da weitermachen, wo es für dich gerade am meisten Sinn ergibt — Orientierung, Jobs oder Bewerbung?",
];

return greetings[Math.floor(Math.random() * greetings.length)];
}

if (
lower.includes("danke") ||
lower.includes("thanks") ||
lower.includes("thank you")
) {
const thanksReplies = [
"Gern. Wir können direkt weitermachen, wenn du willst.",
"Klar. Sag einfach, woran wir als Nächstes arbeiten sollen.",
"Sehr gern. Wollen wir jetzt eher deine Richtung schärfen oder direkt auf Jobs gehen?",
];

return thanksReplies[Math.floor(Math.random() * thanksReplies.length)];
}

if (
lower.includes("wie geht") ||
lower.includes("wie läuft") ||
lower.includes("was geht")
) {
const smalltalkReplies = [
"Gut — und bei dir? Wollen wir heute eher locker starten oder direkt an deiner Karriere weiterarbeiten?",
"Alles gut. Und bei dir? Wenn du willst, können wir direkt deine Richtung oder Jobs weiterschärfen.",
"Ganz entspannt. Sag mir einfach, worauf du heute Lust hast — Orientierung, Jobs oder Bewerbung.",
];

return smalltalkReplies[Math.floor(Math.random() * smalltalkReplies.length)];
}

return "Ich habe dich verstanden. Sag mir einfach kurz, ob wir heute eher deine Richtung sortieren, passende Jobs finden oder direkt an deiner Bewerbung arbeiten sollen.";
}

if (
lower.includes("what is your name") ||
lower.includes("who are you") ||
lower.includes("your name")
) {
return "I’m Nina. I help you find the right job, get clearer on your direction, and work out where your strongest chances really are.";
}

if (
lower === "hello" ||
lower === "hey" ||
lower === "hi" ||
lower === "yo" ||
lower === "sup" ||
lower.startsWith("hey") ||
lower.startsWith("hi")
) {
const greetings = [
"Hey. Good to have you here. Do you want to sort out your direction, find matching jobs, or work directly on your application?",
"Hi. Nice to hear from you. What should we focus on today — direction, jobs, or application?",
"Hey. We can keep it simple — do you want clarity first, matching jobs, or direct application help?",
];

return greetings[Math.floor(Math.random() * greetings.length)];
}

if (
lower.includes("thanks") ||
lower.includes("thank you")
) {
const thanksReplies = [
"Glad to help. We can keep going whenever you want.",
"Of course. Just tell me what you want to work on next.",
"Anytime. Do you want to focus on direction, jobs, or your application now?",
];

return thanksReplies[Math.floor(Math.random() * thanksReplies.length)];
}

if (lower.includes("how are you")) {
const smalltalkReplies = [
"I’m good. And you? Want to start casually or go straight into your career direction?",
"Doing well. If you want, we can jump right into your direction, jobs, or application.",
"All good here. Tell me what you want to focus on today.",
];

return smalltalkReplies[Math.floor(Math.random() * smalltalkReplies.length)];
}

return "I understood you. Just tell me whether you want to sort out your direction, find matching jobs, or work directly on your application.";
}


function buildQuickReplies(
analysis: InterviewAnalysis,
jobsFound: boolean
): string[] {
if (jobsFound) {
return analysis.language === "de"
? [
"Warum passt Job 1 zu mir?",
"Zeig mir mehr Details",
"Mach meinen Lebenslauf passend",
"Was sind die größten Risiken?",
]
: [
"Why does job 1 fit me?",
"Show me more details",
"Tailor my resume",
"What are the biggest risks?",
];
}

if (analysis.isInterviewMode) {
return analysis.language === "de"
? [
"Ich will remote arbeiten",
"Ich habe erste Erfahrung",
"Eher kreativ als technisch",
"Ich will gute Entwicklungschancen",
]
: [
"I want remote work",
"I have some first experience",
"More creative than technical",
"I want strong growth opportunities",
];
}

return analysis.language === "de"
? [
"Führe mich durch das Interview",
"Such mir echte Jobs",
"Hilf mir beim Lebenslauf",
"Welche Richtung passt zu mir?",
]
: [
"Guide me through the interview",
"Search real jobs for me",
"Help with my resume",
"Which direction fits me?",
];
}

function buildJobDetailPayload(job: JobResult | undefined, language: "de" | "en") {
if (!job) return null;

if (language === "de") {
return {
quickDecision: `${job.title} bei ${job.company} wirkt aktuell wie eine realistische und relevante Option.`,
companyOverview: `${job.company} wurde aus einer echten Jobquelle übernommen. Standort, Rolle und Link basieren auf dem gefundenen Markteintrag.`,
companyPayHint: job.salary
? `Im Suchergebnis wurde folgende Vergütung gefunden: ${job.salary}.`
: "Im Suchergebnis wurde keine klare Vergütung ausgewiesen.",
whyPicked:
job.why ||
"Dieser Job wurde ausgewählt, weil er zur erkannten Richtung und den bisherigen Signalen gut passt.",
fitReason:
job.why ||
"Die Rolle passt auf Basis der bisherigen Analyse gut zu deinem Profil.",
riskText:
job.risks?.join(" ") ||
"Die Bewerbung sollte präzise auf Rolle, Sprache und Anforderungen zugeschnitten werden.",
proText:
job.strengths?.join(" ") ||
"Der Job bietet eine gute Anschlussfähigkeit an deine Richtung.",
contraText:
job.risks?.join(" ") ||
"Ohne klare Positionierung kann die Bewerbung schnell zu allgemein wirken.",
applicationText:
job.recommendation ||
"Ich würde CV und Anschreiben klar auf diese Rolle zuschneiden.",
interviewText:
"Im Interview sollte klar werden, warum genau diese Rolle, dieses Umfeld und diese Aufgaben zu deinem Profil passen.",
suggestedPrompts: [
"Warum passt dieser Job zu mir?",
"Was sind die größten Risiken?",
"Wie sollte mein Lebenslauf aussehen?",
"Wie bereite ich mich aufs Interview vor?",
],
};
}

return {
quickDecision: `${job.title} at ${job.company} currently looks like a relevant and realistic option.`,
companyOverview: `${job.company} was taken from a real job source. Role, location and link are based on the live market entry.`,
companyPayHint: job.salary
? `The search result included this salary information: ${job.salary}.`
: "No clear salary information was shown in the search result.",
whyPicked:
job.why ||
"This job was selected because it fits the detected direction and current profile signals well.",
fitReason:
job.why || "Based on the current analysis, this role fits your profile well.",
riskText:
job.risks?.join(" ") ||
"The application should be tailored precisely to the role, language and requirements.",
proText:
job.strengths?.join(" ") ||
"This role offers strong continuity with your target direction.",
contraText:
job.risks?.join(" ") ||
"Without clear positioning, the application may feel too generic.",
applicationText:
job.recommendation ||
"I would tailor the resume and cover letter directly to this role.",
interviewText:
"In the interview, it should become clear why this specific role, environment and responsibility fit your profile.",
suggestedPrompts: [
"Why does this job fit me?",
"What are the biggest risks?",
"How should my resume look?",
"How do I prepare for the interview?",
],
};
}
function buildApplicationPayload(job: JobResult | undefined, language: "de" | "en") {
if (!job) return null;

if (language === "de") {
return {
cv: `LEBENSLAUF

Zielrolle: ${job.title}
Unternehmen: ${job.company}
Standort: ${job.location}

Kurzprofil
Motivierte, strukturierte und lernstarke Persönlichkeit mit klarer Ausrichtung auf ${job.title}. Die Bewerbung sollte direkt auf Aufgaben, Sprache und Anforderungen dieser realen Stelle ausgerichtet werden.

Warum dieser Job
${job.why || "Die Rolle wurde als starker nächster Schritt eingeordnet."}

Stärken
- ${(job.strengths || []).join("\n- ")}

Zu beachten
- ${(job.risks || []).join("\n- ")}

Empfehlung
${job.recommendation || "CV und Profil klar auf diese Stelle zuschneiden."}`,

coverLetter: `ANSCHREIBEN

Sehr geehrte Damen und Herren,

mit großem Interesse bewerbe ich mich auf die Position als ${job.title} bei ${job.company}.

Besonders angesprochen hat mich, dass ${
job.why || "die Rolle sehr gut zu meiner aktuellen Richtung passt."
}

Ich bin überzeugt, dass ich mit meiner Motivation, Lernbereitschaft und strukturierten Arbeitsweise einen starken Beitrag leisten kann. Genau deshalb möchte ich mich gezielt auf diese Position ausrichten und meine Stärken dort einbringen, wo sie echten Mehrwert schaffen.

Mit freundlichen Grüßen`,

profileSummary: `PROFILZUSAMMENFASSUNG

Starke Passung zu ${job.title} bei ${job.company}. Fokus auf Rollenfit, klare Positionierung, professionelle Kommunikation und recruiter-freundliche Darstellung.`,

interviewPrep: `INTERVIEW VORBEREITUNG

Zielrolle: ${job.title}
Unternehmen: ${job.company}

Mögliche Fragen:
- Warum passt diese Rolle zu Ihnen?
- Warum möchten Sie genau in dieses Umfeld?
- Welche Ihrer Stärken sind hier besonders relevant?
- Wie würden Sie sich schnell in diese Rolle einarbeiten?

Nina Empfehlung:
${job.recommendation || "Antworten ruhig, konkret und direkt auf die Rolle bezogen formulieren."}`,

strategy: `BEWERBUNGSSTRATEGIE

Top-Fokus:
- CV direkt auf ${job.title} zuschneiden
- Anschreiben sprachlich an ${job.company} ausrichten
- Stärken klar mit echten Aufgaben dieser Rolle verbinden
- Interviewlogik schon in der Bewerbung vorbereiten`,
};
}

return {
cv: `RESUME

Target role: ${job.title}
Company: ${job.company}
Location: ${job.location}

Profile summary
Motivated, structured and fast-learning profile with a clear direction toward ${job.title}. The application should be tailored directly to the tasks, wording and requirements of this real role.

Why this job
${job.why || "This role was identified as a strong next step."}

Strengths
- ${(job.strengths || []).join("\n- ")}

Watchouts
- ${(job.risks || []).join("\n- ")}

Recommendation
${job.recommendation || "Tailor the CV and positioning directly to this role."}`,

coverLetter: `COVER LETTER

Dear Hiring Team,

I am very interested in the ${job.title} position at ${job.company}.

What particularly attracted me is that ${
job.why || "the role aligns strongly with my current direction."
}

I am confident that my motivation, ability to learn quickly and structured way of working would allow me to contribute effectively in this position.

Kind regards`,

profileSummary: `PROFILE SUMMARY

Strong fit for ${job.title} at ${job.company}. Focus on role fit, clear positioning, professional communication and recruiter-friendly presentation.`,

interviewPrep: `INTERVIEW PREP

Target role: ${job.title}
Company: ${job.company}

Possible questions:
- Why does this role fit you?
- Why this company?
- Which strengths are most relevant here?
- How would you ramp up quickly in this role?

Nina recommendation:
${job.recommendation || "Answer calmly, concretely and directly in relation to the role."}`,

strategy: `APPLICATION STRATEGY

Top focus:
- Tailor the CV directly to ${job.title}
- Align the cover letter to ${job.company}
- Connect your strengths clearly to the actual job responsibilities
- Build interview logic already into the application`,
};
}

router.get("/health", (_req: Request, res: Response) => {
res.status(200).json({
success: true,
route: "chat",
openaiConfigured: !!getOpenAIKey(),
model: getOpenAIModel(),
});
});

router.post("/", async (req: Request, res: Response) => {
try {
const body = req.body || {};

console.log("📩 /api/chat body:", body);

const rawMessage = sanitizeText(body.message);
const rawMessages = Array.isArray(body.messages) ? body.messages : undefined;
const profile: UserProfile = body.profile || {};
const isPremium = Boolean(body.isPremium);

const latestUserMessage = getLatestUserMessage(rawMessage, rawMessages);

if (!latestUserMessage) {
return res.status(400).json({
success: false,
error: "Keine Nachricht übergeben.",
});
}

const normalizedMessages = normalizeMessages(rawMessages, latestUserMessage);
const analysis = analyzeInterviewState(
latestUserMessage,
normalizedMessages,
profile
);

const language = analysis.language;
const systemPrompt = buildSystemPrompt(language, profile.age);

let jobs: JobResult[] = [];
let usedRealJobs = false;

if (analysis.shouldSearchJobs) {
try {
const query =
analysis.extracted.desiredFields.length > 0
? `${analysis.extracted.desiredFields.join(" ")} ${
analysis.extracted.location || ""
} ${analysis.extracted.remotePreference || ""}`.trim()
: latestUserMessage;

const realJobs = await searchRealJobs(
{
query,
location: analysis.extracted.location || "",
page: 1,
isRemote: analysis.extracted.remotePreference === "remote",
},
isPremium
);

jobs = realJobs as JobResult[];
usedRealJobs = realJobs.length > 0;
} catch (jobError) {
console.error("❌ Real jobs error:", jobError);
jobs = [];
}
}

const OPENAI_API_KEY = getOpenAIKey();
const OPENAI_MODEL = getOpenAIModel();

if (!OPENAI_API_KEY) {
const fallbackReply = analysis.isInterviewMode
? buildInterviewReply(analysis)
: buildFallbackReply(latestUserMessage, language);

const prefix =
  analysis.language === "de"
    ? ["Okay,", "Alles klar,", "Verstanden,", "Gut,", "Alles gut,"]
    : ["Okay,", "Alright,", "Got it,", "Makes sense,"];

const intro = prefix[Math.floor(Math.random() * prefix.length)];

return res.status(200).json({
success: true,
reply: fallbackReply,
language,
jobs,
quickReplies: buildQuickReplies(analysis, jobs.length > 0),
interview: {
stage: analysis.stage,
isInterviewMode: analysis.isInterviewMode,
summaryTitle: analysis.summaryTitle,
summary: analysis.summary,
strengths: analysis.strengths,
directions: analysis.directions,
openQuestions: analysis.openQuestions,
nextQuestion: analysis.nextQuestion,
},
jobDetail: buildJobDetailPayload(jobs[0], language),
application: buildApplicationPayload(jobs[0], language),
premium: {
isPremium,
freeJobsVisible: 1,
totalJobsFound: jobs.length,
lockedJobs: jobs.filter((job) => job.locked).length,
},
meta: {
mode: "fallback-no-key",
usedRealJobs,
},
});
}

const openAiMessages: Array<{ role: ChatRole; content: string }> = [
{
role: "system",
content: systemPrompt,
},
...normalizedMessages.map((msg) => ({
role: msg.role,
content: msg.content,
})),
];

if (analysis.isInterviewMode) {
  openAiMessages.push({
    role: "system",
    content:
      language === "de"
        ? `
Aktueller Gesprächsstatus:

- Stage: ${analysis.stage}
- Richtung: ${analysis.directions.join(", ") || "unklar"}
- Stärken: ${analysis.strengths.join(", ") || "unklar"}
- Likes: ${analysis.extracted.likes.join(", ") || "keine"}
- Dislikes: ${analysis.extracted.dislikes.join(", ") || "keine"}

WICHTIG:

Du bist Nina.

Du gibst KEINE generischen Antworten.

Du sagst nicht:
"Das hängt von der Branche ab"
"Das kommt darauf an"
"Es gibt viele Möglichkeiten"

Du gibst stattdessen:

- klare Einschätzungen
- klare Richtung
- klare Meinung

Beispiel:
NICHT:
"Das hängt von der Branche ab"

SONDERN:
"Im klassischen Vertrieb wird es fast immer Druck geben – ich würde dich da eher rausziehen."

Regeln:

1. Reagiere konkret auf das, was der Nutzer gesagt hat
2. Ziehe Schlussfolgerungen
3. Ordne ein (X passt, Y passt nicht)
4. Stelle maximal eine Folgefrage
5. Keine Floskeln
6. Keine Chatbot-Sprache

Führe das Gespräch wie ein intelligenter Mensch, nicht wie ein Formular.
`
        : `
Current conversation state:

- Stage: ${analysis.stage}
- Direction: ${analysis.directions.join(", ") || "unclear"}
- Strengths: ${analysis.strengths.join(", ") || "unclear"}
- Likes: ${analysis.extracted.likes.join(", ") || "none"}
- Dislikes: ${analysis.extracted.dislikes.join(", ") || "none"}

IMPORTANT:

You are Nina.

You do NOT give generic answers.

Do not say:
"It depends"
"There are many possibilities"
"That depends on the industry"

Instead give:
- clear judgments
- clear direction
- real opinion

Example:
"In classic sales there will almost always be pressure — I’d pull you out of that."

Rules:
1. React specifically to what the user said
2. Draw conclusions
3. Classify clearly
4. Ask ONE follow-up question max
5. No generic filler

Act like a smart human, not a chatbot.
`,
  });
}

if (jobs.length > 0) {
openAiMessages.push({
role: "system",
content:
language === "de"
? `Es wurden bereits echte Jobs gefunden.
Nutze sie nicht als erfundene Fakten, sondern als reale Suchtreffer.
Priorisiere sie intelligent, erkläre kurz warum sie passen und bleibe ehrlich bei Unsicherheiten.`
: `Real jobs have already been found.
Treat them as real search results, not invented facts.
Prioritize them intelligently, explain briefly why they fit, and stay honest about uncertainty.`,
});
}

try {
const openai = getOpenAIClient();

const completion = await openai.chat.completions.create({
model: OPENAI_MODEL,
temperature: 0.75,
messages: openAiMessages,
});

let reply = completion.choices?.[0]?.message?.content?.trim();

if (analysis.isInterviewMode) {
  
  reply = buildInterviewReply(analysis);
}

if (!reply) {
  reply = analysis.isInterviewMode
    ? buildInterviewReply(analysis)
    : buildFallbackReply(latestUserMessage, language);
}

return res.status(200).json({
success: true,
reply,
language,
jobs,
quickReplies: buildQuickReplies(analysis, jobs.length > 0),
interview: {
stage: analysis.stage,
isInterviewMode: analysis.isInterviewMode,
summaryTitle: analysis.summaryTitle,
summary: analysis.summary,
strengths: analysis.strengths,
directions: analysis.directions,
openQuestions: analysis.openQuestions,
nextQuestion: analysis.nextQuestion,
},
jobDetail: buildJobDetailPayload(jobs[0], language),
application: buildApplicationPayload(jobs[0], language),
premium: {
isPremium,
freeJobsVisible: 1,
totalJobsFound: jobs.length,
lockedJobs: jobs.filter((job) => job.locked).length,
},
meta: {
model: OPENAI_MODEL,
mode: "openai",
usedRealJobs,
},
});
} catch (openAiError: any) {
console.error("❌ OpenAI error:", openAiError?.message || openAiError);

const fallbackReply = analysis.isInterviewMode
? buildInterviewReply(analysis)
: buildFallbackReply(latestUserMessage, language);

return res.status(200).json({
success: true,
reply: fallbackReply,
language,
jobs,
quickReplies: buildQuickReplies(analysis, jobs.length > 0),
interview: {
stage: analysis.stage,
isInterviewMode: analysis.isInterviewMode,
summaryTitle: analysis.summaryTitle,
summary: analysis.summary,
strengths: analysis.strengths,
directions: analysis.directions,
openQuestions: analysis.openQuestions,
nextQuestion: analysis.nextQuestion,
},
jobDetail: buildJobDetailPayload(jobs[0], language),
application: buildApplicationPayload(jobs[0], language),
premium: {
isPremium,
freeJobsVisible: 1,
totalJobsFound: jobs.length,
lockedJobs: jobs.filter((job) => job.locked).length,
},
meta: {
model: OPENAI_MODEL,
mode: "fallback-openai-error",
error: openAiError?.message || "unknown",
usedRealJobs,
},
});
}
} catch (error: any) {
console.error("Chat route error:", error);

const message =
typeof error?.message === "string"
? error.message
: "Unbekannter Serverfehler";

return res.status(500).json({
success: false,
error: "Fehler in /api/chat",
message,
});
}
});

router.post("/jobs", async (req: Request, res: Response) => {
try {
const body = req.body || {};
const query = sanitizeText(body.query || body.message || "");
const isPremium = Boolean(body.isPremium);
const language: "de" | "en" = body.language === "en" ? "en" : "de";

if (!query) {
return res.status(400).json({
success: false,
error: language === "de" ? "Suchanfrage fehlt." : "Query is missing.",
});
}

const jobs = (await searchRealJobs(
{
query,
location: sanitizeText(body.location || ""),
page: 1,
isRemote: false,
},
isPremium
)) as JobResult[];

return res.status(200).json({
success: true,
jobs,
premium: {
isPremium,
freeJobsVisible: 1,
totalJobsFound: jobs.length,
lockedJobs: jobs.filter((job) => job.locked).length,
},
});
} catch (error: any) {
console.error("Jobs route error:", error);

return res.status(500).json({
success: false,
error: "Fehler beim Laden der Jobs.",
message: error?.message || "unknown",
});
}
});

export default router;
