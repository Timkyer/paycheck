import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import {
ArrowRight,
ChevronDown,
ChevronUp,
MessageSquareText,
X,
} from "lucide-react";
import Navbar from "../components/layout/Navbar";
import { sendChatMessage } from "../api/api";
import { useNina } from "../context/NinaContext";


type JobData = {
  id: string;
  title: string;
  company: string;
  match: string;
  meta: string;
  why: string;
  strengths: string[];
  risks: string[];
  recommendation?: string;
  url?: string;
  website?: string;
  contactMail?: string;
  location?: string;
  type?: string;
  salary?: string;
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

type EntryMode = "idle" | "write" | "voice";
type BoxKey = "fit" | "risks" | "pro" | "contra";
type BoxState = Record<BoxKey, boolean>;

type NovaPanel = {
id: string;
title: string;
question: string;
content: string;
isOpen: boolean;
};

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

function SectionHeading({
title,
eyebrow,
}: {
title: string;
eyebrow?: string;
}) {
return (
<div style={sectionHeadingWrap}>
{eyebrow ? <div style={sectionEyebrow}>{eyebrow}</div> : null}
<div style={sectionHeadingText}>{title}</div>
</div>
);
}

export default function JobDetailPage() {
const navigate = useNavigate();
const location = useLocation();

const job: JobData = location.state?.job || {
id: "fallback-job",
title: "Marketing Strategy Associate",
company: "Nina Growth Labs",
match: "91%",
meta: "Berlin · Hybrid · Vollzeit",
why: "Sehr starke Passung zu Kommunikation, Struktur, Positionierung und modernem Arbeiten mit Inhalten, Zielgruppen und Wirkung.",
strengths: [
"Starke Überschneidung mit Kommunikation und klarer Sprache",
"Gute Entwicklungschance in einem modernen Umfeld",
"Rolle verbindet Denken, Struktur und sichtbare Wirkung",
"Kann langfristig strategisch weitere Türen öffnen",
],
risks: [
"Je nach Unternehmen hoher Erwartungsdruck an Qualität und Schnelligkeit",
"Teilweise starke Konkurrenz bei attraktiven Marketing-Rollen",
"Ohne saubere Positionierung wirkt die Bewerbung schnell zu generisch",
"Gute Rollen brauchen sofort professionelle Sprache und klare Struktur",
],
};

// Connect to global Nina context
const nina = useNina();

// Set active job in Nina context on mount + load structured analysis
useEffect(() => {
  const domainJob = {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location || job.meta || "",
    description: job.why,
    salary: job.salary,
    url: job.url,
    why: job.why,
    strengths: job.strengths,
    risks: job.risks,
  };
  nina.setActiveJob(domainJob);
  // Fire-and-forget: loads structured JobAnalysis from /api/jobs/analyze
  // into NinaContext.currentAnalysis so any surface can read it.
  nina.loadJobAnalysis(domainJob).catch(() => {});
  return () => {
    nina.setActiveJob(null);
    nina.clearAnalysis();
  };
}, [job.id]); // eslint-disable-line react-hooks/exhaustive-deps

// Get Decision Engine scores for this job
const jobScores = useMemo(() => {
  const matches = nina.computeMatches([{
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location || job.meta || "",
    description: job.why,
    why: job.why,
    strengths: job.strengths,
    risks: job.risks,
  }]);
  return matches[0] || { fitScore: 0, realityScore: 0, combinedScore: 0 };
}, [job, nina.profile]); // eslint-disable-line react-hooks/exhaustive-deps

const aiJobDetail = location.state?.aiJobDetail as AIJobDetail | null;
const jobActionLinks = {
  apply: (job as any)?.url || "#",
  original: (job as any)?.url || "#",
  linkedin: (job as any)?.url?.includes("linkedin")
    ? (job as any).url
    : `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(job?.title || "")}`,
  website: (job as any)?.website || (job as any)?.url || "#",
  contactName: job?.company || "Unbekannt",
  contactMail: (job as any)?.contactMail || "Nicht angegeben",
  location:
  (job as any)?.location ||
  (((job as any)?.meta || "").split("·")[0]?.trim()) ||
  "Unbekannt",
};


function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).catch(() => {});
}

const entryMode: EntryMode =
location.state?.entryMode === "voice" ? "voice" : "write";

const returnTarget =
location.state?.returnTarget === "nova-start"
? "nova-start"
: "chat-page";

const [activeMode, setActiveMode] = useState<EntryMode>("idle");
const [coachInput, setCoachInput] = useState("");
const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);
const [hoveredButton, setHoveredButton] = useState<string | null>(null);
const [novaTopic, setNovaTopic] = useState<"fit" | "risk" | "apply" | "interview" | "default">("default");
const [novaPanels, setNovaPanels] = useState<NovaPanel[]>([]);
const [novaResponses, setNovaResponses] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
const newestPanelRef = useRef<HTMLDivElement | null>(null);
const [isNovaLoading, setIsNovaLoading] = useState(false);
const [currentNovaQuestion, setCurrentNovaQuestion] = useState("");

const dynamicPlaceholder = useMemo(() => {
  if (coachInput.trim().length === 0) {
    return "Was willst du über diesen Job genauer verstehen?";
  }
  return "Frag Nina weiter...";
}, [coachInput]);

const metaParts = useMemo(() => {
  if (!job.meta) return [];

  return job.meta.split("·").map((item) => item.trim());
}, [job.meta]);

useEffect(() => {
  if (novaPanels.length > 0 && newestPanelRef.current) {
    newestPanelRef.current.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }
}, [novaPanels]);

const suggestedPrompts = useMemo(() => {
  if (aiJobDetail?.suggestedPrompts?.length) {
    return aiJobDetail.suggestedPrompts;
  }

  switch (novaTopic) {
    case "fit":
      return [
        "Habe ich realistische Chancen?",
        "Was könnte gegen mich sprechen?",
      ];
    case "risk":
      return [
        "Wie kann ich diese Risiken ausgleichen?",
        "Sollte ich mich trotzdem bewerben?",
      ];
    case "apply":
      return [
        "Was muss in den Lebenslauf?",
        "Wie sollte das Anschreiben klingen?",
      ];
    case "interview":
      return [
        "Welche Fragen kommen im Interview?",
        "Wie sollte ich mich präsentieren?",
      ];
    default:
      return [
        "Warum passt dieser Job zu mir?",
        "Wo liegen die größten Risiken?",
      ];
  }
}, [novaTopic, aiJobDetail]);

const summaryFacts = useMemo(
() => [
{ label: "Firma", value: job.company },
{ label: "Standort", value: metaParts[0] || "Nicht hinterlegt" },
{ label: "Arbeitsmodell", value: metaParts[1] || "Flexibel / offen" },
{ label: "Anstellung", value: metaParts[2] || "Nicht final hinterlegt" },
{ label: "Match", value: job.match },
{ label: "Vergütung", value: "abhängig von Erfahrung" },
{ label: "Nina Urteil", value: "relevant" },
{ label: "Fokus", value: "Kommunikation · Struktur · Entwicklung" },
],
[job.company, job.match, metaParts]
);

function backToSearch() {
if (returnTarget === "nova-start") {
navigate("/nova", { state: { fromDetail: true } });
return;
}

navigate("/chat", { state: { fromDetail: true } });
}

function goToApplicationHub() {
// Active job is already set in NinaContext
navigate("/application-hub", {
state: {
activeJob: {
id: job.id,
title: job.title,
company: job.company,
match: job.match,
meta: job.meta,
why: job.why,
recommendation: job.recommendation || "",
fitScore: jobScores.fitScore,
realityScore: jobScores.realityScore,
},
entryMode: activeMode,
},
});
}

function toggleNovaPanel(panelId: string) {
setNovaPanels((prev) =>
prev.map((panel) =>
panel.id === panelId
? { ...panel, isOpen: !panel.isOpen }
: panel
)
);
}

function closeNovaPanel(panelId: string) {
setNovaPanels((prev) => prev.filter((panel) => panel.id !== panelId));
}

function openNovaPanel(title: string, question: string, content: string) {
const newPanel: NovaPanel = {
id: `${Date.now()}-${Math.random()}`,
title,
question,
content,
isOpen: true,
};

setNovaPanels((prev) => [newPanel, ...prev]);
}

const heroSubtitleText = useMemo(() => {
return "Nina ordnet diesen Job für dich ein, zeigt Chancen und Risiken und führt dich direkt in die nächste sinnvolle Aktion.";
}, []);

const quickDecisionText = useMemo(() => {
  return (
    aiJobDetail?.quickDecision ||
    "Starke Passung zu Kommunikation, Struktur und Entwicklung."
  );
}, [aiJobDetail]);

const companyOverview = useMemo(() => {
  return (
    aiJobDetail?.companyOverview ||
    `${job.company} wird hier als modernes Unternehmen mit Fokus auf klare Kommunikation, strukturierte Zusammenarbeit und sichtbare Ergebnisse eingeordnet. Nina bewertet die Rolle nicht nur nach Titel, sondern danach, wie gut Aufgaben, Umfeld und Entwicklungschance wirklich zu deinem Profil passen.`
  );
}, [job.company, aiJobDetail]);

const companyPayHint = useMemo(() => {
  return (
    aiJobDetail?.companyPayHint ||
    "Vergütung aktuell als Demo-Rahmen dargestellt. In der finalen Version würde Nina hier reale Gehaltskorridore, Erfahrungsstufen, Standort-Vergleiche und zusätzliche Benefits ergänzen."
  );
}, [aiJobDetail]);

const whyNovaPickedIt = useMemo(() => {
  return (
    aiJobDetail?.whyPicked ||
    "Nina sieht hier eine starke Passung, weil die Rolle Kommunikation, Struktur und sichtbare Entwicklung verbindet. Wirklich stark wird sie dann, wenn dein Profil klar positioniert und nicht generisch aufgebaut ist."
  );
}, [aiJobDetail]);

const fitReason = useMemo(() => {
  return (
    aiJobDetail?.fitReason ||
    "Nina stuft diesen Job als besonders relevant ein, weil die Rolle mehrere Dinge verbindet, die gut zu deinem Profil passen können..."
  );
}, [aiJobDetail]);

const riskText = useMemo(() => {
  return (
    aiJobDetail?.riskText ||
    "Die größten Risiken liegen hier nicht unbedingt in der Rolle selbst..."
  );
}, [aiJobDetail]);

const proText = useMemo(() => {
  return (
    aiJobDetail?.proText ||
    "Diese Stelle bringt starke Vorteile mit..."
  );
}, [aiJobDetail]);

const contraText = useMemo(() => {
  return (
    aiJobDetail?.contraText ||
    "Als mögliche Gegenpunkte gelten vor allem Konkurrenzdruck..."
  );
}, [aiJobDetail]);

const applicationText = useMemo(() => {
  return (
    aiJobDetail?.applicationText ||
    "Nina würde die Bewerbung hier klar auf Rollenfit..."
  );
}, [aiJobDetail]);;

const interviewText = useMemo(() => {
  return (
    aiJobDetail?.interviewText ||
    "Im Gespräch wird vor allem wichtig sein..."
  );
}, [aiJobDetail]);

async function runNovaPrompt(prompt: string) {
  const text = prompt.trim();
  if (!text || isNovaLoading) return;

  setCoachInput(text);
  setCurrentNovaQuestion(text);
  setHasSentFirstMessage(true);

  const lower = text.toLowerCase();

  if (
    lower.includes("warum") ||
    lower.includes("passt") ||
    lower.includes("fit")
  ) {
    setNovaTopic("fit");
  } else if (
    lower.includes("risiko") ||
    lower.includes("schwach") ||
    lower.includes("problem")
  ) {
    setNovaTopic("risk");
  } else if (
    lower.includes("bewerbung") ||
    lower.includes("anschreiben") ||
    lower.includes("lebenslauf")
  ) {
    setNovaTopic("apply");
  } else if (
    lower.includes("chance") ||
    lower.includes("gespräch") ||
    lower.includes("interview")
  ) {
    setNovaTopic("interview");
  } else {
    setNovaTopic("default");
  }

  const panelId = `${Date.now()}-${Math.random()}`;

  const loadingPanel: NovaPanel = {
    id: panelId,
    title: "Nina analysiert",
    question: text,
    content: "Nina schaut sich gerade deine Frage im Kontext dieses Jobs genauer an ...",
    isOpen: true,
  };

  setNovaPanels((prev) => [loadingPanel, ...prev]);
  setIsNovaLoading(true);
  setNovaResponses((prev) => [...prev, { role: "user", text }]);
  setCoachInput("");

  try {
    const profileContext = `
Nutzerprofil:
Richtung: ${(nina.profile.goal || []).join(", ") || "noch offen"}
Stärken: ${(nina.profile.likes || []).join(", ") || "noch offen"}
No-Gos: ${(nina.profile.dislikes || []).join(", ") || "keine"}
Arbeitsstil: ${(nina.profile.workStyle || []).join(", ") || "noch offen"}
Fit Score: ${jobScores.fitScore}%
Reality Score: ${jobScores.realityScore}%
`;

    const jobContext = `
Jobtitel: ${job.title}
Unternehmen: ${job.company}
Meta: ${job.meta}
Warum dieser Job passt: ${job.why}
Stärken: ${job.strengths.join(", ")}
Risiken: ${job.risks.join(", ")}
Empfehlung: ${job.recommendation || "Keine zusätzliche Empfehlung vorhanden"}
Fit Score: ${jobScores.fitScore}% | Reality Score: ${jobScores.realityScore}%
${profileContext}`;

    const detailContext = `
Schnelle Einordnung: ${quickDecisionText}
Firmenüberblick: ${companyOverview}
Warum Nina diesen Job gewählt hat: ${whyNovaPickedIt}
Fit-Einschätzung: ${fitReason}
Risiken: ${riskText}
Bewerbungslogik: ${applicationText}
Interviewlogik: ${interviewText}
`;

    const message = `
Du befindest dich auf der Job-Detail-Seite.

Kontext zum Job:
${jobContext}

Zusätzlicher Detail-Kontext:
${detailContext}

Frage des Nutzers:
${text}

Wichtige Regel:
Antworte konkret auf diese eine Frage.
Beziehe dich auf den Job-Kontext.
Wenn etwas nicht sicher bekannt ist, formuliere vorsichtig und intelligent.
Antworte so, dass die Antwort direkt als inhaltliches Detail-Panel auf einer Job-Detail-Seite angezeigt werden kann.
`;

    const data = await sendChatMessage(message);

    const panelTitle =
      lower.includes("bewerbung") ||
      lower.includes("anschreiben") ||
      lower.includes("lebenslauf")
        ? "Bewerbungsdetails"
        : lower.includes("interview") || lower.includes("gespräch")
        ? "Interview / Wirkung"
        : lower.includes("risiko") || lower.includes("problem")
        ? "Risikoanalyse"
        : lower.includes("fit") || lower.includes("passt")
        ? "Fit Analyse"
        : "Nina Antwort";

    const reply = data.reply || "Nina konnte gerade keine präzise Antwort generieren.";
    setNovaPanels((prev) =>
      prev.map((panel) =>
        panel.id === panelId
          ? { ...panel, title: panelTitle, content: reply }
          : panel
      )
    );
    setNovaResponses((prev) => [...prev, { role: "assistant", text: reply }]);
  } catch {
    const errReply = "Gerade gab es ein Problem. Versuch die Frage bitte noch einmal.";
    setNovaPanels((prev) =>
      prev.map((panel) =>
        panel.id === panelId
          ? { ...panel, title: "Nina Antwort", content: errReply }
          : panel
      )
    );
    setNovaResponses((prev) => [...prev, { role: "assistant", text: errReply }]);
  } finally {
    setIsNovaLoading(false);
  }
}

function handleNovaSend() {
  setNovaTopic("default");
  runNovaPrompt(coachInput);
}

function getActionButtonStyle(id: string) {
return hoveredButton === id ? actionButtonHover : actionButtonBase;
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
<div style={heroEyebrow}>JOB DETAIL</div>
<h1 style={heroTitle}>{job.title}</h1>
<p style={heroSubtitle}>{heroSubtitleText}</p>
</div>
</section>

<section style={activeJobBanner}>
<div>
<div style={activeJobEyebrow}>AKTIVER JOB</div>
<div style={activeJobTitle}>
{job.title} · {job.company}
</div>
<div style={activeJobText}>
{job.meta} · {job.match} Match
</div>
</div>

<div style={activeJobRight}>
<div style={activeJobRecommendation}>

</div>
</div>
</section>

<section style={layout}>
<aside style={leftColumn}>
  <div style={panelLeftNova}>
    <div style={leftNovaWrap}>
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
          <div style={panelEyebrow}>NÄCHSTER SCHRITT</div>
          <div style={panelTitle}>Was willst du jetzt tun?</div>

          <div style={writeShortText}>
            Du kannst diesen Job direkt weiterverfolgen oder Nina
            bitten, dir passendere oder andere Jobs zu zeigen.
          </div>
        </div>
      </div>

<div style={leftNovaActions}>
  <button
    type="button"
    style={primaryButtonWide}
    onClick={() => nina.openCompose()}
  >
    <span style={buttonInner}>
      <ArrowRight size={16} />
      <span>Jetzt bewerben</span>
    </span>
  </button>

  <button
    type="button"
    style={actionButtonBase}
    onClick={backToSearch}
  >
    <span style={buttonInner}>
      <MessageSquareText size={16} />
      <span>Finde mir einen anderen Job</span>
    </span>
  </button>

  <button
    type="button"
    style={actionButtonBase}
    onClick={() => {
  if (!jobActionLinks.original || jobActionLinks.original === "#") return;
  window.open(jobActionLinks.original, "_blank", "noopener,noreferrer");
}}
  >
    <span style={buttonInner}>
      <span>Originalanzeige öffnen</span>
    </span>
  </button>

  <button
    type="button"
    style={actionButtonBase}
    onClick={() => {
  if (!jobActionLinks.linkedin) return;
  window.open(jobActionLinks.linkedin, "_blank", "noopener,noreferrer");
}}
  >
    <span style={buttonInner}>
      <span>LinkedIn öffnen</span>
    </span>
  </button>

  <div style={jobActionMetaBox}>
    <div style={jobActionMetaRow}>
      <span style={jobActionMetaLabel}>Kontakt</span>
      <span style={jobActionMetaValue}>{jobActionLinks.contactName}</span>
    </div>

    <div style={jobActionMetaRow}>
      <span style={jobActionMetaLabel}>E-Mail</span>
      <button
        type="button"
        onClick={() => copyToClipboard(jobActionLinks.contactMail)}
        style={jobActionCopyButton}
      >
        {jobActionLinks.contactMail}
      </button>
    </div>

    <div style={jobActionMetaRow}>
      <span style={jobActionMetaLabel}>Standort</span>
      <span style={jobActionMetaValue}>{jobActionLinks.location}</span>
    </div>

    <div style={jobActionMetaRow}>
      <span style={jobActionMetaLabel}>Website</span>
      <a
        href={jobActionLinks.website}
        target="_blank"
        rel="noreferrer"
        style={jobActionInlineLink}
      >
        href={jobActionLinks.website !== "#" ? jobActionLinks.website : undefined}
      </a>
    </div>
  </div>
</div>
    </div>
  </div>
</aside>
<div style={centerColumn}>
<div style={panelLarge}>
<div style={docHeader}>
<div>
<div style={panelEyebrow}>JOB DETAIL</div>
<div style={panelTitle}>{job.title}</div>
</div>

<div style={reportTopMeta}>
{activeMode === "voice" ? "Voice Einstieg" : "Chat Einstieg"}
</div>
</div>

<div style={topSummaryCard}>
<div style={topSummaryTitle}>Schnelle Einordnung</div>
<div style={topSummaryMain}>{quickDecisionText}</div>
<div style={topSummarySub}>
  Besonders relevant bei klarem, ruhigem und strategischem Profil.
</div>
</div>

<div style={companyTopLayout}>
<div style={factCardTall}>
<SectionHeading
eyebrow="Schneller Überblick"
title="Zusammenfassung"
/>

<div style={factGridTall}>
{summaryFacts.map((item) => (
<div key={item.label} style={factItem}>
<div style={factLabel}>{item.label}</div>
<div style={factValue}>{item.value}</div>
</div>
))}
</div>
</div>

<div style={companyTextStack}>
<div style={overviewCard}>
<SectionHeading title="Firma und Rahmen" />
<div style={overviewText}>{companyOverview}</div>
<div style={overviewHint}>{companyPayHint}</div>
</div>

<div style={overviewCard}>
<SectionHeading title="Warum Nina diesen Job gewählt hat" />
<div style={overviewText}>{whyNovaPickedIt}</div>
<div style={overviewBottomHint}>
Für weitere Fragen oder Unsicherheiten kannst du Nina
rechts direkt nutzen. Neue Antworten erscheinen dann hier
in der Mitte als eigene Panels.
</div>
</div>
</div>
</div>

{novaPanels.length > 0 && (
<div style={novaPanelsWrap}>
{novaPanels.map((panel, index) => (
  <div
    key={panel.id}
    ref={index === 0 ? newestPanelRef : null}
    style={novaPanelCard}
  >
<div style={novaPanelTop}>
<div>
<div style={novaPanelEyebrow}>NINA ANTWORT</div>
<div style={novaPanelTitle}>{panel.title}</div>
<div style={novaPanelQuestion}>
„{panel.question}“
</div>
</div>

<div style={novaPanelActions}>
<button
type="button"
style={novaPanelIconButton}
onClick={() => toggleNovaPanel(panel.id)}
>
{panel.isOpen ? (
<ChevronUp size={16} />
) : (
<ChevronDown size={16} />
)}
</button>

<button
type="button"
style={novaPanelCloseButton}
onClick={() => closeNovaPanel(panel.id)}
>
<X size={15} />
</button>
</div>
</div>

{panel.isOpen && (
<div style={novaPanelContent}>{panel.content}</div>
)}
</div>
))}
</div>
)}

<div style={novaPromptCard}>
  <div style={novaPromptTitle}>Mehr Klarheit?</div>
  <div style={novaPromptText}>
    Frag Nina direkt – sie zeigt dir genauer, ob du zu diesem Job passt,
    wo mögliche Risiken liegen und wie du deine Chancen verbessern kannst.
  </div>
</div>

</div>
</div>

<aside style={rightColumn}>
  <div
    className={activeMode === "write" ? "nina-scroll" : undefined}
    style={{
      ...panelRight,
      ...(activeMode === "write"
        ? {
            position: "sticky" as const,
            top: "24px",
            maxHeight: "calc(100vh - 48px)",
            overflowY: "auto" as const,
            overscrollBehavior: "contain" as const,
          }
        : null),
    }}
  >
    {/* IDLE: Initial state — 1:1 match with Application Hub chooser */}
    {activeMode === "idle" && (
      <div style={idleChooserWrap}>
        <div style={idleTitle}>Nina</div>
        <div style={idleDescription}>
          Nina hilft dir, deine Bewerbungsunterlagen zu erstellen, zu verbessern und auf den Job zuzuschneiden.
        </div>
        <div style={idleCoreStage}>
          <div style={idleAmbientGlow} />
          <div style={idleCoreGlowLarge} />
          <div style={idleCoreGlowSoft} />
          <div style={idleRingOuter} />
          <div style={idleRingMid} />
          <div style={idleRingInner} />
          <div style={idleArcOuter} />
          <div style={idleArcInner} />
          <div style={idleCoreDot} />
        </div>
        <div style={idleModeRow}>
          <button type="button" onClick={() => setActiveMode("write")} onMouseEnter={() => setHoveredButton("idle-write")} onMouseLeave={() => setHoveredButton(null)} style={hoveredButton === "idle-write" ? detailModeButtonHover : detailModeButtonBase}>
            Schreiben
          </button>
          <button type="button" onClick={() => setActiveMode("voice")} onMouseEnter={() => setHoveredButton("idle-voice")} onMouseLeave={() => setHoveredButton(null)} style={hoveredButton === "idle-voice" ? detailModeButtonHover : detailModeButtonBase}>
            <MiniWaveIcon />
            <span>Sprechen</span>
          </button>
        </div>
      </div>
    )}

    {activeMode === "write" && (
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
                Nina hilft dir, diesen Job schneller einzuordnen und zeigt dir bei Fragen direkt neue Antworten.
              </div>
            </div>
          </div>

          {/* Suggested prompts */}
          {novaResponses.length === 0 && (
            <div style={{ marginTop: "12px" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.08em", color: "rgba(255,255,255,0.32)", marginBottom: "8px" }}>STARTE DIREKT MIT</div>
              <div style={{ display: "grid", gap: "6px" }}>
                {suggestedPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    style={novaSuggestionButton}
                    onClick={() => runNovaPrompt(prompt)}
                    disabled={isNovaLoading}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Chat messages — same style as Application Hub */}
          {novaResponses.length > 0 && (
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
              {novaResponses.map((msg, i) => (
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
            </div>
          )}
        </div>

        {/* Input area — matches Application Hub style */}
        <div style={coachInputWrap}>
          <textarea
            value={coachInput}
            onChange={(e) => {
              setCoachInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${e.target.scrollHeight}px`;
            }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleNovaSend(); } }}
            placeholder="Was willst du wissen?"
            rows={1}
            style={coachTextarea}
          />
          <button
            type="button"
            style={primaryButtonWide}
            onClick={() => handleNovaSend()}
            disabled={isNovaLoading}
          >
            {isNovaLoading ? "Nina analysiert ..." : "An Nina senden"}
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("voice")}
            onMouseEnter={() => setHoveredButton("write-voice")}
            onMouseLeave={() => setHoveredButton(null)}
            style={getActionButtonStyle("write-voice")}
          >
            <MiniWaveIcon />
            <span>Mit Nina sprechen</span>
          </button>
        </div>
      </div>
    )}

    {activeMode === "voice" && (
      <div style={{ ...voiceOnlyWrap, minHeight: "auto", paddingTop: "16px", paddingBottom: "24px", gap: "0px" }}>
        <div style={voiceTopLabel}>VOICE MODE</div>
        <div style={{ ...voiceCoreTitle, marginBottom: "8px" }}>Nina Core</div>

        <div style={{ ...voiceCoreStage, height: "260px" }}>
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

        <div style={{ fontSize: "13px", lineHeight: 1.6, color: "rgba(255,255,255,0.48)", textAlign: "center", maxWidth: "260px", margin: "0 auto", padding: "0 8px" }}>
          Sag Nina, was du zu diesem Job wissen willst oder wo du unsicher bist. Je klarer deine Frage, desto besser kann sie dich unterst{"ü"}tzen.
        </div>

        <div style={{ marginTop: "18px", width: "100%" }}>
          <button
            type="button"
            onClick={() => setActiveMode("write")}
            onMouseEnter={() => setHoveredButton("voice-back")}
            onMouseLeave={() => setHoveredButton(null)}
            style={getActionButtonStyle("voice-back")}
          >
            Zur{"ü"}ck zum Schreiben
          </button>
        </div>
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

@keyframes fadeInUp {
0% {
opacity: 0;
transform: translateY(14px);
}
100% {
opacity: 1;
transform: translateY(0px);
}
}

textarea {
scrollbar-width: none;
}

textarea::-webkit-scrollbar {
display: none;
}

textarea::placeholder {
color: rgba(255,255,255,0.72);
font-size: 14px;
font-weight: 700;
letter-spacing: -0.02em;
}

textarea:focus {
border: 1px solid rgba(120,150,255,0.45);
box-shadow:
0 0 0 1px rgba(120,150,255,0.22),
0 0 16px rgba(120,150,255,0.12);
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

const jobActionInlineLink: React.CSSProperties = {
  color: "rgba(245,248,255,0.92)",
  fontSize: "13px",
  fontWeight: 600,
  textDecoration: "none",
};

const novaSuggestionsWrapTop: React.CSSProperties = {
  borderRadius: "18px",
  padding: "12px 14px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.025)",
  marginTop: "8px",
  marginBottom: "0px",
};
const rightWriteShell: React.CSSProperties = {
  display: "grid",
  gridTemplateRows: "auto auto",
};

const rightTopBlock: React.CSSProperties = {
  display: "grid",
  alignContent: "start",
  gap: "8px",
};

const rightMiddleZone: React.CSSProperties = {
  display: "grid",
  alignContent: "center",
  minHeight: "260px",
};

const jobDetailInputWrap: React.CSSProperties = {
  display: "grid",
  gap: "10px",
  alignContent: "end",
  marginTop: "34px",
};

const main: React.CSSProperties = {
padding: "18px 26px 60px",
maxWidth: "1580px",
margin: "0 auto",
};

const panelLeftNova: React.CSSProperties = {
  borderRadius: "30px",
  padding: "22px",
  border: "1px solid rgba(255,255,255,0.08)",
  background:
    "linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
  boxShadow:
    "0 24px 100px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
};

const leftNovaWrap: React.CSSProperties = {
  display: "grid",
  alignContent: "start",
};

const leftNovaActions: React.CSSProperties = {
  display: "grid",
  gap: "10px",
  marginTop: "18px",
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
border: "1px solid rgba(128,154,255,0.16)",
background:
"linear-gradient(180deg, rgba(85,117,255,0.10), rgba(255,255,255,0.03))",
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
gap: "10px",
maxWidth: "460px",
justifyItems: "end",
};

const activeJobRecommendation: React.CSSProperties = {
color: "rgba(255,255,255,0.78)",
fontSize: "14px",
lineHeight: 1.7,
textAlign: "right",
};

const layout: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "300px minmax(0, 1fr) 360px",
gap: "18px",
alignItems: "start",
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



const leftColumn: React.CSSProperties = {
position: "sticky",
top: "96px",
display: "grid",
gap: "16px",
alignSelf: "start",
};

const centerColumn: React.CSSProperties = {
minWidth: 0,
};

const rightColumn: React.CSSProperties = {
position: "sticky",
top: "96px",
alignSelf: "start",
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
borderRadius: "30px",
padding: "24px",
minHeight: "880px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
boxShadow:
"0 24px 100px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
};

const panelRight: React.CSSProperties = {
borderRadius: "28px",
padding: "24px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
boxShadow:
"0 24px 100px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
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

const sectionHeadingWrap: React.CSSProperties = {
display: "inline-grid",
justifyItems: "start",
marginBottom: "12px",
};

const sectionEyebrow: React.CSSProperties = {
color: "rgba(160,188,255,0.80)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "6px",
};

const sectionHeadingText: React.CSSProperties = {
fontSize: "17px",
fontWeight: 700,
letterSpacing: "-0.02em",
color: "rgba(246,248,255,0.97)",
};

const buttonInner: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
gap: "10px",
};



const leftActionText: React.CSSProperties = {
color: "rgba(255,255,255,0.78)",
fontSize: "15px",
lineHeight: 1.78,
marginBottom: "16px",
};

const leftActionButtons: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const leftPrimaryButton: React.CSSProperties = {
border: "none",
borderRadius: "16px",
padding: "15px 18px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
width: "100%",
boxShadow: "0 8px 28px rgba(90,130,255,0.22)",
};

const leftGhostButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "16px",
padding: "15px 18px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
width: "100%",
};

const docHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "14px",
marginBottom: "18px",
};

const reportTopMeta: React.CSSProperties = {
borderRadius: "999px",
padding: "10px 12px",
border: "1px solid rgba(128,160,255,0.18)",
background: "rgba(96,126,255,0.10)",
color: "#d8e6ff",
fontSize: "12px",
fontWeight: 700,
whiteSpace: "nowrap",
};

const topSummaryCard: React.CSSProperties = {
  borderRadius: "22px",
  padding: "16px 18px",
  border: "1px solid rgba(117,155,255,0.18)",
  background:
    "linear-gradient(180deg, rgba(96,130,255,0.12), rgba(255,255,255,0.03))",
  marginBottom: "18px",
};

const topSummaryTitle: React.CSSProperties = {
fontSize: "12px",
letterSpacing: "0.08em",
color: "rgba(160,188,255,0.82)",
marginBottom: "10px",
};

const topSummaryMain: React.CSSProperties = {
  fontSize: "18px",
  lineHeight: 1.35,
  fontWeight: 700,
  letterSpacing: "-0.03em",
  color: "rgba(246,248,255,0.98)",
  marginBottom: "6px",
};

const topSummarySub: React.CSSProperties = {
fontSize: "14px",
lineHeight: 1.7,
color: "rgba(255,255,255,0.74)",
};

const companyTopLayout: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "minmax(300px, 360px) minmax(0, 1fr)",
gap: "16px",
marginBottom: "18px",
alignItems: "stretch",
};

const factCardTall: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(117,155,255,0.16)",
background:
"linear-gradient(180deg, rgba(96,130,255,0.10), rgba(255,255,255,0.03))",
display: "flex",
flexDirection: "column",
justifyContent: "space-between",
};

const factGridTall: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "12px",
height: "100%",
};

const factItem: React.CSSProperties = {
borderRadius: "16px",
padding: "12px 13px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const factLabel: React.CSSProperties = {
fontSize: "11px",
letterSpacing: "0.08em",
color: "rgba(160,188,255,0.82)",
marginBottom: "6px",
};

const factValue: React.CSSProperties = {
fontSize: "14px",
lineHeight: 1.5,
fontWeight: 700,
color: "rgba(246,248,255,0.97)",
};

const companyTextStack: React.CSSProperties = {
display: "grid",
gap: "14px",
};

const overviewCard: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(117,155,255,0.16)",
background:
"linear-gradient(180deg, rgba(96,130,255,0.10), rgba(255,255,255,0.03))",
};

const overviewText: React.CSSProperties = {
color: "rgba(255,255,255,0.82)",
fontSize: "15px",
lineHeight: 1.8,
};

const overviewHint: React.CSSProperties = {
marginTop: "10px",
color: "rgba(255,255,255,0.58)",
fontSize: "13px",
lineHeight: 1.7,
};

const overviewBottomHint: React.CSSProperties = {
marginTop: "12px",
color: "rgba(160,188,255,0.78)",
fontSize: "13px",
lineHeight: 1.7,
};

const novaPanelsWrap: React.CSSProperties = {
display: "grid",
gap: "14px",
marginBottom: "18px",
};

const novaPanelCard: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(117,155,255,0.16)",
background:
"linear-gradient(180deg, rgba(96,130,255,0.10), rgba(255,255,255,0.03))",
animation: "fadeInUp 0.35s ease",
scrollMarginTop: "110px",
};

const novaPanelTop: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "start",
gap: "14px",
};

const novaPanelEyebrow: React.CSSProperties = {
fontSize: "11px",
letterSpacing: "0.08em",
color: "rgba(160,188,255,0.82)",
marginBottom: "6px",
};

const novaPanelTitle: React.CSSProperties = {
fontSize: "18px",
fontWeight: 700,
color: "rgba(246,248,255,0.97)",
marginBottom: "6px",
};

const novaPanelQuestion: React.CSSProperties = {
fontSize: "13px",
lineHeight: 1.6,
color: "rgba(255,255,255,0.58)",
};

const novaPanelActions: React.CSSProperties = {
display: "flex",
gap: "8px",
};

const novaPanelIconButton: React.CSSProperties = {
width: "34px",
height: "34px",
borderRadius: "10px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
display: "grid",
placeItems: "center",
};

const novaPanelCloseButton: React.CSSProperties = {
width: "34px",
height: "34px",
borderRadius: "10px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
display: "grid",
placeItems: "center",
};

const novaPanelContent: React.CSSProperties = {
marginTop: "14px",
fontSize: "15px",
lineHeight: 1.82,
color: "rgba(255,255,255,0.84)",
whiteSpace: "pre-wrap",
};

const novaPromptCard: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))",
marginTop: "4px",
};

const novaPromptTitle: React.CSSProperties = {
fontSize: "16px",
fontWeight: 700,
color: "rgba(245,248,255,0.96)",
marginBottom: "8px",
};

const novaPromptText: React.CSSProperties = {
fontSize: "14px",
lineHeight: 1.72,
color: "rgba(255,255,255,0.70)",
};

const revealedWrap: React.CSSProperties = {
display: "grid",
alignContent: "start",
};

const writeHeader: React.CSSProperties = {
display: "grid",
justifyItems: "center",
textAlign: "center",
marginBottom: "0px",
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

const rightHintBox: React.CSSProperties = {
borderRadius: "18px",
padding: "14px 16px",
border: "1px solid rgba(128,160,255,0.16)",
background:
"linear-gradient(180deg, rgba(96,126,255,0.10), rgba(255,255,255,0.03))",
marginBottom: "14px",
};

const rightHintTitle: React.CSSProperties = {
fontSize: "15px",
fontWeight: 700,
marginBottom: "8px",
};

const rightHintText: React.CSSProperties = {
color: "rgba(255,255,255,0.68)",
fontSize: "13px",
lineHeight: 1.68,
};

const novaSuggestionsWrap: React.CSSProperties = {
  borderRadius: "18px",
  padding: "12px 14px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.025)",
  marginBottom: "14px",
};

const novaSuggestionsTitle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
  marginBottom: "10px",
  color: "rgba(245,248,255,0.96)",
};

const novaSuggestionsGrid: React.CSSProperties = {
display: "grid",
gap: "8px",
};

const novaSuggestionButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "14px",
padding: "11px 12px",
background: "rgba(255,255,255,0.03)",
color: "rgba(240,244,255,0.90)",
cursor: "pointer",
fontSize: "13px",
fontWeight: 600,
textAlign: "left",
lineHeight: 1.5,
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
  gap: "8px",
  marginTop: "auto",
  paddingTop: "14px",
};

const coachTextarea: React.CSSProperties = {
width: "100%",
resize: "none",
minHeight: "38px",
height: "38px",
borderRadius: "12px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.025))",
color: "white",
padding: "9px 14px",
fontFamily:
"-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
fontSize: "13px",
fontWeight: 600,
lineHeight: 1.5,
letterSpacing: "-0.01em",
outline: "none",
overflow: "hidden",
};

const primaryButtonWide: React.CSSProperties = {
border: "none",
borderRadius: "12px",
padding: "10px 14px",
background:
"linear-gradient(135deg, rgba(140,170,255,1), rgba(80,120,255,0.9))",
color: "white",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
width: "100%",
letterSpacing: "-0.01em",
boxShadow: "0 6px 20px rgba(90,130,255,0.22)",
};

const actionButtonBase: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "12px",
padding: "10px 14px",
background:
"linear-gradient(180deg, rgba(52,58,74,0.9), rgba(34,38,50,0.92))",
color: "rgba(232,238,248,0.88)",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
width: "100%",
display: "flex",
alignItems: "center",
justifyContent: "center",
gap: "10px",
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

// Idle panel styles — 1:1 copy from Application Hub chooser
const idleChooserWrap: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "space-between",
  textAlign: "center",
  paddingTop: "24px",
  paddingBottom: "16px",
  flex: 1,
};
const idleTitle: React.CSSProperties = {
  color: "rgba(242,246,255,0.98)",
  fontSize: "30px",
  fontWeight: 700,
  letterSpacing: "-0.05em",
  marginBottom: "10px",
};
const idleDescription: React.CSSProperties = {
  color: "rgba(255,255,255,0.66)",
  fontSize: "14px",
  lineHeight: 1.75,
  maxWidth: "300px",
  marginBottom: "22px",
};
const idleCoreStage: React.CSSProperties = {
  position: "relative",
  width: "100%",
  height: "360px",
  display: "grid",
  placeItems: "center",
  overflow: "visible",
  marginBottom: "18px",
};
const idleAmbientGlow: React.CSSProperties = {
  position: "absolute", width: "620px", height: "420px", left: "50%", top: "52%",
  transform: "translate(-50%, -50%)", borderRadius: "50%",
  background: "radial-gradient(circle, rgba(86,132,255,0.18), rgba(86,132,255,0.06) 42%, transparent 72%)",
  filter: "blur(52px)", pointerEvents: "none",
};
const idleCoreGlowLarge: React.CSSProperties = {
  position: "absolute", width: "300px", height: "300px", borderRadius: "50%",
  background: "radial-gradient(circle, rgba(126,176,255,0.16), transparent 72%)",
  filter: "blur(18px)", pointerEvents: "none",
};
const idleCoreGlowSoft: React.CSSProperties = {
  position: "absolute", width: "200px", height: "200px", borderRadius: "50%",
  background: "radial-gradient(circle, rgba(255,255,255,0.14), transparent 72%)",
  filter: "blur(8px)", pointerEvents: "none",
};
const idleRingOuter: React.CSSProperties = {
  position: "absolute", width: "220px", height: "220px", borderRadius: "50%",
  border: "1px solid rgba(170,204,255,0.16)", pointerEvents: "none",
};
const idleRingMid: React.CSSProperties = {
  position: "absolute", width: "156px", height: "156px", borderRadius: "50%",
  border: "1px solid rgba(170,204,255,0.13)", pointerEvents: "none",
};
const idleRingInner: React.CSSProperties = {
  position: "absolute", width: "102px", height: "102px", borderRadius: "50%",
  border: "1px solid rgba(170,204,255,0.10)", pointerEvents: "none",
};
const idleArcOuter: React.CSSProperties = {
  position: "absolute", width: "246px", height: "246px", borderRadius: "50%",
  borderTop: "1px solid rgba(144,184,255,0.16)", borderLeft: "1px solid rgba(144,184,255,0.05)",
  borderRight: "1px solid transparent", borderBottom: "1px solid transparent",
  transform: "rotate(18deg)", animation: "orbitSpin 14s linear infinite", pointerEvents: "none",
};
const idleArcInner: React.CSSProperties = {
  position: "absolute", width: "178px", height: "178px", borderRadius: "50%",
  borderRight: "1px solid rgba(178,216,255,0.14)", borderBottom: "1px solid rgba(178,216,255,0.05)",
  borderTop: "1px solid transparent", borderLeft: "1px solid transparent",
  transform: "rotate(-26deg)", animation: "orbitSpinReverse 10s linear infinite", pointerEvents: "none",
};
const idleCoreDot: React.CSSProperties = {
  width: "42px", height: "42px", borderRadius: "50%",
  background: "radial-gradient(circle at 30% 30%, #ffffff, #dbe9ff 34%, #9cc1ff 66%, #4c75ff 100%)",
  boxShadow: "0 0 44px rgba(111,156,255,0.62), 0 0 120px rgba(111,156,255,0.18)",
  animation: "coreFloat 5s ease-in-out infinite", zIndex: 5, pointerEvents: "none",
};
const idleModeRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "10px",
  width: "100%",
  marginTop: "auto",
};

// Mode chooser buttons — matches Application Hub modeButtonBase/Hover
const detailModeButtonBase: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "16px",
  padding: "13px 14px",
  background: "linear-gradient(180deg, rgba(52,58,74,0.9), rgba(34,38,50,0.92))",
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
const detailModeButtonHover: React.CSSProperties = {
  ...detailModeButtonBase,
  border: "1px solid rgba(116,146,255,0.22)",
  background: "linear-gradient(180deg, rgba(58,78,132,0.92), rgba(40,54,96,0.92))",
  color: "rgba(244,248,255,0.98)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 24px rgba(34,52,110,0.18)",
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

const voiceInfoText: React.CSSProperties = {
color: "rgba(255,255,255,0.66)",
fontSize: "14px",
lineHeight: 1.7,
maxWidth: "292px",
marginBottom: "16px",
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
