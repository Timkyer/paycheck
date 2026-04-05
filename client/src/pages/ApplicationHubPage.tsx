import { useMemo, useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";
import { sendChatMessage } from "../api/api";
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

// Generate document via OpenAI backend
async function handleGenerate(type: "cv" | "coverLetter" | "interviewPrep" | "strategy") {
  setIsLoading(true);
  try {
    let text = "";
    if (type === "cv") text = await nina.generateServerCV();
    else if (type === "coverLetter") text = await nina.generateServerCoverLetter();
    else if (type === "interviewPrep") text = await nina.generateServerInterview();
    else if (type === "strategy") text = await nina.generateServerStrategy();

    setAiDocs((prev) => ({ ...prev, [type]: text }));
    // Auto-select the generated doc
    setSelectedDoc(type);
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
const [isLoading, setIsLoading] = useState(false);
const [aiDocs, setAiDocs] = useState<AIApplicationData | null>(aiApplication);
const [hubMode, setHubMode] = useState<HubMode>("idle");
const [hoveredButton, setHoveredButton] = useState<string | null>(null);
const [appMessages, setAppMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
const appMessagesEndRef = useRef<HTMLDivElement | null>(null);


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
Berlin, Deutschland · +49 000 0000000 · max@example.com · LinkedIn auf Anfrage

KURZPROFIL
Motivierte, strukturierte und lernstarke Persönlichkeit mit klarer Ausrichtung auf ${roleName}. Ich bringe eine hohe Eigenmotivation, schnelle Auffassungsgabe und einen professionellen Anspruch an Zuverlässigkeit, Kommunikation und Qualität mit. Besonders stark bin ich darin, neue Inhalte schnell zu verstehen, Aufgaben sauber zu priorisieren und mich mit Fokus und Ernsthaftigkeit in neue Arbeitsbereiche einzuarbeiten. Mein Ziel ist es, Verantwortung zu übernehmen, schnell Mehrwert zu liefern und mich in einem leistungsorientierten Umfeld kontinuierlich weiterzuentwickeln.

BEWERBUNGSFOKUS
${roleContext}

RELEVANTE KOMPETENZEN
- Strukturierte und saubere Arbeitsweise
- Schnelle Einarbeitung in neue Themen und Prozesse
- Hohe Lernbereitschaft und Eigeninitiative
- Professionelle und klare Kommunikation
- Verlässlichkeit in der Umsetzung von Aufgaben
- Gutes Priorisieren und sauberes Nachhalten
- Anpassungsfähigkeit in dynamischen Umfeldern
- Lösungsorientiertes Denken und ruhiges Auftreten

BERUFSRELEVANTE ERFAHRUNG
Projektnahe und strukturierte Mitarbeit
- Mitarbeit an vorbereitenden, organisatorischen und inhaltlichen Aufgaben
- Informationen recherchiert, geordnet und verständlich aufbereitet
- Aufgaben zuverlässig und termingerecht umgesetzt
- Auf klare Kommunikation, Genauigkeit und saubere Übergaben geachtet
- Schnelle Aufnahme neuer Anforderungen und eigenständige Anpassung an Abläufe

Selbstständige Arbeitsweise
- Eigenverantwortliches Bearbeiten von Aufgabenpaketen
- Überblick über Prioritäten behalten und Aufgaben sinnvoll strukturieren
- Hoher Anspruch an Verbindlichkeit und Ergebnisqualität
- Bereitschaft, Verantwortung zu übernehmen und sich in bestehende Prozesse einzufügen
- Fokus auf professionelles Auftreten und nachhaltige Weiterentwicklung

STÄRKEN
- Lernbereit
- Motiviert
- Kommunikationsstark
- Strukturiert
- Anpassungsfähig
- Zuverlässig
- Verantwortungsbewusst
- Lösungsorientiert

ARBEITSWEISE
Ich arbeite organisiert, konzentriert und mit einem hohen Anspruch an Klarheit und Qualität. Mir ist wichtig, Aufgaben nicht nur oberflächlich zu erledigen, sondern wirklich zu verstehen, worauf es ankommt. Dadurch kann ich mich schnell in neue Rollen einfinden und zuverlässig Ergebnisse liefern.

BERUFLICHES ZIEL
Ich suche eine Position, in der ich mich fachlich weiterentwickeln, Verantwortung übernehmen und mit einer starken Lernkurve zu einem professionellen Team beitragen kann. Besonders attraktiv sind Rollen, in denen Struktur, Eigeninitiative, Zuverlässigkeit und Kommunikation geschätzt werden.

EMPFEHLUNG VON NINA
Dieser Lebenslauf ist bereits klar, hochwertig und recruiter-freundlich aufgebaut. Für maximale Erfolgsquote sollte er jetzt noch direkter auf Aufgaben, Anforderungen, Keywords und Sprache der konkreten Zielstelle angepasst werden.`,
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
id: "prep",
eyebrow: "INTERVIEW PREP",
title: "Interview Vorbereitung",
content:
aiApplication?.interviewPrep ||
`INTERVIEW VORBEREITUNG FÜR ${roleName}

ZIEL
Im Interview soll klar werden, dass du motiviert, lernstark, professionell und verantwortungsbewusst bist. Die Antworten müssen nicht künstlich perfekt klingen – sie müssen klar, glaubwürdig, ruhig und strukturiert wirken.

TYPISCHE FRAGEN
- Warum möchten Sie genau diesen Job?
- Warum haben Sie sich bei unserem Unternehmen beworben?
- Was bringen Sie konkret für diese Rolle mit?
- Was sind Ihre größten Stärken?
- Wie gehen Sie mit neuen Anforderungen um?
- Wo möchten Sie sich in den nächsten 1–2 Jahren entwickeln?
- Warum sollten wir uns für Sie entscheiden?

NINA ANTWORTSTRUKTUR
1. Motivation klar benennen
2. Relevante Stärke oder Haltung nennen
3. Ein kurzes Beispiel oder eine nachvollziehbare Begründung geben
4. Die Verbindung zur Rolle herstellen
5. Die Aussage mit einem professionellen Schlusssatz abrunden

BEISPIEL – WARUM DIESER JOB?
Mich interessiert diese Position besonders, weil sie Verantwortung, Entwicklung und eine klare Lernkurve miteinander verbindet. Genau in so einem Umfeld kann ich meine strukturierte Arbeitsweise, meine Lernbereitschaft und meine Motivation besonders gut einbringen. Ich suche bewusst eine Rolle, in der ich mich schnell einarbeiten und Schritt für Schritt mehr Verantwortung übernehmen kann.

BEISPIEL – WAS SIND IHRE STÄRKEN?
Zu meinen größten Stärken gehören meine strukturierte Arbeitsweise, meine Verlässlichkeit und meine schnelle Auffassungsgabe. Wenn ich neue Aufgaben bekomme, arbeite ich mich intensiv ein und versuche immer, nicht nur korrekt zu arbeiten, sondern wirklich zu verstehen, worauf es ankommt. Dadurch kann ich auch in neuen Situationen schnell sicherer werden.

BEISPIEL – WARUM SOLLTEN WIR SIE EINSTELLEN?
Weil ich Motivation, Ernsthaftigkeit und Lernfähigkeit mitbringe. Ich arbeite mich schnell ein, gehe Aufgaben strukturiert an und bringe einen hohen Anspruch an Zuverlässigkeit und Qualität mit. Ich bin überzeugt, dass ich mich schnell in Ihr Umfeld einfinden und Ihr Team gut unterstützen kann.

EXTRA HINWEIS
${
activeJob?.recommendation ||
"Nina kann deine Antworten noch gezielter auf Rolle, Firma, Sprache der Stellenanzeige und wahrscheinliche Recruiter-Fragen zuschneiden."
}`,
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

const visibleDoc =
  aiDocs && (aiDocs as any)[selectedDoc]
    ? {
        id: selectedDoc,
        eyebrow: fallbackDoc.eyebrow,
        title: fallbackDoc.title,
        content: (aiDocs as any)[selectedDoc],
      }
    : fallbackDoc;

// Dynamic left sections created by Nina
const [dynamicSections, setDynamicSections] = useState<{ id: string; title: string; eyebrow: string; content: string }[]>([]);

// Classify user request
function classifyRequest(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("erstelle") || lower.includes("generiere") || lower.includes("create") || lower.includes("schreibe")) {
    if (lower.includes("lebenslauf") || lower.includes("cv")) return "generate_cv";
    if (lower.includes("anschreiben") || lower.includes("cover")) return "generate_cover";
    if (lower.includes("interview")) return "generate_interview";
    if (lower.includes("strategie") || lower.includes("strategy")) return "generate_strategy";
    if (lower.includes("follow") || lower.includes("email")) return "create_section";
    if (lower.includes("fragen") || lower.includes("questions")) return "create_section";
    return "generate_new";
  }
  if (lower.includes("verbessere") || lower.includes("optimiere") || lower.includes("überarbeite") || lower.includes("rewrite") || lower.includes("improve") || lower.includes("stärker") || lower.includes("kürzer") || lower.includes("formeller")) return "improve_existing";
  if (lower.includes("risik") || lower.includes("schwäch") || lower.includes("lücke") || lower.includes("gap") || lower.includes("missing")) return "explain_risks";
  if (lower.includes("passt") || lower.includes("fit") || lower.includes("warum")) return "explain_fit";
  if (lower.includes("gehalt") || lower.includes("salary")) return "create_section";
  return "answer";
}

async function handleSendToNina(directText?: string) {
  const userText = (directText || coachInput).trim();
  if (!userText || isLoading) return;
  setCoachInput("");
  setAppMessages((prev) => [...prev, { role: "user", text: userText }]);
  setIsLoading(true);

  const action = classifyRequest(userText);

  try {
    // Build rich context
    const profileCtx = [
      nina.profile.goal?.length ? `Richtung: ${nina.profile.goal.join(", ")}` : "",
      nina.profile.likes?.length ? `Stärken: ${nina.profile.likes.join(", ")}` : "",
      nina.profile.dislikes?.length ? `No-Gos: ${nina.profile.dislikes.join(", ")}` : "",
      nina.profile.workStyle?.length ? `Arbeitsstil: ${nina.profile.workStyle.join(", ")}` : "",
      nina.profile.background?.length ? `Hintergrund: ${nina.profile.background.join(", ")}` : "",
    ].filter(Boolean).join("\n");

    const prevMsgs = appMessages.slice(-6).map((m) => `${m.role === "user" ? "Nutzer" : "Nina"}: ${m.text}`).join("\n");

    const currentDocContent = visibleDoc.content.slice(0, 500);

    const systemInstruction = action === "improve_existing"
      ? `Verbessere das aktuelle Dokument "${selectedDoc}" basierend auf der Anfrage. Gib den verbesserten Text zurück. Nicht nur beschreiben, sondern den neuen Text direkt liefern.`
      : action.startsWith("generate_")
      ? `Generiere den angeforderten Inhalt vollständig. Gib professionellen, strukturierten Text zurück.`
      : action === "create_section"
      ? `Erstelle den angeforderten neuen Abschnitt. Gib strukturierten Inhalt zurück.`
      : action === "explain_risks"
      ? `Analysiere Risiken und Lücken für diesen Job basierend auf dem Nutzerprofil. Sei ehrlich und konstruktiv.`
      : action === "explain_fit"
      ? `Erkläre warum dieser Job zum Nutzerprofil passt. Sei spezifisch und nutze die Profildaten.`
      : `Antworte direkt und hilfreich im Kontext des Application Hub.`;

    const context = `
${systemInstruction}

NUTZERPROFIL:
${profileCtx || "Noch nicht vollständig"}

AKTIVER JOB: ${activeJob?.title || "kein Job"} bei ${activeJob?.company || "nicht gesetzt"}
AKTUELLES DOKUMENT: ${selectedDoc}
AKTUELLER INHALT (Auszug): ${currentDocContent}

BISHERIGES GESPRÄCH:
${prevMsgs || "Noch keine Nachrichten"}

AKTION: ${action}
ANFRAGE: ${userText}
`;

    const data = await sendChatMessage(context);
    const reply = data?.reply || "Nina konnte gerade nicht antworten.";
    setAppMessages((prev) => [...prev, { role: "assistant", text: reply }]);

    // Execute action based on classification
    if (action === "improve_existing" && reply.length > 50) {
      // Update the current document with Nina's improved version
      setAiDocs((prev) => ({ ...prev, [selectedDoc]: reply }));
    }

    if (action === "generate_cv") {
      const cv = await nina.generateServerCV();
      setAiDocs((prev) => ({ ...prev, cv }));
      setSelectedDoc("cv");
    } else if (action === "generate_cover") {
      const cl = await nina.generateServerCoverLetter();
      setAiDocs((prev) => ({ ...prev, coverLetter: cl }));
      setSelectedDoc("coverLetter");
    } else if (action === "generate_interview") {
      const ip = await nina.generateServerInterview();
      setAiDocs((prev) => ({ ...prev, interviewPrep: ip }));
      setSelectedDoc("interviewPrep");
    } else if (action === "generate_strategy") {
      const st = await nina.generateServerStrategy();
      setAiDocs((prev) => ({ ...prev, strategy: st }));
      setSelectedDoc("strategy");
    }

    if (action === "create_section" && reply.length > 30) {
      // Create a new dynamic section on the left
      const sectionId = `dynamic_${Date.now()}`;
      const lower = userText.toLowerCase();
      let title = "Neuer Abschnitt";
      let eyebrow = "NINA";
      if (lower.includes("interview")) { title = "Interview Vorbereitung"; eyebrow = "INTERVIEW"; }
      else if (lower.includes("strategie") || lower.includes("strategy")) { title = "Bewerbungsstrategie"; eyebrow = "STRATEGIE"; }
      else if (lower.includes("gehalt") || lower.includes("salary")) { title = "Gehaltsargumentation"; eyebrow = "GEHALT"; }
      else if (lower.includes("follow") || lower.includes("email")) { title = "Follow-up Email"; eyebrow = "FOLLOW-UP"; }
      else if (lower.includes("fragen") || lower.includes("questions")) { title = "Fragen an Recruiter"; eyebrow = "FRAGEN"; }
      else if (lower.includes("risik") || lower.includes("gap")) { title = "Lücken & Risiken"; eyebrow = "ANALYSE"; }

      setDynamicSections((prev) => [...prev, { id: sectionId, title, eyebrow, content: reply }]);
    }

    if (data?.application) {
      setAiDocs(data.application);
    }
  } catch (e) {
    console.error("Application error", e);
    setAppMessages((prev) => [...prev, { role: "assistant", text: "Es gab ein Problem. Versuche es nochmal." }]);
  } finally {
    setIsLoading(false);
    setTimeout(() => appMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }
}

const idleWriteHovered = hoveredButton === "idle-write";
const idleVoiceHovered = hoveredButton === "idle-voice";
const writeVoiceHovered = hoveredButton === "write-voice";
const voiceBackHovered = hoveredButton === "voice-back";


function handleCopy() {
navigator.clipboard.writeText(visibleDoc.content).catch(() => {});
}


function applyPrompt(prompt: string) {
if (hubMode === "idle") setHubMode("write");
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


<div style={docActions}>
  <button
    type="button"
    onClick={() => window.open(jobActionLinks.apply, "_blank")}
    style={applyButtonTop}
  >
    Jetzt bewerben
  </button>
</div>
</div>


<pre style={docBody}>{visibleDoc.content}</pre>
</div>
</div>


<aside style={rightColumn}>
  <div style={{ ...panelRight, minHeight: hubMode === "idle" ? "auto" : hubMode === "write" ? "840px" : "auto" }}>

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
          <button type="button" onClick={() => setHubMode("write")} onMouseEnter={() => setHoveredButton("idle-write")} onMouseLeave={() => setHoveredButton(null)} style={idleWriteHovered ? modeButtonHover : modeButtonBase}>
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
            </div>
          </div>

          {appMessages.length > 0 && (
            <div style={{ maxHeight: "320px", overflowY: "auto", display: "grid", gap: "8px", marginTop: "14px", padding: "4px 0" }}>
              {appMessages.map((msg, i) => (
                <div key={i} style={{
                  padding: "10px 14px",
                  borderRadius: msg.role === "user" ? "14px 14px 6px 14px" : "14px 14px 14px 6px",
                  fontSize: "14px", lineHeight: 1.55, whiteSpace: "pre-wrap" as const,
                  ...(msg.role === "user"
                    ? { background: "linear-gradient(135deg, rgba(232,241,255,0.10), rgba(210,226,255,0.05))", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.88)" }
                    : { background: "linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(245,248,255,0.86)" }),
                }}>
                  <div style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.08em", color: msg.role === "user" ? "rgba(160,188,255,0.5)" : "rgba(160,188,255,0.7)", marginBottom: "3px" }}>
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
          <textarea value={coachInput} onChange={(e) => { setCoachInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }} placeholder="Was soll Nina für dich tun?" rows={1} style={coachTextarea} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendToNina(); } }} />
          <button type="button" style={primaryButtonWide} onClick={handleSendToNina} disabled={isLoading}>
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
        <button type="button" onClick={() => setHubMode("write")} onMouseEnter={() => setHoveredButton("voice-back")} onMouseLeave={() => setHoveredButton(null)} style={voiceBackHovered ? actionButtonHover : actionButtonBase}>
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
padding: "18px 26px 60px",
maxWidth: "1580px",
margin: "0 auto",
};

const applyButtonTop: React.CSSProperties = {
  border: "none",
  borderRadius: "14px",
  padding: "12px 16px",
  background:
    "linear-gradient(135deg, rgba(140,170,255,1), rgba(80,120,255,0.9))",
  color: "white",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: 700,
  boxShadow: "0 6px 18px rgba(90,130,255,0.25)",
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
borderRadius: "30px",
padding: "22px",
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
gap: "14px",
marginBottom: "18px",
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
"-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', sans-serif",
fontSize: "15px",
lineHeight: 1.78,
color: "rgba(255,255,255,0.86)",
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


