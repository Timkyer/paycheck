import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { sendChatMessage, searchJobs } from "../api/api";
import { useAuth } from "../context/AuthContext";
import NinaCoreMini from "../components/chat/NovaCoreMini";


type Message = {
id: string;
role: "assistant" | "user";
text: string;
};

type AnalysisState = {
title: string;
fitScore: number;
summary: string;
profileStage: string;
strengths: string[];
directions: string[];
skillGaps: string[];
nextQuestions: string[];
};

type RecentChat = {
id: string;
title: string;
subtitle: string;
time: string;
};

type JobPreview = {
  id: string;
  title: string;
  company: string;
  meta: string;
  match: string;
  why: string;
  strengths: string[];
  risks: string[];
  recommendation: string;
  url?: string;
  website?: string;
  contactMail?: string;
  location?: string;
};

type ApplicationDoc = {
id: string;
title: string;
eyebrow: string;
content: string;
};

type AIJobDetail = {
  quickDecision?: string;
  companyOverview?: string;
  companyPayHint?: string;
  whyPicked?: string;
  fitReason?: string;
  riskText?: string;
  proText?: string;
  contraText?: string;
  applicationText?: string;
  interviewText?: string;
  suggestedPrompts?: string[];
};

type AIApplicationData = {
  cv?: string;
  coverLetter?: string;
  profileSummary?: string;
  interviewPrep?: string;
  strategy?: string;
};

type AIResponseData = {
  quickReplies: string[];
  jobs: JobPreview[];
  jobDetail: any;
  application: any;

  interview?: {
    stage: string;
    isInterviewMode: boolean;
    summaryTitle: string;
    summary: string;
    strengths: string[];
    directions: string[];
    openQuestions: string[];
    nextQuestion?: string;
  };

  meta?: {
    usedRealJobs?: boolean;
    mode?: string;
  };
};

const initialAnalysis: AnalysisState = {
title: "Richtung wird erkannt",
fitScore: 24,
summary:
"Nina sammelt erste Signale aus deinem Input und beginnt daraus eine Richtung und ein Profilbild abzuleiten.",
profileStage: "Erstkontakt",
strengths: ["Motiviert"],
directions: ["Orientierung", "Erstgespräch"],
skillGaps: ["Ziel genauer formulieren"],
nextQuestions: [
"Was ist dein Zieljob?",
"Was interessiert dich beruflich am meisten?",
],
};

export default function ChatPage() {
const navigate = useNavigate();
const { user } = useAuth();
const isPremium = !!user?.isPremium;


const [messages, setMessages] = useState<Message[]>([]);

const [input, setInput] = useState("");
const [typing, setTyping] = useState(false);
const [hasSeenNinaBefore, setHasSeenNinaBefore] = useState(false);

const [liveStage, setLiveStage] = useState<
"idle" | "input" | "analysis" | "matching" | "application" | "ready"
>("idle");

const [showJobPanel, setShowJobPanel] = useState(false);
const [currentJobIndex, setCurrentJobIndex] = useState(0);
const [selectedDocId, setSelectedDocId] = useState("cv");
const [liveAnalysisStep, setLiveAnalysisStep] = useState(0);
const [livePulseValue, setLivePulseValue] = useState(22);
const [thinkingIndex, setThinkingIndex] = useState(0);
const [aiData, setAiData] = useState<AIResponseData | null>(null);

const endRef = useRef<HTMLDivElement | null>(null);
const textareaRef = useRef<HTMLTextAreaElement | null>(null);

const thinkingSteps = [
"Nina liest deinen Input und erkennt erste Signale ...",
"Nina analysiert gerade Richtung, Rolle und Motivation ...",
"Nina ordnet deine Stärken und offenen Lücken ein ...",
"Nina vergleicht passende Jobs mit deinem Profil ...",
"Nina prüft, welche Bewerbung dir die beste Chance gibt ...",
"Nina formuliert gerade die stärkste nächste Antwort ...",
];

const recentChats: RecentChat[] = [
{
id: "r1",
title: "Erstes Karrieregespräch",
subtitle: "Ziele und Richtung",
time: "Heute",
},
{
id: "r2",
title: "Marketing Fokus",
subtitle: "Rollen und Chancen",
time: "Gestern",
},
{
id: "r3",
title: "Remote Jobs",
subtitle: "Flexibles Arbeiten",
time: "Diese Woche",
},
{
id: "r4",
title: "Profil aufbauen",
subtitle: "Stärken und Lücken",
time: "Zuletzt",
},
];

const fallbackQuickReplies = [
  "Ich suche Marketing Jobs in Berlin",
  "Ich will Remote arbeiten",
  "Ich interessiere mich für UX/UI Design",
  "Ich habe erste Erfahrung im Vertrieb",
];

const quickReplies =
  aiData?.quickReplies && aiData.quickReplies.length > 0
    ? aiData.quickReplies
    : fallbackQuickReplies;

const conversationText = useMemo(
() => messages.map((m) => m.text).join(" "),
[messages]
);

const activeAnalysis = useMemo(
() => buildAnalysis(input.trim() ? input : conversationText),
[input, conversationText]
);

const profileProgress = useMemo(() => {
const userCount = messages.filter((m) => m.role === "user").length;
const inputBoost = Math.min(12, Math.floor(input.trim().length / 15));
return Math.min(94, 22 + userCount * 11 + inputBoost);
}, [messages, input]);

const liveJobMatches = useMemo<JobPreview[]>(() => {
const lower = (input || conversationText).toLowerCase();


if (
lower.includes("marketing") ||
lower.includes("content") ||
lower.includes("brand") ||
lower.includes("social media")
) {
return [
{
id: "m1",
title: "Junior Marketing Manager",
company: "Nina Growth Studio",
meta: "Berlin · Vollzeit",
match: "96%",
why: "Dein Profil zeigt starke Signale in Kommunikation, Content und kreativer Markenarbeit. Dieser Job passt besonders gut, weil er Wachstum, operative Umsetzung und klare Entwicklung verbindet.",
strengths: [
"Sehr hoher Fit zu Kommunikation und Content",
"Gute Einstiegschance mit Entwicklungspotenzial",
"Passende Mischung aus Strategie und Umsetzung",
],
risks: [
"Wettbewerb vermutlich hoch",
"Je nach Firma werden erste Tool-Kenntnisse erwartet",
],
recommendation:
"Sehr starke Bewerbungschance, wenn Lebenslauf und Anschreiben klar auf Content, Kommunikation und Motivation ausgerichtet werden.",
},
{
id: "m2",
title: "Content Marketing Associate",
company: "BrandForge",
meta: "Remote · Hybrid",
match: "92%",
why: "Dieser Job ist gut für dich, wenn du textstark, kreativ und strukturiert bist. Besonders relevant ist der Fit zu Content-Produktion und digitaler Kommunikation.",
strengths: [
"Starker Fit zu kreativer Arbeit",
"Remote/Hybrid bringt Flexibilität",
"Gute Rolle für Profilaufbau",
],
risks: [
"Content-Portfolio könnte erwartet werden",
"Messbare Ergebnisse aus Projekten wären hilfreich",
],
recommendation:
"Sehr sinnvoll, wenn Nina dir direkt eine starke Profilzusammenfassung und ein sauberes Anschreiben erstellt.",
},
{
id: "m3",
title: "Performance Marketing Specialist",
company: "ScaleLab Media",
meta: "Hamburg · Hybrid",
match: "89%",
why: "Diese Rolle passt dann, wenn du analytischer arbeiten willst und Marketing stärker datengetrieben angehen möchtest.",
strengths: [
"Spannende Entwicklungsmöglichkeit",
"Wachstumsorientiertes Umfeld",
"Guter nächster Schritt bei digitalem Fokus",
],
risks: [
"Mehr Zahlen- und Tool-Fokus",
"Eventuell stärkere Vorerfahrung nötig",
],
recommendation:
"Gut, aber die Bewerbung sollte stärker auf Lernbereitschaft, Performance-Interesse und konkrete Tools eingehen.",
},
];
}

if (
lower.includes("developer") ||
lower.includes("frontend") ||
lower.includes("backend") ||
lower.includes("react") ||
lower.includes("software")
) {
return [
{
id: "t1",
title: "Frontend Developer",
company: "CodeSpring",
meta: "Remote · Vollzeit",
match: "97%",
why: "Nina erkennt starke technische Signale und eine klare Tendenz zu Frontend und produktnahem Bauen. Dieser Job ist besonders passend, wenn du sauber, modern und strukturiert entwickeln willst.",
strengths: [
"Sehr hoher Fit zu Frontend/React",
"Remote erhöht Attraktivität",
"Produktnahes Arbeiten mit klarer Richtung",
],
risks: [
"Tech Stack muss im CV klar sein",
"Projekte oder Portfolio sind wichtig",
],
recommendation:
"Sehr starke Chance, wenn Nina deinen Lebenslauf sauber auf Stack, Projekte und praktische Erfahrung zuschneidet.",
},
{
id: "t2",
title: "React Engineer",
company: "Blue Orbit Systems",
meta: "Berlin · Hybrid",
match: "94%",
why: "Gute Passung zu moderner UI-Entwicklung, komponentenbasiertem Denken und produktnaher Umsetzung.",
strengths: [
"Direkter React-Fit",
"Moderne Rolle mit Tech-Fokus",
"Gute Sichtbarkeit im Bewerbungsprozess",
],
risks: [
"Codebeispiele könnten verlangt werden",
"Höhere Qualitätsansprüche im Interview",
],
recommendation:
"Sehr guter Zieljob, wenn Nina dir zusätzlich Projektbeschreibungen und ein sauberes Tech-Profil vorbereitet.",
},
{
id: "t3",
title: "Junior Software Engineer",
company: "ByteCore",
meta: "München · Vollzeit",
match: "90%",
why: "Passt gut, wenn du noch am Anfang bist, aber klares technisches Potenzial und Lernbereitschaft mitbringst.",
strengths: [
"Gute Einstiegsrolle",
"Entwicklungspotenzial",
"Passend für strukturiertes Wachstum",
],
risks: [
"Breiteres technisches Spektrum nötig",
"Weniger Fokus auf reines Frontend",
],
recommendation:
"Sehr sinnvoll, wenn Nina deinen Werdegang sauber strukturiert und Lernfortschritte sichtbar macht.",
},
];
}

if (
lower.includes("design") ||
lower.includes("ux") ||
lower.includes("ui") ||
lower.includes("creative")
) {
return [
{
id: "d1",
title: "UX/UI Designer",
company: "PixelNina",
meta: "Remote · Vollzeit",
match: "95%",
why: "Nina erkennt starke kreative und visuelle Signale. Dieser Job passt besonders gut, wenn du Nutzererlebnis, Interfaces und digitale Gestaltung verbinden willst.",
strengths: [
"Hoher kreativer Fit",
"Sehr gute Anschlussfähigkeit an UX/UI",
"Remote macht die Rolle attraktiv",
],
risks: [
"Portfolio wahrscheinlich entscheidend",
"Designsysteme und Cases könnten erwartet werden",
],
recommendation:
"Sehr starke Option, wenn Nina dein Portfolio, deine Stärken und deinen gestalterischen Fokus sauber formuliert.",
},
{
id: "d2",
title: "Product Designer",
company: "Orbit Digital",
meta: "Berlin · Hybrid",
match: "91%",
why: "Starker Fit zu digitaler Produktarbeit, Nutzerfokus und visueller Struktur.",
strengths: [
"Produktnah und modern",
"Gute Rolle für systemisches Denken",
"Sehr gute Anschlussfähigkeit an UX",
],
risks: [
"Produktcases wichtig",
"Mehr Business-Verständnis hilfreich",
],
recommendation:
"Sehr sinnvoll, wenn Nina dir eine starke Profilzusammenfassung mit UX-Denken und Produktnähe erstellt.",
},
{
id: "d3",
title: "Visual Designer",
company: "North Creative",
meta: "Hamburg · Vollzeit",
match: "87%",
why: "Gute Option, wenn dein Schwerpunkt stärker visuell, markenbezogen und kreativ ist.",
strengths: [
"Stark für visuelle Kreativität",
"Brand- und Visual-Arbeit",
"Guter Profilaufbau im Kreativbereich",
],
risks: [
"Mehr Fokus auf reine Visual-Kompetenz",
"Weniger UX-Anteil",
],
recommendation:
"Gut geeignet, wenn du dich eher visuell positionieren möchtest und Nina dein Profil darauf zuschneidet.",
},
];
}

if (
lower.includes("sales") ||
lower.includes("vertrieb") ||
lower.includes("business development") ||
lower.includes("kunden")
) {
return [
{
id: "s1",
title: "Sales Manager",
company: "Elevate Commerce",
meta: "Karlsruhe · Vollzeit",
match: "94%",
why: "Dieser Job passt gut, weil deine Richtung stark auf Kommunikation, Zielorientierung und Kundenkontakt hindeutet.",
strengths: [
"Hoher kommunikativer Fit",
"Klare Vertriebsnähe",
"Gute Karriere- und Provisionschance",
],
risks: [
"Ergebnisdruck kann hoch sein",
"Kundenerfahrung sollte klar dargestellt werden",
],
recommendation:
"Starke Chance, wenn Nina deine Erfahrung, Gesprächsstärke und Ergebnisorientierung klar im Lebenslauf formuliert.",
},
{
id: "s2",
title: "Business Development Associate",
company: "GrowthPort",
meta: "Hybrid · Deutschland",
match: "90%",
why: "Sehr passend für kommunikative Menschen, die Wachstum, Beziehungen und neue Chancen mögen.",
strengths: [
"Gute BD-Passung",
"Strategischer als klassischer Sales",
"Starker Aufbaujob",
],
risks: [
"Mehr Eigeninitiative nötig",
"Branchenfokus könnte wichtig sein",
],
recommendation:
"Sehr sinnvoll, wenn Nina deine Motivation und deinen Wachstumsfokus klar ins Anschreiben bringt.",
},
{
id: "s3",
title: "Account Executive",
company: "DealCraft",
meta: "Remote · Hybrid",
match: "86%",
why: "Gute Option bei vertriebsnaher Ausrichtung, wenn du stärker in Abschlüsse und Verantwortung wachsen willst.",
strengths: [
"Klare Sales-Entwicklung",
"Remote-Flexibilität",
"Gute Sichtbarkeit im Team",
],
risks: [
"Mehr Closing-Erfahrung hilfreich",
"Verkaufsdruck höher",
],
recommendation:
"Gut geeignet, wenn Nina dir eine saubere Erfolgsgeschichte aus bisheriger Erfahrung baut.",
},
];
}

return [
{
id: "g1",
title: "Customer Success Manager",
company: "CloudAxis",
meta: "Remote · Vollzeit",
match: "89%",
why: "Passt gut zu kommunikativer Stärke, strukturierter Arbeitsweise und enger Zusammenarbeit mit Menschen.",
strengths: [
"Gute Kommunikationspassung",
"Stabiler Einstiegs- oder Entwicklungspfad",
"Nutzer- und kundennahe Rolle",
],
risks: [
"Mehr Support-/Kundenfokus",
"Eventuell weniger spezialisiert",
],
recommendation:
"Sinnvoll, wenn Nina deine Stärke in Kommunikation, Zuverlässigkeit und Struktur sauber hervorhebt.",
},
{
id: "g2",
title: "Operations Associate",
company: "NextPath",
meta: "Deutschland · Vollzeit",
match: "86%",
why: "Eine gute Grundlage für strukturierte Rollen mit Verantwortung, Organisation und Wachstum.",
strengths: [
"Starker Strukturfit",
"Gute Lernumgebung",
"Breiter operativer Einblick",
],
risks: [
"Weniger spezialisierte Rolle",
"Karriereziel sollte klar bleiben",
],
recommendation:
"Gut geeignet, wenn Nina dein Profil klar und sauber auf Zuverlässigkeit und Organisation ausrichtet.",
},
{
id: "g3",
title: "Projektassistenz",
company: "BrightWorks",
meta: "Hybrid · Karlsruhe",
match: "84%",
why: "Solide Option für Orientierung, Verantwortung und einen klaren Einstieg in strukturierte Arbeit.",
strengths: [
"Gute Basisrolle",
"Sinnvoll für erste Verantwortung",
"Saubere Entwicklungsmöglichkeit",
],
risks: [
"Etwas allgemeiner",
"Weniger starker Spezialisierungsfit",
],
recommendation:
"Gut als pragmatischer nächster Schritt, wenn Nina die Bewerbung präzise auf Motivation und Zuverlässigkeit ausrichtet.",
},
];
}, [input, conversationText]);

const dynamicJobMatches = useMemo<JobPreview[]>(() => {
  if (aiData?.jobs && aiData.jobs.length > 0) {
    return aiData.jobs;
  }
  return liveJobMatches;
}, [aiData, liveJobMatches]);

const effectiveJobs: JobPreview[] =
  aiData?.meta?.usedRealJobs && aiData?.jobs?.length
    ? aiData.jobs.map((job: any) => ({
        id: job.id,
        title: job.title,
        company: job.company,
        meta:
          job.meta || [job.location, job.type].filter(Boolean).join(" · "),
        match: job.match || "Live",
        why:
          job.why ||
          "Dieser Job wurde live gefunden und von Nina als relevant eingeordnet.",
        strengths: job.strengths || ["Echter Job", "Direkter Link verfügbar"],
        risks: job.risks || ["Details hängen von der Quelle ab"],
        recommendation:
          job.recommendation ||
          "Nina empfiehlt, die Stelle genauer zu prüfen und die Bewerbung darauf auszurichten.",
      }))
    : [];

const visibleJob = effectiveJobs[currentJobIndex] || null;
const safeJobTitle = visibleJob?.title || "Noch kein aktiver Job";
const safeJobCompany = visibleJob?.company || "Noch kein Unternehmen";
const safeJobMeta = visibleJob?.meta || "Noch keine Jobdetails";
const safeJobWhy =
  visibleJob?.why || "Sobald Nina einen echten passenden Job gefunden hat, wird hier die Begründung angezeigt.";
const safeJobRecommendation =
  visibleJob?.recommendation ||
  "Sobald ein passender Job gefunden wurde, richtet Nina die Bewerbung direkt darauf aus.";
const visibleJobLocked = !isPremium && currentJobIndex > 0;

const applicationDocs = useMemo<ApplicationDoc[]>(() => {
const fullName = user?.firstName
? `${user.firstName} ${user?.lastName || ""}`.trim()
: "Max Mustermann";

return [
{
id: "cv",
eyebrow: "LEBENSLAUF",
title: "Optimierter CV",
content: `${fullName}

Kurzprofil
Motivierte, lernbereite und strukturierte Persönlichkeit mit wachsendem Profil in ${activeAnalysis.directions
.slice(0, 2)
.join(" / ")}. Starke Signale in ${activeAnalysis.strengths
.slice(0, 3)
.join(", ")}.

Stärken
- ${activeAnalysis.strengths.join("\n- ")}

Relevante Richtungen
- ${activeAnalysis.directions.join("\n- ")}

Berufliche Ausrichtung
Ich suche eine Position, in der ich Verantwortung übernehmen, mich fachlich weiterentwickeln und einen klaren Mehrwert für das Unternehmen leisten kann.

Hinweis
Nina kann diesen Lebenslauf noch stärker auf einen konkreten Job zuschneiden.`,
},
{
id: "cover",
eyebrow: "ANSCHREIBEN",
title: "Bewerbungsanschreiben",
content: `Sehr geehrte Damen und Herren,

mit großem Interesse bewerbe ich mich auf die Position als ${
visibleJob?.title
} bei ${visibleJob?.company}.

Die Rolle passt besonders gut zu meinem aktuellen Profil, da ich starke Signale in ${activeAnalysis.directions
.slice(0, 3)
.join(", ")} mitbringe und meine Stärken in ${activeAnalysis.strengths
.slice(0, 3)
.join(", ")} liegen.

Besonders angesprochen hat mich an der Position, dass ${visibleJob?.why}

Ich möchte mich in einem Umfeld weiterentwickeln, das Leistung, Lernbereitschaft und klare Entwicklungsmöglichkeiten verbindet. Genau darin sehe ich bei Ihrer Position eine starke Passung.

Ich freue mich sehr über die Möglichkeit, mich persönlich vorzustellen.

Mit freundlichen Grüßen
${fullName}`,
},
{
id: "profile",
eyebrow: "PROFIL",
title: "Profilzusammenfassung",
content: `Nina Profilbild

Aktueller Status: ${activeAnalysis.profileStage}
Karriere Fit: ${activeAnalysis.fitScore}%

Wichtigste Richtungen
${activeAnalysis.directions.map((item) => `- ${item}`).join("\n")}

Stärkste Signale
${activeAnalysis.strengths.map((item) => `- ${item}`).join("\n")}

Offene Lücken
${activeAnalysis.skillGaps.map((item) => `- ${item}`).join("\n")}

Empfehlung
Nina sollte Lebenslauf, Anschreiben und Bewerbungsstrategie direkt auf ${visibleJob?.title} ausrichten, um die Erfolgsquote im Bewerbungsprozess zu erhöhen.`,
},
{
id: "prep",
eyebrow: "INTERVIEW",
title: "Interview Vorbereitung",
content: `Vorbereitung für ${visibleJob?.title} bei ${visibleJob?.company}

Mögliche Fragen
- Warum passt dieser Job zu Ihnen?
- Welche bisherigen Erfahrungen sind besonders relevant?
- Was motiviert Sie an dieser Rolle?
- Wo sehen Sie Ihre Stärken im Team?
- Wie gehen Sie mit Herausforderungen um?

Nina Empfehlung
- Lebenslauf exakt auf die Rolle zuschneiden
- Anschreiben auf Motivation und Fit fokussieren
- Frühere Erfahrung in klaren, einfachen Erfolgsbeispielen formulieren
- Schwächen nicht verstecken, sondern als Entwicklungsfelder darstellen`,
},
];
}, [activeAnalysis, user, visibleJob]);

const selectedDoc =
applicationDocs.find((doc) => doc.id === selectedDocId) || applicationDocs[0];

useEffect(() => {
endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
}, [messages, typing]);

useEffect(() => {
  setCurrentJobIndex(0);
}, [dynamicJobMatches]);

useEffect(() => {
  const hasUserMessage = messages.some((m) => m.role === "user");

  if (!hasUserMessage) {
    setLiveStage("idle");
    return;
  }

  if (typing) {
    setLiveStage("analysis");
  } else {
    setLiveStage("ready");
  }

}, [typing, messages]);


useEffect(() => {
const userCount = messages.filter((m) => m.role === "user").length;
if (userCount === 0) {
setLiveAnalysisStep(0);
setLivePulseValue(profileProgress);
return;
}

setLiveAnalysisStep(1);
setLivePulseValue(Math.max(28, profileProgress - 10));

const t1 = setTimeout(() => {
setLiveAnalysisStep(2);
setLivePulseValue(Math.max(44, profileProgress - 3));
}, 700);

const t2 = setTimeout(() => {
setLiveAnalysisStep(3);
setLivePulseValue(Math.max(58, profileProgress + 1));
}, 1500);

const t3 = setTimeout(() => {
setLiveAnalysisStep(4);
setLivePulseValue(Math.min(96, profileProgress + 7));
}, 2400);

return () => {
clearTimeout(t1);
clearTimeout(t2);
clearTimeout(t3);
};
}, [messages, profileProgress]);

useEffect(() => {
if (!typing) {
setThinkingIndex(0);
return;
}

const interval = setInterval(() => {
setThinkingIndex((prev) => (prev + 1) % thinkingSteps.length);
}, 1100);

return () => clearInterval(interval);
}, [typing]);

useEffect(() => {
const el = textareaRef.current;
if (!el) return;
el.style.height = "0px";
el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
}, [input]);

useEffect(() => {
  const seen = localStorage.getItem("nina_seen_before");

  if (seen === "true") {
    setHasSeenNinaBefore(true);
  } else {
    localStorage.setItem("nina_seen_before", "true");
    setHasSeenNinaBefore(false);
  }
}, []);

useEffect(() => {
  const firstMessage: Message = {
    id: "1",
    role: "assistant",
    text: hasSeenNinaBefore
      ? `Schön, dich wiederzusehen${user?.firstName ? `, ${user.firstName}` : ""}.

Lass uns da weitermachen, wo wir aufgehört haben.

Woran willst du heute arbeiten — eher Richtung, passende Jobs oder deine nächsten besten Chancen?`
      : `Hallo${user?.firstName ? ` ${user.firstName}` : ""}, ich bin Nina.

Jetzt lernen wir uns erstmal richtig kennen.

Erzähl mir kurz, wie deine bisherigen Erfahrungen waren — was dir daran gefallen hat und was eher nicht.

Dann finden wir gemeinsam heraus, wo deine stärksten Chancen wirklich liegen.`,
  };

  setMessages([firstMessage]);
}, [hasSeenNinaBefore, user?.firstName]);

async function handleSend(customText?: string) {
  const value = (customText ?? input).trim();
  if (!value || typing) return;

  const userMessage: Message = {
    id: crypto.randomUUID(),
    role: "user",
    text: value,
  };

  setMessages((prev) => [...prev, userMessage]);
  setInput("");
  setTyping(true);
  setShowJobPanel(false);

  try {
    const historyForApi = [...messages, userMessage].map((m) => ({
  role: m.role,
  content: m.text,
}));

const data = await sendChatMessage(value, {
  messages: historyForApi,
  isPremium,
  profile: {
    location: user?.city || "",
    language: "de",
  },
});

    let realJobs: any[] = [];

    if (
      value.toLowerCase().includes("job") ||
      value.toLowerCase().includes("jobs") ||
      value.toLowerCase().includes("stelle") ||
      value.toLowerCase().includes("stellen") ||
      value.toLowerCase().includes("jobsuche") ||
      value.toLowerCase().includes("such") ||
      value.toLowerCase().includes("find")
    ) {
      try {
        const jobRes = await searchJobs(value);
        realJobs = jobRes.jobs || [];
      } catch (jobError) {
        console.error("Job search error:", jobError);
      }
    }

   setAiData({
  quickReplies: data.quickReplies || [],
  jobs: data.jobs || [],
  jobDetail: data.jobDetail || null,
  application: data.application || null,
  interview: data.interview || null,
  meta: data.meta || null,
});

    const reply: Message = {
      id: crypto.randomUUID(),
      role: "assistant",
      text:
        data.reply ||
        "Ich habe deine Nachricht verstanden, aber gerade keine Antwort erhalten.",
    };

    setMessages((prev) => [...prev, reply]);

    if (data.meta?.usedRealJobs && data.jobs && data.jobs.length > 0) {
  setShowJobPanel(true);
  setCurrentJobIndex(0);
} else {
  setShowJobPanel(false);
}
  } catch {
    const errorReply: Message = {
      id: crypto.randomUUID(),
      role: "assistant",
      text: "Es gab gerade ein Problem mit der Verbindung. Bitte versuche es gleich nochmal.",
    };

    setMessages((prev) => [...prev, errorReply]);
  } finally {
    setTyping(false);
  }
}

function handleNextJob() {
  const nextIndex = Math.min(effectiveJobs.length - 1, currentJobIndex + 1);
  setCurrentJobIndex(nextIndex);
}

function handlePrevJob() {
const prevIndex = Math.max(0, currentJobIndex - 1);
setCurrentJobIndex(prevIndex);
}

async function handleCopyDoc() {
try {
await navigator.clipboard.writeText(selectedDoc.content);
} catch {
//
}
}

function handleOpenApplicationHub(job?: JobPreview, docId?: string) {
  navigate("/application-hub", {
    state: {
      activeJob: job || visibleJob,
      selectedDocId: docId || selectedDocId,
      analysis: activeAnalysis,
      docs: applicationDocs,
      aiApplication: aiData?.application || null,
    },
  });
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<section style={hero}>
<div style={heroCoreWrap}>
<ChatNovaCoreMini size={112} />
</div>

<div style={heroTextWrap}>
<div style={heroEyebrow}>
<span style={heroEyebrowDot} />
NINA SESSION
</div>

<h1 style={heroTitle}>
  {hasSeenNinaBefore
    ? "Schön, dich wiederzusehen."
    : "Jetzt lernen wir uns endlich mal kennen."}
</h1>

<p style={heroSubtitle}>
  {hasSeenNinaBefore
    ? "Lass uns da weitermachen, wo wir aufgehört haben — klarer, gezielter und mit deutlich besseren Entscheidungen."
    : "Erzähl mir, wie du bisher gearbeitet hast, was dir daran gefallen hat und was nicht — dann finden wir gemeinsam heraus, wo deine stärksten Chancen wirklich liegen."}
</p>
</div>
</section>

<section style={workspace}>
<aside style={leftSidebar}>
<div style={sidebarCard}>
<div style={sidebarEyebrow}>RECENT</div>
<div style={sidebarTitle}>Letzte Gespräche</div>
<div style={sidebarText}>
Setze frühere Sessions fort oder starte direkt eine neue Richtung.
</div>

<div style={recentList}>
{recentChats.map((chat) => (
<button
key={chat.id}
type="button"
style={recentItem}
onClick={() => navigate("/chat")}
>
<div style={recentTopRow}>
<div style={recentTitle}>{chat.title}</div>
<div style={recentTime}>{chat.time}</div>
</div>
<div style={recentSubtitle}>{chat.subtitle}</div>
</button>
))}
</div>
</div>

<button
type="button"
onClick={() => setShowJobPanel((prev) => !prev)}
style={showJobsButton}
>
<span style={showJobsButtonDot} />
Zeig mir Jobs an
</button>

<div style={sidebarCard}>
  <div style={sidebarEyebrow}>APPLICATION HUB</div>
  <div style={sidebarTitle}>Bewerbung bereit</div>

  <div style={sidebarText}>
    Nina hat deine Bewerbung vorbereitet. Öffne einzelne Bereiche oder geh direkt in den Application Hub.
  </div>

  <div style={applicationHubGrid}>
    <button
      type="button"
      style={applicationHubTile}
      onClick={() => navigate("/application-hub")}
    >
      <div style={applicationHubTileEyebrow}>01 · LEBENSLAUF</div>
      <div style={applicationHubTileTitle}>Optimierter CV</div>
    </button>

    <button
      type="button"
      style={applicationHubTile}
      onClick={() => navigate("/application-hub")}
    >
      <div style={applicationHubTileEyebrow}>02 · ANSCHREIBEN</div>
      <div style={applicationHubTileTitle}>Bewerbungsanschreiben</div>
    </button>

    <button
      type="button"
      style={applicationHubTile}
      onClick={() => navigate("/application-hub")}
    >
      <div style={applicationHubTileEyebrow}>03 · PROFIL</div>
      <div style={applicationHubTileTitle}>Profilzusammenfassung</div>
    </button>

    <button
      type="button"
      style={applicationHubTile}
      onClick={() => navigate("/application-hub")}
    >
      <div style={applicationHubTileEyebrow}>04 · INTERVIEW</div>
      <div style={applicationHubTileTitle}>Interview Vorbereitung</div>
    </button>

    <button
      type="button"
      style={applicationHubTile}
      onClick={() => navigate("/application-hub")}
    >
      <div style={applicationHubTileEyebrow}>05 · BEWERBUNG</div>
      <div style={applicationHubTileTitle}>Komplette Bewerbung</div>
    </button>
  </div>

  <button
    type="button"
    style={openApplicationHubButton}
    onClick={() => navigate("/application-hub")}
  >
    Application Hub betreten
  </button>
</div>

<div style={sidebarCard}>
<div style={sidebarEyebrow}>ACCOUNT</div>
<div style={sidebarTitle}>Dein Zugriff</div>

<div style={accessRow}>
<span style={accessLabel}>Plan</span>
<span style={accessValue}>{isPremium ? "Premium" : "Free"}</span>
</div>

<div style={accessRow}>
<span style={accessLabel}>Profil</span>
<span style={accessValue}>
{user?.firstName
? `${user.firstName} ${user.lastName || ""}`.trim()
: "Nutzer"}
</span>
</div>

<div style={accessRow}>
<span style={accessLabel}>Ort</span>
<span style={accessValue}>{user?.city || "Nicht gesetzt"}</span>
</div>

{!isPremium ? (
<button
type="button"
style={sidebarButton}
onClick={() => navigate("/premium")}
>
Premium freischalten
</button>
) : (
<button
type="button"
style={sidebarButtonAlt}
onClick={() => navigate("/profile")}
>
Profil öffnen
</button>
)}
</div>
</aside>

<div style={chatShell}>
<div style={chatShellGlow} />

<div style={chatHeader}>
<div style={chatHeaderLeft}>
<div style={chatCoreMiniWrap}>
<ChatNovaCoreMini size={34} />
</div>

<div>
<div style={chatTitle}>Nina</div>
<div style={chatSubTitle}>Cognitive dialogue active</div>
</div>
</div>

<div style={headerMeta}>
<MetaPill label="Profil" value={`${profileProgress}%`} />
<MetaPill label="Status" value={typing ? "Analysiert" : "Bereit"} />
</div>
</div>
{!isPremium ? (
  <div style={premiumInlineBanner}>
    <div style={premiumInlineText}>
      Premium öffnet tiefere Analysen, mehr Job-Matches und alle
      Bewerbungsmodule vollständig.
    </div>

    <button
      type="button"
      style={premiumInlineButton}
      onClick={() => navigate("/premium")}
    >
      Premium ansehen
    </button>
  </div>
) : null}


<div style={messagesScroller}>
<div style={messagesColumn}>
{messages.map((message, index) => (
<div key={message.id}>
<MessageBubble role={message.role} text={message.text} />

{message.role === "assistant" &&
index === messages.length - 1 &&
!typing ? (
<div style={miniThinkingLabel}>
{liveStage === "analysis" &&
"Nina verdichtet dein Profil ..."}
{liveStage === "matching" &&
"Nina vergleicht passende Jobs ..."}
{liveStage === "application" &&
"Nina bereitet Bewerbungsmaterial vor ..."}
{liveStage === "ready" &&
"Nina hat Chancen und Bewerbungsinhalte vorbereitet"}
</div>
) : null}

{index === 0 && messages.length === 1 ? (
<div style={quickReplyWrap}>
{quickReplies.map((reply) => (
<button
key={reply}
type="button"
style={quickReplyChip}
onClick={() => handleSend(reply)}
>
{reply}
</button>
))}
</div>
) : null}
</div>
))}

{typing && (
  <div style={novaThinkingUltra}>
    {thinkingSteps[thinkingIndex].toLowerCase()}
  </div>
)}

<div ref={endRef} />
</div>
</div>


{showJobPanel ? (
<div style={jobCarouselShell}>
<div style={jobCarouselHeader}>
<div>
<div style={jobCarouselEyebrow}>LIVE JOB MATCHES</div>
<div style={jobCarouselTitle}>
  {effectiveJobs.length > 0
    ? "Nina hat passende Chancen für dich gefunden"
    : "Nina analysiert gerade deine Richtung und filtert passende Jobs"}
</div>
</div>

{effectiveJobs.length > 0 && (
  <div style={jobCarouselCounter}>
    {currentJobIndex + 1} / {effectiveJobs.length}
  </div>
)}
</div>

<div style={jobCarouselStage}>
{effectiveJobs.length === 0 || !visibleJob ? (
<div
style={{
...jobFocusCard,
display: "grid",
placeItems: "center",
textAlign: "center",
minHeight: "300px",
gridColumn: "1 / -1",
}}
>
<div>
<div style={jobCarouselEyebrow}>NOCH KEINE JOBS</div>
<div style={{ ...jobCarouselTitle, marginBottom: "12px" }}>
Nina sucht dir echte Stellen nach dem Interview
</div>
<div style={jobSectionText}>
Aktuell ist Nina noch in der Analysephase. Sobald deine Richtung,
Erfahrung und Präferenzen klar genug sind, zeigt sie dir hier
passende echte Jobs statt Demo-Vorschläge.
</div>
</div>
</div>
) : (
<>
<button
type="button"
onClick={handlePrevJob}
style={jobArrowButton}
disabled={currentJobIndex === 0}
>
←
</button>

<div style={jobFocusCard}>
<div
style={{
filter: visibleJobLocked ? "blur(6px)" : "none",
opacity: visibleJobLocked ? 0.44 : 1,
transition: "0.25s ease",
}}
>
<div style={jobFocusTop}>
<div>
<div style={jobFocusMatch}>{visibleJob.match} Match</div>
<div style={jobFocusTitle}>{visibleJob.title}</div>
<div style={jobFocusCompany}>{visibleJob.company}</div>
</div>

<div style={jobFocusMetaPill}>{visibleJob.meta}</div>
</div>

<div style={jobDetailGrid}>
<div style={jobDetailBlock}>
<div style={jobSectionEyebrow}>
Warum Nina diesen Job stark findet
</div>
<div style={jobSectionText}>{visibleJob.why}</div>
</div>

<div style={jobDetailColumns}>
<div style={jobDetailColumn}>
<div style={jobSectionEyebrow}>Was gut passt</div>
<ul style={jobList}>
{(visibleJob.strengths || []).map((item) => (
<li key={item}>{item}</li>
))}
</ul>
</div>

<div style={jobDetailColumn}>
<div style={jobSectionEyebrow}>
Was du beachten solltest
</div>
<ul style={jobListMuted}>
{(visibleJob.risks || []).map((item) => (
<li key={item}>{item}</li>
))}
</ul>
</div>
</div>

<div style={jobRecommendationBox}>
<div style={jobSectionEyebrow}>Nina Empfehlung</div>
<div style={jobSectionText}>
{visibleJob.recommendation}
</div>
</div>

<div style={jobApplicationHint}>
Wenn du dich bewerben willst, erstellt Nina dir direkt
einen optimierten Lebenslauf, ein passendes Anschreiben,
eine saubere Profilzusammenfassung und
Interview-Vorbereitung auf Basis deiner Vergangenheit,
Erfahrung und Zielrolle.
</div>
</div>

<div style={jobFocusFooter}>
<div style={jobFocusLiveWrap}>
<span style={jobFocusLiveDot} />
Live priorisiert
</div>

<div style={jobFocusActions}>
<button
type="button"
style={jobGhostButton}
onClick={() => {
if (!visibleJob) return;
navigate("/job-detail", {
state: {
job: visibleJob,
aiJobDetail: aiData?.jobDetail || null,
},
});
}}
>
Weitere Details
</button>

<button
type="button"
style={jobPrimaryButton}
onClick={() => {
if (!visibleJob) return;

if (visibleJobLocked) {
navigate("/premium");
return;
}

navigate("/application-hub", {
state: {
activeJob: visibleJob,
aiApplication: aiData?.application || null,
},
});
}}
>
Bring mich in den Job
</button>
</div>
</div>
</div>

{visibleJobLocked ? (
<div style={jobFocusLockOverlay}>
<div style={jobFocusLockBadge}>Premium</div>
<div style={jobFocusLockTitle}>Weiterer Job gesperrt</div>
<div style={jobFocusLockText}>
Free zeigt dir den ersten Match. Premium öffnet alle
weiteren Chancen und vollständige Einsichten.
</div>
<button
type="button"
style={jobFocusLockButton}
onClick={() => navigate("/premium")}
>
Jetzt freischalten
</button>
</div>
) : null}
</div>

<button
type="button"
onClick={handleNextJob}
style={jobArrowButton}
disabled={currentJobIndex === effectiveJobs.length - 1}
>
→
</button>
</>
)}
</div>
</div>
) : null}


<div style={inputZone}>
<div style={inputTopRow}>
<div style={inputLabel}>
  {hasSeenNinaBefore ? "Womit soll ich dir heute helfen?" : "Lass uns kurz anfangen"}
</div>
<VoiceEntryButton onClick={() => navigate("/voice")} />
</div>

<div style={inputZoneInner}>
  <textarea
    ref={textareaRef}
    value={input}
    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
      setInput(e.currentTarget.value)
    }
    onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    }}
    placeholder={
  hasSeenNinaBefore
    ? "Schön, dass du wieder da bist — woran wollen wir heute weiterarbeiten?"
    : "Jetzt lernen wir uns erstmal kurz kennen — was hast du bisher gemacht und wie hat sich das für dich angefühlt?"
}
    rows={1}
    style={textarea}
  />

  <button onClick={() => handleSend()} style={sendButton}>
    Senden
  </button>
</div>
</div>
</div>

<aside style={analysisShell}>
<div style={analysisGlow} />

<div style={analysisTopBar}>
<div style={analysisEyebrow}>LIVE ANALYSE</div>
<div style={analysisLivePill}>
<span style={analysisLiveDot} />
Echtzeit
</div>
</div>

<div style={analysisHeadline}>{activeAnalysis.title}</div>

<div style={analysisHeroCard}>
<AnalysisCoreFit value={activeAnalysis.fitScore} />

<div>
<div style={analysisFeatureTitle}>Karriere Fit</div>
<div style={analysisFeatureText}>{activeAnalysis.summary}</div>
</div>
</div>

<div style={liveStatusPanel}>
<div style={liveStatusTopRow}>
<div style={liveStatusEyebrow}>NINA STATUS</div>
<div style={liveStatusBadge}>
{liveAnalysisStep === 0 && "Bereit"}
{liveAnalysisStep === 1 && "Erfasst"}
{liveAnalysisStep === 2 && "Analysiert"}
{liveAnalysisStep === 3 && "Verdichtet"}
{liveAnalysisStep >= 4 && "Aktualisiert"}
</div>
</div>

<div style={liveStatusText}>
{liveAnalysisStep === 0 &&
"Nina wartet auf neue Signale und ist bereit für deine nächste Eingabe."}
{liveAnalysisStep === 1 &&
"Nina erfasst gerade neue Hinweise aus deiner Nachricht und priorisiert erste Muster."}
{liveAnalysisStep === 2 &&
"Nina analysiert aktuell Richtung, Stärken und mögliche Karriere-Signale."}
{liveAnalysisStep === 3 &&
"Nina verdichtet Chancen, Profilhinweise und offene Fragen in Echtzeit."}
{liveAnalysisStep >= 4 &&
"Analyse wurde aktualisiert. Deine Richtung wird jetzt klarer, strukturierter und besser bewertbar."}
</div>

<div style={liveSignalRow}>
<div style={liveSignalCard}>
<div style={liveSignalLabel}>Input</div>
<div style={liveSignalValue}>
{liveAnalysisStep >= 1 ? "Erkannt" : "Wartet"}
</div>
</div>

<div style={liveSignalCard}>
<div style={liveSignalLabel}>Profil</div>
<div style={liveSignalValue}>
{liveAnalysisStep >= 3 ? "Wird geschärft" : "Vorbereitung"}
</div>
</div>

<div style={liveSignalCard}>
<div style={liveSignalLabel}>Bewerbung</div>
<div style={liveSignalValue}>
{liveAnalysisStep >= 4 ? "Vorbereitet" : "Wartet"}
</div>
</div>
</div>
</div>

<div style={analysisUpdateNote}>
<span style={analysisUpdatePulse} />
Analyse aktualisiert sich live mit jeder Nachricht
</div>

<AnalysisSection title="PROFILE STAGE">
<SingleInfo value={activeAnalysis.profileStage} />
</AnalysisSection>

<AnalysisSection title="STÄRKSTE RICHTUNGEN">
<ChipGrid items={activeAnalysis.directions} />
</AnalysisSection>

<AnalysisSection title="STÄRKEN">
<ChipGrid items={activeAnalysis.strengths} />
</AnalysisSection>

<AnalysisSection title="OFFENE LÜCKEN">
<ChipGrid items={activeAnalysis.skillGaps} />
</AnalysisSection>

<AnalysisSection title="NÄCHSTE FRAGEN">
<QuestionStack items={activeAnalysis.nextQuestions} />
</AnalysisSection>

<AnalysisSection title="PROFIL AUFBAU">
<div style={progressTrack}>
<div style={{ ...progressFill, width: `${livePulseValue}%` }} />
</div>
<div style={progressText}>{livePulseValue}% aufgebaut</div>
</AnalysisSection>
</aside>
</section>
</main>

<style>
{`
@keyframes orbitSpin {
0% { transform: rotate(0deg); }
100% { transform: rotate(360deg); }
}

@keyframes orbitSpinReverse {
0% { transform: rotate(360deg); }
100% { transform: rotate(0deg); }
}

@keyframes typingPulse {
0%, 100% { opacity: 0.35; transform: translateY(0px); }
50% { opacity: 1; transform: translateY(-2px); }
}

@keyframes novaRingPulse {
0%, 100% { transform: scale(0.97); opacity: 0.38; }
50% { transform: scale(1.03); opacity: 0.82; }
}

@keyframes novaCoreFloat {
0%, 100% { transform: translateY(0px) scale(1); }
25% { transform: translateY(-2px) scale(1.01); }
50% { transform: translateY(-5px) scale(1.03); }
75% { transform: translateY(-2px) scale(1.01); }
}

@keyframes novaGlowPulse {
0%, 100% { opacity: 0.56; transform: scale(0.98); }
50% { opacity: 0.84; transform: scale(1.04); }
}

@keyframes softPulse {
0%, 100% { opacity: 0.55; transform: scale(1); }
50% { opacity: 1; transform: scale(1.08); }
}

textarea::placeholder {
color: rgba(255,255,255,0.45);
font-weight: 400;
letter-spacing: -0.01em;
}
`}
</style>
</div>
);
}

function AnalysisCoreFit({ value }: { value: number }) {
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div style={analysisCoreWrap}>
      <div style={analysisCoreGlow} />
      <div style={analysisCoreRingA} />
      <div style={analysisCoreRingB} />
      <div style={analysisCoreRingC} />
      <div style={analysisCoreArcA} />
      <div style={analysisCoreArcB} />

      <div style={analysisCoreCenterShell}>
        <div style={analysisCoreValue}>{safeValue}%</div>
        <div style={analysisCoreFitLabel}>FIT</div>
      </div>
    </div>
  );
}


function ChatNovaCoreMini({ size = 100 }: { size?: number }) {
  return (
    <div
      style={{
        ...novaCoreWrap,
        width: `${size}px`,
        height: `${size}px`,
      }}
    >
      <div style={novaCoreGlow} />
      <div style={novaRingA} />
      <div style={novaRingB} />
      <div style={novaRingC} />
      <div style={novaArcA} />
      <div style={novaArcB} />
      <div style={novaCoreDot} />
    </div>
  );
}


function VoiceEntryButton({
onClick,
label = "Mit Nina sprechen",
}: {
onClick?: () => void;
label?: string;
}) {
return (
<button type="button" onClick={onClick} style={voiceEntryButton}>
<span style={voiceEntryDot} />
{label}
</button>
);
}

function MessageBubble({
role,
text,
}: {
role: "assistant" | "user";
text: string;
}) {
const isUser = role === "user";

return (
<div
style={{
display: "flex",
justifyContent: isUser ? "flex-end" : "flex-start",
}}
>
<div style={isUser ? userBubble : assistantBubble}>{text}</div>
</div>
);
}

function MetaPill({ label, value }: { label: string; value: string }) {
return (
<div style={metaPill}>
<div style={metaPillLabel}>{label}</div>
<div style={metaPillValue}>{value}</div>
</div>
);
}

function AnalysisSection({
title,
children,
}: {
title: string;
children: React.ReactNode;
}) {
return (
<div style={analysisSection}>
<div style={analysisSectionTitle}>{title}</div>
{children}
</div>
);
}

function SingleInfo({ value }: { value: string }) {
return <div style={singleInfo}>{value}</div>;
}

function ChipGrid({ items }: { items: string[] }) {
return (
<div style={chipGrid}>
{items.map((item) => (
<div key={item} style={chip}>
{item}
</div>
))}
</div>
);
}

function QuestionStack({ items }: { items: string[] }) {
return (
<div style={questionStack}>
{items.map((item) => (
<div key={item} style={questionCard}>
{item}
</div>
))}
</div>
);
}

function buildAnalysis(text: string): AnalysisState {
const lower = text.toLowerCase();

let title = initialAnalysis.title;
let fitScore = initialAnalysis.fitScore;
let summary = initialAnalysis.summary;
let profileStage = initialAnalysis.profileStage;

const strengths = new Set<string>(["Motiviert"]);
const directions = new Set<string>(["Orientierung", "Erstgespräch"]);
const skillGaps = new Set<string>(["Ziel genauer formulieren"]);
const nextQuestions = new Set<string>([
"Was ist dein Zieljob?",
"Welche Erfahrung bringst du mit?",
]);

if (lower.length > 20) {
fitScore = Math.max(fitScore, 34);
profileStage = "Frühe Struktur";
}

if (
lower.includes("marketing") ||
lower.includes("content") ||
lower.includes("brand") ||
lower.includes("social media")
) {
title = "Marketing";
fitScore = Math.max(fitScore, 58);
summary =
"Nina erkennt aktuell die stärksten Signale in Richtung Marketing, Content, Brand oder Kommunikation.";
directions.add("Marketing");
directions.add("Content");
directions.add("Brand");
directions.add("Kommunikation");
strengths.add("Kreativ");
strengths.add("Kommunikativ");
skillGaps.add("Tools benennen");
skillGaps.add("Richtung schärfen");
nextQuestions.add("Welche Marketing-Richtung interessiert dich am meisten?");
profileStage = "Richtung stabilisiert";
}

if (
lower.includes("vertrieb") ||
lower.includes("sales") ||
lower.includes("kunden") ||
lower.includes("business development")
) {
title = "Vertrieb / Business Development";
fitScore = Math.max(fitScore, 64);
summary =
"Nina erkennt kommunikative und zielorientierte Muster mit starker Tendenz zu Vertrieb oder Business Development.";
directions.add("Vertrieb");
directions.add("Business Development");
directions.add("Kundenkontakt");
strengths.add("Kommunikativ");
strengths.add("Zielorientiert");
skillGaps.add("Branchenfokus festlegen");
nextQuestions.add("Hast du schon mit Kunden gearbeitet?");
profileStage = "Richtung stabilisiert";
}

if (
lower.includes("developer") ||
lower.includes("frontend") ||
lower.includes("backend") ||
lower.includes("programmieren") ||
lower.includes("react")
) {
title = "Development";
fitScore = Math.max(fitScore, 68);
summary =
"Nina erkennt technisches Potenzial und eine klare Tendenz zu Entwicklung, digitalem Bauen und strukturiertem Problemlösen.";
directions.add("Frontend");
directions.add("Backend");
directions.add("Development");
strengths.add("Analytisch");
strengths.add("Lernbereit");
skillGaps.add("Tech Stack schärfen");
nextQuestions.add("Welche Technologien beherrschst du schon?");
profileStage = "Substanz erkannt";
}

if (
lower.includes("design") ||
lower.includes("ui") ||
lower.includes("ux") ||
lower.includes("kreativ")
) {
title = "Design / Creative";
fitScore = Math.max(fitScore, 56);
summary =
"Nina erkennt visuelle und kreative Signale mit Potenzial in Design, UX oder digitaler Gestaltung.";
directions.add("Design");
directions.add("UX");
directions.add("Creative");
strengths.add("Kreativ");
strengths.add("Visuelles Denken");
skillGaps.add("Portfolio aufbauen");
nextQuestions.add("Hast du schon Projekte oder Referenzen?");
profileStage = "Frühe Spezialisierung";
}

if (
lower.includes("ich habe") ||
lower.includes("erfahrung") ||
lower.includes("ich kann") ||
lower.includes("gemacht")
) {
strengths.add("Reflektiert");
fitScore = Math.min(86, fitScore + 5);
}

return {
title,
fitScore,
summary,
profileStage,
strengths: Array.from(strengths).slice(0, 6),
directions: Array.from(directions).slice(0, 6),
skillGaps: Array.from(skillGaps).slice(0, 6),
nextQuestions: Array.from(nextQuestions).slice(0, 4),
};
}

const page: React.CSSProperties = {
minHeight: "100vh",
background:
"radial-gradient(circle at 18% 20%, rgba(63,103,255,0.18), transparent 24%), radial-gradient(circle at 82% 18%, rgba(76,115,255,0.10), transparent 22%), radial-gradient(circle at 50% 80%, rgba(31,48,124,0.14), transparent 34%), #05070f",
color: "white",
};

const main: React.CSSProperties = {
padding: "18px 26px 70px",
maxWidth: "1580px",
margin: "0 auto",
};

const hero: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "132px 1fr",
alignItems: "center",
gap: "22px",
marginBottom: "22px",
padding: "8px 6px 16px",
};

const heroCoreWrap: React.CSSProperties = {
width: "112px",
height: "112px",
display: "grid",
placeItems: "center",
};

const applicationHubEntryList: React.CSSProperties = {
  display: "grid",
  gap: "10px",
  marginBottom: "14px",
};

const applicationHubEntryButton: React.CSSProperties = {
  textAlign: "left",
  padding: "14px",
  borderRadius: "18px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.03)",
  color: "white",
  cursor: "pointer",
  transition: "0.2s ease",
};

const applicationHubEntryEyebrow: React.CSSProperties = {
  color: "rgba(160,188,255,0.82)",
  fontSize: "11px",
  letterSpacing: "0.08em",
  marginBottom: "4px",
};

const applicationHubEntryTitle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
  color: "rgba(255,255,255,0.9)",
};

const openApplicationHubButton: React.CSSProperties = {
  width: "100%",
  border: "none",
  borderRadius: "18px",
  padding: "14px 16px",
  background:
    "linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
  color: "white",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: 700,
};

const heroTextWrap: React.CSSProperties = {};

const heroEyebrow: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
padding: "8px 14px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.78)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "12px",
};

const heroEyebrowDot: React.CSSProperties = {
width: "7px",
height: "7px",
borderRadius: "50%",
background: "#d7e5ff",
boxShadow: "0 0 12px rgba(215,229,255,0.95)",
};

const heroTitle: React.CSSProperties = {
fontSize: "42px",
lineHeight: 1,
letterSpacing: "-0.05em",
fontWeight: 700,
margin: "0 0 10px 0",
};

const heroSubtitle: React.CSSProperties = {
color: "rgba(255,255,255,0.6)",
fontSize: "17px",
lineHeight: 1.7,
margin: 0,
maxWidth: "980px",
};

const workspace: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "320px minmax(0, 1fr) 430px",
gap: "18px",
alignItems: "start",
};

const leftSidebar: React.CSSProperties = {
display: "grid",
gap: "16px",
position: "sticky",
top: "96px",
};

const sidebarCard: React.CSSProperties = {
borderRadius: "28px",
padding: "20px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.048), rgba(255,255,255,0.02))",
boxShadow:
"0 24px 100px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
};

const showJobsButton: React.CSSProperties = {
width: "100%",
border: "1px solid rgba(138,168,255,0.18)",
borderRadius: "20px",
padding: "15px 16px",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.025))",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
gap: "8px",
};

const showJobsButtonDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#dce8ff",
boxShadow: "0 0 12px rgba(220,232,255,0.9)",
};

const sidebarEyebrow: React.CSSProperties = {
color: "rgba(154,182,255,0.9)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};

const sidebarTitle: React.CSSProperties = {
fontSize: "22px",
fontWeight: 700,
marginBottom: "10px",
};

const sidebarText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.75,
marginBottom: "16px",
};

const recentList: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const recentItem: React.CSSProperties = {
width: "100%",
textAlign: "left",
borderRadius: "18px",
padding: "14px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
cursor: "pointer",
};

const recentTopRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "10px",
marginBottom: "5px",
};

const recentTitle: React.CSSProperties = {
fontSize: "14px",
fontWeight: 700,
};

const recentTime: React.CSSProperties = {
fontSize: "12px",
color: "rgba(255,255,255,0.46)",
};

const recentSubtitle: React.CSSProperties = {
fontSize: "13px",
color: "rgba(255,255,255,0.58)",
lineHeight: 1.6,
};

const docTabList: React.CSSProperties = {
display: "grid",
gap: "10px",
marginBottom: "14px",
};

const docTabButton: React.CSSProperties = {
textAlign: "left",
padding: "12px 14px",
borderRadius: "16px",
cursor: "pointer",
color: "white",
};

const docTabEyebrow: React.CSSProperties = {
color: "rgba(255,255,255,0.44)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "4px",
};

const docTabTitle: React.CSSProperties = {
fontSize: "14px",
fontWeight: 700,
};

const docViewer: React.CSSProperties = {
borderRadius: "18px",
padding: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const docViewerTop: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "12px",
marginBottom: "14px",
};

const docViewerEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.84)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "4px",
};

const docViewerTitle: React.CSSProperties = {
fontSize: "16px",
fontWeight: 700,
};

const copyDocButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "12px",
padding: "10px 12px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "12px",
fontWeight: 700,
whiteSpace: "nowrap",
};

const docContent: React.CSSProperties = {
margin: 0,
whiteSpace: "pre-wrap",
fontFamily:
"-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
fontSize: "13px",
lineHeight: 1.7,
color: "rgba(255,255,255,0.8)",
};

const applicationHubCtaWrap: React.CSSProperties = {
marginTop: "14px",
paddingTop: "14px",
borderTop: "1px solid rgba(255,255,255,0.08)",
display: "grid",
gap: "10px",
};

const applicationHubHint: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "13px",
lineHeight: 1.7,
};

const applicationHubButton: React.CSSProperties = {
border: "none",
borderRadius: "16px",
padding: "13px 14px",
background:
"linear-gradient(135deg, rgba(145,176,255,0.98), rgba(76,112,245,0.9))",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
boxShadow:
"0 12px 28px rgba(60,94,220,0.18), inset 0 1px 0 rgba(255,255,255,0.12)",
};

const accessRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "10px",
padding: "10px 0",
borderBottom: "1px solid rgba(255,255,255,0.06)",
};

const accessLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.48)",
fontSize: "13px",
};

const accessValue: React.CSSProperties = {
color: "white",
fontSize: "13px",
fontWeight: 700,
};

const sidebarButton: React.CSSProperties = {
width: "100%",
marginTop: "16px",
border: "none",
borderRadius: "18px",
padding: "14px 16px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
};

const sidebarButtonAlt: React.CSSProperties = {
width: "100%",
marginTop: "16px",
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "18px",
padding: "14px 16px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
};

const chatShell: React.CSSProperties = {
borderRadius: "34px",
padding: "20px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.048), rgba(255,255,255,0.02))",
boxShadow:
"0 30px 120px rgba(0,0,0,0.36), inset 0 1px 0 rgba(255,255,255,0.04)",
minHeight: "960px",
display: "flex",
flexDirection: "column",
position: "relative",
overflow: "hidden",
};

const chatShellGlow: React.CSSProperties = {
position: "absolute",
inset: 0,
background:
"radial-gradient(circle at 52% 14%, rgba(64,100,255,0.08), transparent 30%)",
pointerEvents: "none",
};

const chatHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
marginBottom: "14px",
gap: "16px",
};

const chatHeaderLeft: React.CSSProperties = {
display: "flex",
alignItems: "center",
gap: "12px",
};

const chatCoreMiniWrap: React.CSSProperties = {
width: "34px",
height: "34px",
display: "grid",
placeItems: "center",
overflow: "visible",
};

const chatTitle: React.CSSProperties = {
fontSize: "22px",
fontWeight: 700,
};

const chatSubTitle: React.CSSProperties = {
color: "rgba(255,255,255,0.5)",
fontSize: "13px",
};

const headerMeta: React.CSSProperties = {
display: "flex",
gap: "10px",
};

const premiumInlineBanner: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "14px",
padding: "14px 16px",
borderRadius: "18px",
border: "1px solid rgba(128,154,255,0.14)",
background:
"linear-gradient(180deg, rgba(85,117,255,0.08), rgba(255,255,255,0.02))",
marginBottom: "14px",
};

const premiumInlineText: React.CSSProperties = {
color: "rgba(255,255,255,0.74)",
fontSize: "14px",
lineHeight: 1.7,
};

const premiumInlineButton: React.CSSProperties = {
border: "none",
borderRadius: "14px",
padding: "12px 14px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
whiteSpace: "nowrap",
};

const metaPill: React.CSSProperties = {
padding: "10px 14px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
minWidth: "94px",
textAlign: "center",
};

const metaPillLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "11px",
letterSpacing: "0.05em",
marginBottom: "3px",
};

const metaPillValue: React.CSSProperties = {
color: "white",
fontSize: "16px",
fontWeight: 700,
};

const messagesScroller: React.CSSProperties = {
flex: 1,
minHeight: "420px",
overflowY: "auto",
paddingRight: "8px",
paddingTop: "6px",
};

const messagesColumn: React.CSSProperties = {
display: "grid",
gap: "12px",
alignContent: "start",
paddingTop: "4px",
};

const assistantBubble: React.CSSProperties = {
maxWidth: "72%",
padding: "16px 18px",
borderRadius: "20px 20px 20px 12px",
background:
"linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.03))",
color: "rgba(245,248,255,0.92)",
border: "1px solid rgba(255,255,255,0.08)",
fontSize: "15px",
lineHeight: 1.66,
fontWeight: 500,
letterSpacing: "-0.01em",
backdropFilter: "blur(12px)",
WebkitBackdropFilter: "blur(12px)",
boxShadow:
"0 10px 26px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.03)",
};

const userBubble: React.CSSProperties = {
maxWidth: "66%",
padding: "14px 18px",
borderRadius: "20px 20px 12px 20px",
background:
"linear-gradient(135deg, rgba(232,241,255,0.96), rgba(210,226,255,0.92))",
color: "#11182a",
border: "1px solid rgba(255,255,255,0.16)",
fontSize: "15px",
lineHeight: 1.6,
fontWeight: 500,
letterSpacing: "-0.01em",
boxShadow: "0 10px 24px rgba(0,0,0,0.10)",
};

const novaThinkingUltra: React.CSSProperties = {
  marginTop: "8px",
  marginLeft: "6px",

  padding: "6px 12px",

  display: "inline-flex",          // 🔥 wichtig
  alignItems: "center",

  width: "fit-content",            // 🔥 wichtig

  fontSize: "13.5px",
  lineHeight: 1.5,
  fontWeight: 500,
  letterSpacing: "-0.01em",

  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif",

  color: "rgba(220,235,255,0.75)",

  borderRadius: "999px",

  border: "1px solid rgba(80,120,255,0.18)",

  background: "rgba(20,30,70,0.15)",

  boxShadow: `
    0 0 8px rgba(60,100,255,0.12),
    0 0 20px rgba(40,80,255,0.08),
    inset 0 0 10px rgba(255,255,255,0.02)
  `,

  backdropFilter: "blur(8px)",
  WebkitBackdropFilter: "blur(8px)",

  whiteSpace: "nowrap",           // 🔥 verhindert Strecken

  transition: "all 0.25s ease",
};

const miniThinkingLabel: React.CSSProperties = {
marginTop: "6px",
marginLeft: "4px",
color: "rgba(255,255,255,0.42)",
fontSize: "12px",
lineHeight: 1.4,
};

const thinkingBubble: React.CSSProperties = {
maxWidth: "74%",
padding: "14px 16px",
borderRadius: "18px 18px 18px 12px",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
border: "1px solid rgba(255,255,255,0.07)",
boxShadow:
"0 8px 22px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.03)",
};

const thinkingBubbleEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.84)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "6px",
};

const thinkingBubbleText: React.CSSProperties = {
color: "rgba(255,255,255,0.76)",
fontSize: "14px",
lineHeight: 1.65,
};

const quickReplyWrap: React.CSSProperties = {
display: "flex",
flexWrap: "wrap",
gap: "10px",
marginTop: "10px",
paddingLeft: "2px",
};

const quickReplyChip: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "999px",
padding: "10px 14px",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.84)",
cursor: "pointer",
fontSize: "13px",
fontWeight: 600,
};

const thinkingDock: React.CSSProperties = {
marginTop: "18px",
marginBottom: "18px",
borderRadius: "20px",
padding: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))",
};

const novaThinkingInlineBubble: React.CSSProperties = {
  maxWidth: "72%",
  padding: "12px 14px",
  borderRadius: "18px 18px 18px 12px",
  background:
    "linear-gradient(180deg, rgba(38,58,126,0.34), rgba(18,28,64,0.28))",
  border: "1px solid rgba(122,156,255,0.14)",
  boxShadow:
    "0 10px 24px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.03)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
};

const novaThinkingInlineTop: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  marginBottom: "6px",
};

const novaThinkingInlineDot: React.CSSProperties = {
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  background: "#dce8ff",
  boxShadow: "0 0 10px rgba(220,232,255,0.9)",
};

const novaThinkingInlineLabel: React.CSSProperties = {
  color: "rgba(190,210,255,0.92)",
  fontSize: "11px",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  fontWeight: 700,
};

const novaThinkingInlineText: React.CSSProperties = {
  color: "rgba(235,242,255,0.82)",
  fontSize: "13px",
  lineHeight: 1.55,
};

const thinkingDockHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "12px",
marginBottom: "12px",
};

const thinkingDockEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.84)",
fontSize: "11px",
letterSpacing: "0.10em",
marginBottom: "4px",
};

const thinkingDockTitle: React.CSSProperties = {
color: "white",
fontSize: "15px",
fontWeight: 700,
letterSpacing: "-0.02em",
};

const thinkingDockBadge: React.CSSProperties = {
padding: "8px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(220,232,255,0.9)",
fontSize: "12px",
fontWeight: 700,
whiteSpace: "nowrap",
};

const thinkingDockBarTrack: React.CSSProperties = {
width: "100%",
height: "8px",
borderRadius: "999px",
background: "rgba(255,255,255,0.07)",
overflow: "hidden",
marginBottom: "10px",
};

const thinkingDockBarFill: React.CSSProperties = {
height: "100%",
borderRadius: "999px",
background:
"linear-gradient(90deg, rgba(117,155,255,0.96), rgba(188,216,255,0.96))",
transition: "width 0.45s ease",
};

const thinkingDockText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.7,
};

const jobCarouselShell: React.CSSProperties = {
marginBottom: "18px",
borderRadius: "24px",
padding: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.025))",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
};

const jobCarouselHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "14px",
marginBottom: "16px",
};

const jobCarouselEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.84)",
fontSize: "11px",
letterSpacing: "0.1em",
marginBottom: "6px",
};

const jobCarouselTitle: React.CSSProperties = {
color: "white",
fontSize: "22px",
fontWeight: 700,
letterSpacing: "-0.03em",
};

const jobCarouselCounter: React.CSSProperties = {
padding: "8px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(220,232,255,0.88)",
fontSize: "12px",
fontWeight: 700,
};

const jobCarouselStage: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "54px minmax(0, 1fr) 54px",
gap: "14px",
alignItems: "center",
};

const jobArrowButton: React.CSSProperties = {
width: "54px",
height: "54px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "20px",
fontWeight: 700,
};

const jobFocusCard: React.CSSProperties = {
position: "relative",
minHeight: "420px",
borderRadius: "24px",
padding: "24px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.055), rgba(255,255,255,0.025))",
overflow: "hidden",
};

const jobFocusTop: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "16px",
marginBottom: "18px",
};

const jobFocusMatch: React.CSSProperties = {
color: "rgba(198,220,255,0.95)",
fontSize: "13px",
letterSpacing: "0.04em",
marginBottom: "8px",
};

const jobFocusTitle: React.CSSProperties = {
color: "white",
fontSize: "32px",
lineHeight: 1.05,
fontWeight: 700,
letterSpacing: "-0.04em",
marginBottom: "8px",
};

const jobFocusCompany: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "16px",
};

const jobFocusMetaPill: React.CSSProperties = {
padding: "10px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(255,255,255,0.84)",
fontSize: "13px",
whiteSpace: "nowrap",
};

const jobDetailGrid: React.CSSProperties = {
display: "grid",
gap: "16px",
marginBottom: "20px",
};

const jobDetailBlock: React.CSSProperties = {
borderRadius: "18px",
padding: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const jobDetailColumns: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "14px",
};

const jobDetailColumn: React.CSSProperties = {
borderRadius: "18px",
padding: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const jobSectionEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.84)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "8px",
};

const jobSectionText: React.CSSProperties = {
color: "rgba(255,255,255,0.8)",
fontSize: "14px",
lineHeight: 1.75,
};

const jobList: React.CSSProperties = {
margin: 0,
paddingLeft: "18px",
color: "rgba(222,255,234,0.92)",
fontSize: "14px",
lineHeight: 1.8,
};

const jobListMuted: React.CSSProperties = {
margin: 0,
paddingLeft: "18px",
color: "rgba(255,220,220,0.86)",
fontSize: "14px",
lineHeight: 1.8,
};

const jobRecommendationBox: React.CSSProperties = {
borderRadius: "18px",
padding: "16px",
border: "1px solid rgba(117,155,255,0.16)",
background:
"linear-gradient(180deg, rgba(96,130,255,0.10), rgba(255,255,255,0.03))",
};

const jobApplicationHint: React.CSSProperties = {
borderRadius: "18px",
padding: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.76)",
fontSize: "14px",
lineHeight: 1.75,
};

const jobFocusFooter: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "14px",
};

const jobFocusLiveWrap: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
color: "rgba(255,255,255,0.56)",
fontSize: "13px",
};

const jobFocusLiveDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#dce8ff",
boxShadow: "0 0 10px rgba(220,232,255,0.9)",
};

const jobFocusActions: React.CSSProperties = {
display: "flex",
gap: "10px",
};

const jobGhostButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "14px",
padding: "12px 14px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
};

const jobPrimaryButton: React.CSSProperties = {
border: "none",
borderRadius: "14px",
padding: "12px 16px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
};

const jobFocusLockOverlay: React.CSSProperties = {
position: "absolute",
inset: 0,
display: "flex",
flexDirection: "column",
justifyContent: "center",
alignItems: "center",
gap: "10px",
background: "rgba(5,8,16,0.46)",
textAlign: "center",
padding: "24px",
};

const jobFocusLockBadge: React.CSSProperties = {
padding: "8px 10px",
borderRadius: "999px",
background: "rgba(255,255,255,0.06)",
border: "1px solid rgba(255,255,255,0.08)",
color: "rgba(220,232,255,0.86)",
fontSize: "11px",
fontWeight: 700,
letterSpacing: "0.08em",
};

const jobFocusLockTitle: React.CSSProperties = {
color: "white",
fontSize: "24px",
fontWeight: 700,
letterSpacing: "-0.03em",
};

const jobFocusLockText: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "14px",
lineHeight: 1.7,
maxWidth: "380px",
};

const jobFocusLockButton: React.CSSProperties = {
border: "none",
borderRadius: "14px",
padding: "12px 16px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
};

const inputZone: React.CSSProperties = {
marginTop: "6px",
borderTop: "1px solid rgba(255,255,255,0.08)",
paddingTop: "18px",
};

const inputTopRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "14px",
marginBottom: "12px",
};

const inputLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.88)",
fontSize: "15px",
fontWeight: 700,
letterSpacing: "-0.02em",
};

const inputZoneInner: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr auto",
gap: "14px",
alignItems: "center",
};

const textarea: React.CSSProperties = {
minHeight: "64px",
maxHeight: "120px",
resize: "none",
overflow: "hidden",
borderRadius: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
color: "rgba(255,255,255,0.96)",
padding: "18px 22px",
outline: "none",
fontSize: "15px",
lineHeight: 1.55,
fontWeight: 500,
letterSpacing: "-0.01em",
fontFamily:
"-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const sendButton: React.CSSProperties = {
border: "1px solid rgba(138,168,255,0.22)",
cursor: "pointer",
padding: "18px 24px",
borderRadius: "22px",
background:
"linear-gradient(135deg, rgba(145,176,255,0.98), rgba(76,112,245,0.9))",
color: "white",
fontSize: "15px",
fontWeight: 700,
minWidth: "118px",
boxShadow:
"0 14px 34px rgba(60,94,220,0.22), inset 0 1px 0 rgba(255,255,255,0.12)",
};

const analysisShell: React.CSSProperties = {
borderRadius: "34px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
boxShadow:
"0 24px 100px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.04)",
position: "sticky",
top: "96px",
minHeight: "fit-content",
overflow: "hidden",
};

const analysisGlow: React.CSSProperties = {
position: "absolute",
inset: 0,
background:
"radial-gradient(circle at 50% 0%, rgba(82,122,255,0.10), transparent 32%)",
pointerEvents: "none",
};

const analysisTopBar: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
marginBottom: "14px",
};

const analysisEyebrow: React.CSSProperties = {
color: "rgba(154,182,255,0.9)",
fontSize: "12px",
letterSpacing: "0.08em",
};

const analysisLivePill: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
padding: "8px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(255,255,255,0.76)",
fontSize: "12px",
};

const analysisLiveDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#cfe0ff",
boxShadow: "0 0 14px rgba(207,224,255,0.9)",
};

const analysisHeadline: React.CSSProperties = {
fontSize: "30px",
lineHeight: 1.08,
fontWeight: 700,
marginBottom: "18px",
};

const analysisHeroCard: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "132px 1fr",
gap: "20px",
alignItems: "center",
marginBottom: "24px",
};

const analysisFeatureTitle: React.CSSProperties = {
fontSize: "18px",
fontWeight: 700,
marginBottom: "8px",
};

const analysisFeatureText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "15px",
lineHeight: 1.75,
};

const liveStatusPanel: React.CSSProperties = {
marginBottom: "18px",
borderRadius: "22px",
padding: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.025))",
};

const liveStatusTopRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "12px",
marginBottom: "10px",
};

const liveStatusEyebrow: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "11px",
letterSpacing: "0.1em",
};

const liveStatusBadge: React.CSSProperties = {
padding: "8px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(220,232,255,0.9)",
fontSize: "12px",
fontWeight: 700,
};

const liveStatusText: React.CSSProperties = {
color: "rgba(255,255,255,0.72)",
fontSize: "14px",
lineHeight: 1.7,
marginBottom: "14px",
};

const analysisCoreWrap: React.CSSProperties = {
  position: "relative",
  width: "132px",
  height: "132px",
  display: "grid",
  placeItems: "center",
};

const analysisCoreGlow: React.CSSProperties = {
  position: "absolute",
  width: "178px",
  height: "178px",
  borderRadius: "50%",
  background:
    "radial-gradient(circle, rgba(82,122,255,0.16), rgba(82,122,255,0.05) 44%, transparent 72%)",
  filter: "blur(10px)",
  animation: "novaGlowPulse 4.8s ease-in-out infinite",
};

const analysisCoreRingA: React.CSSProperties = {
  position: "absolute",
  width: "132px",
  height: "132px",
  borderRadius: "50%",
  border: "1px solid rgba(145,178,255,0.14)",
  animation: "novaRingPulse 4.8s ease-in-out infinite",
};

const analysisCoreRingB: React.CSSProperties = {
  position: "absolute",
  width: "96px",
  height: "96px",
  borderRadius: "50%",
  border: "1px solid rgba(145,178,255,0.10)",
  animation: "novaRingPulse 4.8s ease-in-out infinite",
  animationDelay: "0.45s",
};

const analysisCoreRingC: React.CSSProperties = {
  position: "absolute",
  width: "68px",
  height: "68px",
  borderRadius: "50%",
  border: "1px solid rgba(145,178,255,0.08)",
  animation: "novaRingPulse 4.8s ease-in-out infinite",
  animationDelay: "0.9s",
};

const analysisCoreArcA: React.CSSProperties = {
  position: "absolute",
  width: "148px",
  height: "148px",
  borderRadius: "50%",
  borderTop: "1px solid rgba(124,164,255,0.16)",
  borderLeft: "1px solid rgba(124,164,255,0.04)",
  borderRight: "1px solid transparent",
  borderBottom: "1px solid transparent",
  transform: "rotate(18deg)",
  animation: "orbitSpin 13s linear infinite",
};

const analysisCoreArcB: React.CSSProperties = {
  position: "absolute",
  width: "108px",
  height: "108px",
  borderRadius: "50%",
  borderRight: "1px solid rgba(175,206,255,0.14)",
  borderBottom: "1px solid rgba(175,206,255,0.05)",
  borderTop: "1px solid transparent",
  borderLeft: "1px solid transparent",
  transform: "rotate(-28deg)",
  animation: "orbitSpinReverse 9s linear infinite",
};

const analysisCoreCenterShell: React.CSSProperties = {
  position: "relative",
  zIndex: 2,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  background: "transparent",
  boxShadow: "none",
  border: "none",
};

const analysisCoreValue: React.CSSProperties = {
  color: "rgba(245,250,255,0.98)",
  fontSize: "24px",
  fontWeight: 800,
  lineHeight: 1,
  letterSpacing: "-0.06em",
  textShadow:
    "0 0 10px rgba(210,230,255,0.10), 0 0 22px rgba(120,160,255,0.08)",
};

const analysisCoreFitLabel: React.CSSProperties = {
  marginTop: "5px",
  color: "rgba(220,232,255,0.62)",
  fontSize: "9px",
  fontWeight: 700,
  letterSpacing: "0.18em",
  lineHeight: 1,
  textShadow: "0 0 10px rgba(120,160,255,0.06)",
};

const liveSignalRow: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr 1fr",
gap: "10px",
};

const liveSignalCard: React.CSSProperties = {
borderRadius: "16px",
padding: "12px",
border: "1px solid rgba(255,255,255,0.07)",
background: "rgba(255,255,255,0.03)",
};

const liveSignalLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.44)",
fontSize: "11px",
letterSpacing: "0.06em",
marginBottom: "6px",
};

const liveSignalValue: React.CSSProperties = {
color: "white",
fontSize: "13px",
fontWeight: 600,
};

const analysisUpdateNote: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
color: "rgba(255,255,255,0.58)",
fontSize: "12px",
marginBottom: "18px",
};

const analysisUpdatePulse: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#dce8ff",
boxShadow: "0 0 12px rgba(220,232,255,0.9)",
animation: "softPulse 1.8s ease-in-out infinite",
};

const analysisSection: React.CSSProperties = {
marginBottom: "22px",
};

const analysisSectionTitle: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};

const singleInfo: React.CSSProperties = {
padding: "13px 14px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(255,255,255,0.88)",
fontSize: "15px",
};

const chipGrid: React.CSSProperties = {
display: "flex",
gap: "10px",
flexWrap: "wrap",
};

const chip: React.CSSProperties = {
padding: "10px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
fontSize: "14px",
color: "rgba(255,255,255,0.84)",
};

const questionStack: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const questionCard: React.CSSProperties = {
padding: "13px 14px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(255,255,255,0.86)",
fontSize: "14px",
lineHeight: 1.6,
};

const progressTrack: React.CSSProperties = {
height: "10px",
width: "100%",
borderRadius: "999px",
background: "rgba(255,255,255,0.08)",
overflow: "hidden",
};

const applicationHubGrid: React.CSSProperties = {
  display: "grid",
  gap: "10px",
  marginTop: "12px",
  marginBottom: "16px",
};

const applicationHubTile: React.CSSProperties = {
  textAlign: "left",
  padding: "14px 16px",
  borderRadius: "18px",
  border: "1px solid rgba(255,255,255,0.08)",
  background:
    "linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.025))",
  color: "white",
  cursor: "pointer",
};

const applicationHubTileEyebrow: React.CSSProperties = {
  color: "rgba(160,188,255,0.8)",
  fontSize: "11px",
  letterSpacing: "0.08em",
  marginBottom: "4px",
};

const applicationHubTileTitle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
};
;

const progressFill: React.CSSProperties = {
height: "100%",
borderRadius: "999px",
background: "linear-gradient(90deg, #6e93ff, #a8c1ff)",
};

const progressText: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "14px",
marginTop: "8px",
};

const ringWrap: React.CSSProperties = {
display: "grid",
placeItems: "center",
width: "132px",
height: "132px",
};

const ringOuter: React.CSSProperties = {
position: "relative",
width: "132px",
height: "132px",
borderRadius: "50%",
display: "grid",
placeItems: "center",
boxShadow:
"0 0 26px rgba(96,140,255,0.18), inset 0 0 0 1px rgba(255,255,255,0.06)",
};

const ringInnerGlow: React.CSSProperties = {
position: "absolute",
width: "100px",
height: "100px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(98,138,255,0.18), rgba(98,138,255,0.05) 58%, transparent 76%)",
filter: "blur(8px)",
};

const ringInner: React.CSSProperties = {
position: "relative",
zIndex: 2,
width: "94px",
height: "94px",
borderRadius: "50%",
background:
"radial-gradient(circle at 50% 35%, rgba(15,20,35,0.98), rgba(7,10,18,1))",
display: "flex",
flexDirection: "column",
alignItems: "center",
justifyContent: "center",
boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)",
};

const ringValue: React.CSSProperties = {
color: "white",
fontSize: "28px",
fontWeight: 800,
letterSpacing: "-0.04em",
lineHeight: 1,
};

const ringLabel: React.CSSProperties = {
marginTop: "6px",
color: "rgba(255,255,255,0.46)",
fontSize: "11px",
letterSpacing: "0.10em",
textTransform: "uppercase",
};

const novaCoreWrap: React.CSSProperties = {
position: "relative",
display: "grid",
placeItems: "center",
};

const novaCoreGlow: React.CSSProperties = {
position: "absolute",
width: "140%",
height: "140%",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(88,126,255,0.18), rgba(88,126,255,0.05) 42%, transparent 72%)",
filter: "blur(8px)",
animation: "novaGlowPulse 4.8s ease-in-out infinite",
};

const novaRingA: React.CSSProperties = {
position: "absolute",
width: "100%",
height: "100%",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.14)",
animation: "novaRingPulse 4.8s ease-in-out infinite",
};

const novaRingB: React.CSSProperties = {
position: "absolute",
width: "74%",
height: "74%",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.10)",
animation: "novaRingPulse 4.8s ease-in-out infinite",
animationDelay: "0.45s",
};

const novaRingC: React.CSSProperties = {
position: "absolute",
width: "50%",
height: "50%",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.08)",
animation: "novaRingPulse 4.8s ease-in-out infinite",
animationDelay: "0.9s",
};

const novaArcA: React.CSSProperties = {
position: "absolute",
width: "112%",
height: "112%",
borderRadius: "50%",
borderTop: "1px solid rgba(124,164,255,0.16)",
borderLeft: "1px solid rgba(124,164,255,0.04)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 14s linear infinite",
};

const novaArcB: React.CSSProperties = {
position: "absolute",
width: "82%",
height: "82%",
borderRadius: "50%",
borderRight: "1px solid rgba(175,206,255,0.14)",
borderBottom: "1px solid rgba(175,206,255,0.05)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-28deg)",
animation: "orbitSpinReverse 10s linear infinite",
};

const novaCoreDot: React.CSSProperties = {
position: "relative",
zIndex: 2,
width: "22%",
height: "22%",
minWidth: "8px",
minHeight: "8px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #d7e6ff 34%, #8cb0ff 68%, #4a70ff 100%)",
boxShadow:
"0 0 18px rgba(111,156,255,0.52), 0 0 36px rgba(111,156,255,0.18)",
animation: "novaCoreFloat 5s ease-in-out infinite",
};

const voiceEntryButton: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
gap: "8px",
border: "1px solid rgba(138,168,255,0.18)",
borderRadius: "999px",
padding: "12px 16px",
background: "rgba(255,255,255,0.03)",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
letterSpacing: "-0.01em",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const voiceEntryDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#dce8ff",
boxShadow: "0 0 10px rgba(220,232,255,0.9)",
};