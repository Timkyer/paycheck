import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { sendChatMessage } from "../api/api";
import { useAuth } from "../context/AuthContext";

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

type JobSuggestion = {
title: string;
match: number;
focus: string;
reason: string;
};

const initialAnalysis: AnalysisState = {
title: "Richtung wird erkannt",
fitScore: 24,
summary:
"Nova sammelt erste Signale aus deinem Input und beginnt daraus eine Richtung und ein Profilbild abzuleiten.",
profileStage: "Erstkontakt",
strengths: ["Motiviert"],
directions: ["Orientierung", "Erstgespräch"],
skillGaps: ["Ziel genauer formulieren"],
nextQuestions: [
"Was ist dein Zieljob?",
"Was interessiert dich beruflich am meisten?",
],
};

export default function NovaStart() {
const navigate = useNavigate();
const { user, isAuthenticated } = useAuth();

const [messages, setMessages] = useState<Message[]>([]);
const [liveJobDecision, setLiveJobDecision] = useState<any>(null);
const [input, setInput] = useState("");
const [typing, setTyping] = useState(false);
const [showChat, setShowChat] = useState(false);
const [showSideIntel, setShowSideIntel] = useState(false);

const topRef = useRef<HTMLDivElement | null>(null);
const chatRef = useRef<HTMLDivElement | null>(null);
const endRef = useRef<HTMLDivElement | null>(null);

useEffect(() => {
const greeting =
isAuthenticated && user
? `Hallo ${user.firstName}, willkommen zurück. Wollen wir da weitermachen, wo wir aufgehört haben?`
: "Hallo, ich bin Nova. Ich bin für dich zuständig, um dich voll und ganz zu unterstützen.";

setMessages([
{
id: crypto.randomUUID(),
role: "assistant",
text: greeting,
},
]);
}, [isAuthenticated, user]);

const conversationText = useMemo(
() => messages.map((m) => m.text).join(" "),
[messages]
);

const inputAnalysis = useMemo(
() => buildAnalysis(input || conversationText),
[input, conversationText]
);

const activeAnalysis = input.trim()
? inputAnalysis
: buildAnalysis(conversationText);

const profileProgress = useMemo(() => {
const userCount = messages.filter((m) => m.role === "user").length;
const inputBoost = Math.min(12, Math.floor(input.trim().length / 15));
return Math.min(96, 22 + userCount * 11 + inputBoost);
}, [messages, input]);

const suggestedReplies = useMemo(() => {
const lastAssistant = [...messages]
.reverse()
.find((m) => m.role === "assistant");
return getSuggestedReplies(
lastAssistant?.text || "",
activeAnalysis,
conversationText
);
}, [messages, activeAnalysis, conversationText]);

const profileIntel = useMemo(() => {
const lines: string[] = [];
lines.push(`> Profilstatus: ${activeAnalysis.profileStage}`);
lines.push(`> Aktuelle Hauptrichtung: ${activeAnalysis.title}`);
lines.push(`> Karriere-Fit: ${activeAnalysis.fitScore}%`);
lines.push(`> Erkannte Stärken: ${activeAnalysis.strengths.join(" · ")}`);
lines.push(`> Relevante Richtungen: ${activeAnalysis.directions.join(" · ")}`);
lines.push(
`> Offene Entwicklungsfelder: ${activeAnalysis.skillGaps.join(" · ")}`
);
lines.push(
`> Nächste sinnvolle Fragen: ${activeAnalysis.nextQuestions.join(" / ")}`
);
lines.push(`> Profilfortschritt: ${profileProgress}% aufgebaut`);
return lines;
}, [activeAnalysis, profileProgress]);

const jobIntel = useMemo(() => {
const jobs = buildJobSuggestions(activeAnalysis, conversationText);
return jobs.map(
(job) =>
`> ${job.title}\n Passung: ${job.match}% · Fokus: ${job.focus}\n Warum passend: ${job.reason}`
);
}, [activeAnalysis, conversationText]);

useEffect(() => {
endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
}, [messages, typing]);

function openVoiceMode() {
if (!isAuthenticated) {
navigate("/login");
return;
}

setShowSideIntel(true);
}

function openChat() {
if (!isAuthenticated) {
navigate("/login");
return;
}

setShowChat(true);
setShowSideIntel(true);

setTimeout(() => {
const y = chatRef.current?.getBoundingClientRect().top
? window.scrollY + chatRef.current!.getBoundingClientRect().top - 24
: 0;

window.scrollTo({
top: y,
behavior: "smooth",
});
}, 120);
}

function scrollToTop() {
topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function submitMessage(rawText: string) {
const value = rawText.trim();
if (!value || typing) return;

const userMessage: Message = {
id: crypto.randomUUID(),
role: "user",
text: value,
};

setMessages((prev) => [...prev, userMessage]);
setInput("");
setTyping(true);
setShowSideIntel(true);

try {
const data = await sendChatMessage(value);
setLiveJobDecision(data.jobDecision);

const reply: Message = {
id: crypto.randomUUID(),
role: "assistant",
text:
data.reply ||
"Ich habe deine Nachricht verstanden, aber gerade keine Antwort erhalten.",
};

setMessages((prev) => [...prev, reply]);
} catch {
const errorReply: Message = {
id: crypto.randomUUID(),
role: "assistant",
text:
"Es gab gerade ein Problem mit der Verbindung. Bitte versuche es gleich nochmal.",
};

setMessages((prev) => [...prev, errorReply]);
} finally {
setTyping(false);
}
}

async function handleSend() {
await submitMessage(input);
}

function handleSuggestionClick(value: string) {
submitMessage(value);
}

function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
if (e.key === "Enter" && !e.shiftKey) {
e.preventDefault();
handleSend();
}
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<section ref={topRef} style={topSection}>
<div style={heroAmbientLeft} />
<div style={heroAmbientRight} />

<div style={eyebrow}>
<span style={eyebrowDot} />
NOVA COGNITIVE INTERFACE
</div>

<div style={heroIntelGrid}>
<div style={heroIntelColumnLeft}>
{showSideIntel ? (
<IntelPanel
title="MÖGLICHE JOBANGEBOTE"
lines={jobIntel}
typing={typing}
/>
) : (
<GhostIntel title="MÖGLICHE JOBANGEBOTE" />
)}
</div>

<div style={heroCenter}>
<div style={coreWrap}>
<div style={coreAura} />
<div style={coreOuterGlow} />
<div style={ringLarge} />
<div style={ringMedium} />
<div style={ringSmall} />

<div style={orbitOne}>
<div style={orbitDotLarge} />
</div>

<div style={orbitTwo}>
<div style={orbitDotSmall} />
</div>

<div style={orbitThree}>
<div style={orbitDotMini} />
</div>

<div style={corePulse} />
<div style={core} />
</div>

<div style={voiceLaunchCard}>
<button style={voiceLaunchButton} onClick={openVoiceMode}>
<span style={voiceLaunchWaveWrap}>
<span
style={{
...voiceLaunchWave,
height: "16px",
animationDelay: "0s",
}}
/>
<span
style={{
...voiceLaunchWave,
height: "28px",
animationDelay: "0.12s",
}}
/>
<span
style={{
...voiceLaunchWave,
height: "40px",
animationDelay: "0.24s",
}}
/>
<span
style={{
...voiceLaunchWave,
height: "24px",
animationDelay: "0.36s",
}}
/>
<span
style={{
...voiceLaunchWave,
height: "14px",
animationDelay: "0.48s",
}}
/>
</span>
<span style={voiceLaunchText}>Mit Nova sprechen</span>
</button>
</div>

<div style={heroDivider} />

<button style={chatEntryButton} onClick={openChat}>
Lieber chatten
</button>
</div>

<div style={heroIntelColumnRight}>
{showSideIntel ? (
<IntelPanel
title="PROFILANALYSE"
lines={profileIntel}
typing={typing}
/>
) : (
<GhostIntel title="PROFILANALYSE" />
)}
</div>
</div>
</section>

{showChat && (
<>
<div style={guideWrap}>
<div style={guideLine} />
</div>

<section ref={chatRef} style={workspace}>
<div style={chatShell}>
<div style={chatShellGlow} />

<div style={chatHeader}>
<div style={chatHeaderLeft}>
<div style={chatAvatar}>
<div style={chatAvatarInner} />
</div>

<div>
<div style={chatTitle}>Nova</div>
<div style={chatSubTitle}>Cognitive dialogue active</div>
</div>
</div>

<div style={headerMeta}>
<MetaPill label="Profil" value={`${profileProgress}%`} />
<MetaPill
label="Status"
value={typing ? "Analysiert" : "Bereit"}
/>
</div>
</div>

<div style={messagesScroller}>
<div style={messagesColumn}>
{messages.map((message, index) => {
const isLastAssistant =
message.role === "assistant" &&
index ===
[...messages]
.map((m) => m.role)
.lastIndexOf("assistant");

return (
<div key={message.id}>
<MessageBubble
role={message.role}
text={message.text}
/>

{isLastAssistant &&
!typing &&
suggestedReplies.length > 0 && (
<div style={suggestionsWrap}>
{suggestedReplies.map((suggestion) => (
<button
key={suggestion}
onClick={() =>
handleSuggestionClick(suggestion)
}
style={suggestionChip}
>
{suggestion}
</button>
))}
</div>
)}
</div>
);
})}

{typing && (
<div
style={{
display: "flex",
justifyContent: "flex-start",
}}
>
<div style={assistantBubble}>
<div style={typingRow}>
<span style={typingDot} />
<span style={typingDotDelay1} />
<span style={typingDotDelay2} />
</div>
</div>
</div>
)}

<div ref={endRef} />
</div>
</div>

<div style={inputZone}>
<div style={inputRow}>
<div style={voiceReturnShell}>
<div style={voiceEyebrow}>VOICE MODE</div>

<button onClick={scrollToTop} style={voiceCoreButton}>
<div style={voiceWaveWrap}>
<span
style={{
...voiceWave,
height: "16px",
animationDelay: "0s",
}}
/>
<span
style={{
...voiceWave,
height: "28px",
animationDelay: "0.12s",
}}
/>
<span
style={{
...voiceWave,
height: "40px",
animationDelay: "0.24s",
}}
/>
<span
style={{
...voiceWave,
height: "26px",
animationDelay: "0.36s",
}}
/>
<span
style={{
...voiceWave,
height: "14px",
animationDelay: "0.48s",
}}
/>
</div>
</button>
</div>

<div style={inputZoneInner}>
<textarea
value={input}
onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
setInput(e.currentTarget.value)
}
onKeyDown={handleKeyDown}
placeholder="Beschreibe deine Situation, dein Ziel oder was du suchst..."
rows={1}
style={textarea}
/>

<button onClick={handleSend} style={sendButton}>
Senden
</button>
</div>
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

<div style={scoreArea}>
<CircleProgress value={activeAnalysis.fitScore} />

<div>
<div style={analysisFeatureTitle}>Karriere Fit</div>
<div style={analysisFeatureText}>
{activeAnalysis.summary}
</div>
</div>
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
<div
style={{
...progressFill,
width: `${profileProgress}%`,
}}
/>
</div>
<div style={progressText}>
{profileProgress}% aufgebaut
</div>
</AnalysisSection>
</aside>
</section>
</>
)}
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

@keyframes pulseRing {
0%, 100% { transform: scale(0.96); opacity: 0.4; }
50% { transform: scale(1.04); opacity: 0.9; }
}

@keyframes coreFloat {
0%, 100% { transform: translateY(0px) scale(1); }
25% { transform: translateY(-4px) scale(1.02); }
50% { transform: translateY(-9px) scale(1.05); }
75% { transform: translateY(-3px) scale(1.01); }
}

@keyframes glowPulse {
0%, 100% { opacity: 0.68; transform: scale(0.96); }
50% { opacity: 1; transform: scale(1.08); }
}

@keyframes typingPulse {
0%, 100% { opacity: 0.35; transform: translateY(0px); }
50% { opacity: 1; transform: translateY(-2px); }
}

@keyframes waveBounce {
0%, 100% { transform: scaleY(0.65); opacity: 0.65; }
50% { transform: scaleY(1.2); opacity: 1; }
}

@keyframes intelFade {
0% { opacity: 0.25; transform: translateY(6px); }
100% { opacity: 1; transform: translateY(0px); }
}
`}
</style>
</div>
);
}

function IntelPanel({
title,
lines,
typing,
}: {
title: string;
lines: string[];
typing: boolean;
}) {
return (
<div style={intelPanel}>
<div style={intelTop}>
<span style={intelTitle}>{title}</span>
<span style={intelStatus}>
<span style={intelStatusDot} />
{typing ? "aktualisiert" : "live"}
</span>
</div>

<div style={intelBody}>
{lines.map((line, index) => (
<div
key={`${title}-${index}-${line}`}
style={{ ...intelLine, animationDelay: `${index * 0.08}s` }}
>
{line}
</div>
))}
</div>
</div>
);
}

function GhostIntel({ title }: { title: string }) {
return (
<div style={ghostIntel}>
<div style={ghostIntelTitle}>{title}</div>
<div style={ghostLine} />
<div style={{ ...ghostLine, width: "92%" }} />
<div style={{ ...ghostLine, width: "78%" }} />
<div style={{ ...ghostLine, width: "86%" }} />
</div>
);
}

function CircleProgress({ value }: { value: number }) {
const size = 110;
const stroke = 4;
const radius = (size - stroke) / 2;
const circumference = 2 * Math.PI * radius;
const progress = Math.max(0, Math.min(100, value));
const offset = circumference - (progress / 100) * circumference;

return (
<div style={circleWrap}>
<svg
width={size}
height={size}
viewBox={`0 0 ${size} ${size}`}
style={circleSvg}
>
<circle
cx={size / 2}
cy={size / 2}
r={radius}
fill="transparent"
stroke="rgba(255,255,255,0.10)"
strokeWidth={stroke}
/>
<circle
cx={size / 2}
cy={size / 2}
r={radius}
fill="transparent"
stroke="rgba(255,255,255,0.96)"
strokeWidth={stroke}
strokeLinecap="round"
strokeDasharray={circumference}
strokeDashoffset={offset}
transform={`rotate(-90 ${size / 2} ${size / 2})`}
style={{
filter: "drop-shadow(0 0 4px rgba(255,255,255,0.22))",
}}
/>
</svg>

<div style={circleCenter}>
<span style={circleText}>{value}%</span>
</div>
</div>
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

function buildJobSuggestions(
analysis: AnalysisState,
conversationText: string
): JobSuggestion[] {
const text = conversationText.toLowerCase();

if (
analysis.title === "Marketing" ||
text.includes("marketing") ||
text.includes("content") ||
text.includes("social media")
) {
return [
{
title: "Content-Marketing Assistenz",
match: Math.max(62, analysis.fitScore),
focus: "Content / Kommunikation",
reason: "passt zu Kommunikation, Kreativität und Markenfokus",
},
{
title: "Social-Media Koordination",
match: Math.max(58, analysis.fitScore - 2),
focus: "Social / Brand",
reason: "passt zu Sichtbarkeit, Kampagnen und digitalen Formaten",
},
{
title: "Junior Brand Management",
match: Math.max(54, analysis.fitScore - 4),
focus: "Marke / Strategie",
reason: "passt zu Markenverständnis und strukturierter Entwicklung",
},
];
}

if (
analysis.title === "Development" ||
text.includes("react") ||
text.includes("frontend") ||
text.includes("developer")
) {
return [
{
title: "Frontend Developer",
match: Math.max(66, analysis.fitScore),
focus: "React / UI",
reason: "passt zu technischem Denken und klarer Entwicklungsrichtung",
},
{
title: "Junior Web Engineer",
match: Math.max(60, analysis.fitScore - 2),
focus: "Web / Produkt",
reason: "passt zu digitalem Bauen und Lernbereitschaft",
},
{
title: "UI Implementierungs-Developer",
match: Math.max(57, analysis.fitScore - 5),
focus: "Interface / Frontend",
reason: "passt zu Frontend, Struktur und visueller Umsetzung",
},
];
}

if (
analysis.title === "Vertrieb / Business Development" ||
text.includes("vertrieb") ||
text.includes("sales") ||
text.includes("kunden")
) {
return [
{
title: "Business Development Associate",
match: Math.max(64, analysis.fitScore),
focus: "Wachstum / Kunden",
reason: "passt zu Kommunikation, Dynamik und Zielorientierung",
},
{
title: "Sales Development Representative",
match: Math.max(61, analysis.fitScore - 2),
focus: "Sales / Outreach",
reason: "passt zu Kontaktstärke und Ergebnisfokus",
},
{
title: "Account Executive Trainee",
match: Math.max(56, analysis.fitScore - 6),
focus: "Kunde / Umsatz",
reason: "passt zu Kundenkontakt und Business-Fokus",
},
];
}

if (
analysis.title === "Design / Creative" ||
text.includes("design") ||
text.includes("ux") ||
text.includes("ui")
) {
return [
{
title: "Junior UX Designer",
match: Math.max(60, analysis.fitScore),
focus: "UX / Produkt",
reason: "passt zu visueller Richtung und Nutzerfokus",
},
{
title: "Creative Interface Designer",
match: Math.max(58, analysis.fitScore - 2),
focus: "UI / Creative",
reason: "passt zu Gestaltung, Interface und Ideenstärke",
},
{
title: "Brand Design Assistenz",
match: Math.max(54, analysis.fitScore - 4),
focus: "Marke / Visual",
reason: "passt zu Kreativität und visueller Markenarbeit",
},
];
}

return [
{
title: "Junior Projektassistenz",
match: Math.max(50, analysis.fitScore),
focus: "Allgemein / Einstieg",
reason: "passt zu erstem Profilaufbau und breiter Orientierung",
},
{
title: "Operations Support Associate",
match: Math.max(48, analysis.fitScore - 2),
focus: "Struktur / Prozesse",
reason: "passt zu Entwicklung, Verantwortung und Einstieg",
},
{
title: "Karriere-Einstiegsmöglichkeit",
match: Math.max(46, analysis.fitScore - 4),
focus: "Orientierung",
reason: "passt zu früher Phase und offener Richtungsfindung",
},
];
}

function getSuggestedReplies(
lastAssistantText: string,
analysis: AnalysisState,
conversationText: string
) {
const text = `${lastAssistantText} ${conversationText}`.toLowerCase();

if (
text.includes("zieljob") ||
text.includes("welchen job") ||
text.includes("was suchst du")
) {
return [
"Ich will in Marketing arbeiten",
"Ich suche etwas im Vertrieb",
"Ich will in Richtung Design gehen",
];
}

if (
text.includes("erfahrung") ||
text.includes("schon gemacht") ||
text.includes("hast du schon")
) {
return [
"Ich habe erste praktische Erfahrung",
"Noch nicht viel, aber ich lerne schnell",
"Ich habe schon in einem ähnlichen Bereich gearbeitet",
];
}

if (analysis.title === "Marketing") {
return [
"Mich interessiert Social Media",
"Ich will eher Content machen",
"Brand und Kommunikation passen zu mir",
];
}

if (analysis.title === "Development") {
return [
"Ich arbeite schon mit React",
"Frontend interessiert mich am meisten",
"Ich will mich technisch weiterentwickeln",
];
}

if (analysis.title === "Vertrieb / Business Development") {
return [
"Ich arbeite gern mit Menschen",
"Kundenkontakt liegt mir",
"Sales könnte gut zu mir passen",
];
}

if (analysis.title === "Design / Creative") {
return [
"Ich mag visuelle Gestaltung",
"UX interessiert mich",
"Ich will kreative Arbeit machen",
];
}

return [
"Ich will meinen Traumjob finden",
"Ich bin mir noch nicht ganz sicher",
"Hilf mir die richtige Richtung zu finden",
];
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
"Nova erkennt aktuell die stärksten Signale in Richtung Marketing, Content, Brand oder Kommunikation.";
directions.add("Marketing");
directions.add("Content");
directions.add("Brand");
directions.add("Kommunikation");
strengths.add("Kreativ");
strengths.add("Kommunikativ");
skillGaps.add("Tools benennen");
skillGaps.add("Richtung schärfen");
nextQuestions.add(
"Welche Marketing-Richtung interessiert dich am meisten?"
);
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
"Nova erkennt kommunikative und zielorientierte Muster mit starker Tendenz zu Vertrieb oder Business Development.";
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
"Nova erkennt technisches Potenzial und eine klare Tendenz zu Entwicklung, digitalem Bauen und strukturiertem Problemlösen.";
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
"Nova erkennt visuelle und kreative Signale mit Potenzial in Design, UX oder digitaler Gestaltung.";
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
padding: "18px 34px 60px",
maxWidth: "1680px",
margin: "0 auto",
};

const topSection: React.CSSProperties = {
minHeight: "84vh",
display: "grid",
placeItems: "center",
textAlign: "center",
position: "relative",
overflow: "hidden",
};

const heroIntelGrid: React.CSSProperties = {
width: "100%",
display: "grid",
gridTemplateColumns: "390px minmax(0, 1fr) 390px",
gap: "28px",
alignItems: "center",
};

const heroIntelColumnLeft: React.CSSProperties = {
display: "flex",
justifyContent: "center",
};

const heroIntelColumnRight: React.CSSProperties = {
display: "flex",
justifyContent: "center",
};

const heroCenter: React.CSSProperties = {
display: "grid",
justifyItems: "center",
alignContent: "center",
};

const intelPanel: React.CSSProperties = {
width: "100%",
minHeight: "430px",
borderRadius: "28px",
padding: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow:
"0 18px 60px rgba(0,0,0,0.20), inset 0 1px 0 rgba(255,255,255,0.04)",
backdropFilter: "blur(14px)",
textAlign: "left",
overflow: "hidden",
};

const intelTop: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "10px",
marginBottom: "14px",
};

const intelTitle: React.CSSProperties = {
color: "rgba(173,197,255,0.92)",
fontSize: "13px",
letterSpacing: "0.12em",
fontWeight: 600,
};

const intelStatus: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
color: "rgba(255,255,255,0.68)",
fontSize: "12px",
};

const intelStatusDot: React.CSSProperties = {
width: "7px",
height: "7px",
borderRadius: "50%",
background: "#d8e7ff",
boxShadow: "0 0 12px rgba(216,231,255,0.82)",
};

const intelBody: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const intelLine: React.CSSProperties = {
color: "rgba(228,236,255,0.9)",
fontSize: "14px",
lineHeight: 1.8,
whiteSpace: "pre-wrap",
animation: "intelFade 0.34s ease forwards",
};

const ghostIntel: React.CSSProperties = {
width: "100%",
minHeight: "430px",
borderRadius: "28px",
padding: "18px",
border: "1px solid rgba(255,255,255,0.06)",
background: "rgba(255,255,255,0.018)",
textAlign: "left",
opacity: 0.55,
};

const ghostIntelTitle: React.CSSProperties = {
color: "rgba(173,197,255,0.72)",
fontSize: "13px",
letterSpacing: "0.12em",
marginBottom: "18px",
fontWeight: 600,
};

const ghostLine: React.CSSProperties = {
width: "100%",
height: "10px",
borderRadius: "999px",
background: "rgba(255,255,255,0.06)",
marginBottom: "12px",
};

const heroAmbientLeft: React.CSSProperties = {
position: "absolute",
left: "-180px",
top: "8%",
width: "360px",
height: "360px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(97,129,255,0.18), transparent 70%)",
filter: "blur(8px)",
pointerEvents: "none",
};

const heroAmbientRight: React.CSSProperties = {
position: "absolute",
right: "-180px",
top: "14%",
width: "360px",
height: "360px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(97,129,255,0.12), transparent 70%)",
filter: "blur(10px)",
pointerEvents: "none",
};

const eyebrow: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "11px 18px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.78)",
fontSize: "13px",
letterSpacing: "0.08em",
marginBottom: "26px",
backdropFilter: "blur(8px)",
};

const eyebrowDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#d7e5ff",
boxShadow: "0 0 14px rgba(215,229,255,0.95)",
};

const coreWrap: React.CSSProperties = {
position: "relative",
height: "320px",
display: "grid",
placeItems: "center",
marginBottom: "18px",
};

const coreAura: React.CSSProperties = {
position: "absolute",
width: "380px",
height: "380px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(84,122,255,0.22), transparent 68%)",
filter: "blur(12px)",
animation: "glowPulse 4.8s ease-in-out infinite",
};

const coreOuterGlow: React.CSSProperties = {
position: "absolute",
width: "470px",
height: "470px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(90,120,255,0.08), transparent 72%)",
filter: "blur(24px)",
};

const ringLarge: React.CSSProperties = {
position: "absolute",
width: "330px",
height: "330px",
borderRadius: "50%",
border: "1px solid rgba(140,170,255,0.16)",
animation: "pulseRing 5s ease-in-out infinite",
};

const ringMedium: React.CSSProperties = {
position: "absolute",
width: "258px",
height: "258px",
borderRadius: "50%",
border: "1px solid rgba(140,170,255,0.12)",
animation: "pulseRing 5s ease-in-out infinite",
animationDelay: "0.6s",
};

const ringSmall: React.CSSProperties = {
position: "absolute",
width: "184px",
height: "184px",
borderRadius: "50%",
border: "1px solid rgba(140,170,255,0.10)",
animation: "pulseRing 5s ease-in-out infinite",
animationDelay: "1.2s",
};

const orbitOne: React.CSSProperties = {
position: "absolute",
width: "292px",
height: "292px",
animation: "orbitSpin 10s linear infinite",
};

const orbitTwo: React.CSSProperties = {
position: "absolute",
width: "226px",
height: "226px",
animation: "orbitSpinReverse 7s linear infinite",
};

const orbitThree: React.CSSProperties = {
position: "absolute",
width: "164px",
height: "164px",
animation: "orbitSpin 6s linear infinite",
};

const orbitDotLarge: React.CSSProperties = {
position: "absolute",
top: "0",
left: "50%",
transform: "translateX(-50%)",
width: "10px",
height: "10px",
borderRadius: "50%",
background: "#dce8ff",
boxShadow: "0 0 18px rgba(220,232,255,0.95)",
};

const orbitDotSmall: React.CSSProperties = {
position: "absolute",
right: "0",
top: "50%",
transform: "translateY(-50%)",
width: "8px",
height: "8px",
borderRadius: "50%",
background: "rgba(188,214,255,0.9)",
boxShadow: "0 0 16px rgba(188,214,255,0.9)",
};

const orbitDotMini: React.CSSProperties = {
position: "absolute",
left: "12px",
top: "18px",
width: "6px",
height: "6px",
borderRadius: "50%",
background: "rgba(235,242,255,0.88)",
boxShadow: "0 0 12px rgba(235,242,255,0.82)",
};

const corePulse: React.CSSProperties = {
position: "absolute",
width: "124px",
height: "124px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(255,255,255,0.18), transparent 70%)",
filter: "blur(8px)",
};

const core: React.CSSProperties = {
width: "108px",
height: "108px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #bad3ff 36%, #5e87ff 72%, #3152c9 100%)",
boxShadow:
"0 0 90px rgba(111,156,255,0.56), 0 0 180px rgba(111,156,255,0.18)",
animation: "coreFloat 5.2s ease-in-out infinite",
zIndex: 4,
};

const voiceLaunchCard: React.CSSProperties = {
width: "100%",
maxWidth: "500px",
marginBottom: "18px",
};

const voiceLaunchButton: React.CSSProperties = {
width: "100%",
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
gap: "18px",
padding: "24px 30px",
borderRadius: "28px",
border: "1px solid rgba(255,255,255,0.10)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.028))",
color: "white",
cursor: "pointer",
boxShadow:
"0 14px 40px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.04)",
backdropFilter: "blur(12px)",
};

const voiceLaunchWaveWrap: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "5px",
height: "34px",
};

const voiceLaunchWave: React.CSSProperties = {
width: "5px",
borderRadius: "999px",
background: "rgba(255,255,255,0.95)",
animation: "waveBounce 1.2s ease-in-out infinite",
};

const voiceLaunchText: React.CSSProperties = {
fontSize: "28px",
fontWeight: 600,
letterSpacing: "-0.02em",
};

const heroDivider: React.CSSProperties = {
width: "220px",
height: "1px",
background:
"linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75), rgba(255,255,255,0))",
marginBottom: "18px",
};

const chatEntryButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
borderRadius: "999px",
padding: "16px 24px",
fontSize: "16px",
fontWeight: 400,
cursor: "pointer",
backdropFilter: "blur(10px)",
};

const guideWrap: React.CSSProperties = {
width: "100%",
display: "flex",
justifyContent: "center",
marginBottom: "26px",
};

const guideLine: React.CSSProperties = {
width: "2px",
height: "92px",
background:
"linear-gradient(180deg, rgba(255,255,255,0), rgba(255,255,255,0.62), rgba(255,255,255,0.96))",
borderRadius: "999px",
};

const workspace: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "minmax(0, 1fr) 420px",
gap: "18px",
alignItems: "start",
};

const chatShell: React.CSSProperties = {
borderRadius: "34px",
padding: "20px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.024))",
boxShadow:
"0 24px 84px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.04)",
minHeight: "790px",
display: "flex",
flexDirection: "column",
position: "relative",
overflow: "hidden",
backdropFilter: "blur(14px)",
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
position: "relative",
zIndex: 1,
};

const chatHeaderLeft: React.CSSProperties = {
display: "flex",
alignItems: "center",
gap: "12px",
};

const chatAvatar: React.CSSProperties = {
width: "44px",
height: "44px",
borderRadius: "50%",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
display: "grid",
placeItems: "center",
};

const chatAvatarInner: React.CSSProperties = {
width: "12px",
height: "12px",
borderRadius: "50%",
background: "#dce8ff",
boxShadow: "0 0 16px rgba(220,232,255,0.95)",
};

const chatTitle: React.CSSProperties = {
fontSize: "22px",
fontWeight: 700,
};

const chatSubTitle: React.CSSProperties = {
color: "rgba(255,255,255,0.5)",
fontSize: "14px",
};

const headerMeta: React.CSSProperties = {
display: "flex",
gap: "10px",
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
minHeight: 0,
overflowY: "auto",
paddingRight: "6px",
position: "relative",
zIndex: 1,
};

const messagesColumn: React.CSSProperties = {
display: "grid",
gap: "16px",
alignContent: "start",
paddingTop: "8px",
};

const suggestionsWrap: React.CSSProperties = {
display: "flex",
flexWrap: "wrap",
gap: "10px",
marginTop: "12px",
marginLeft: "2px",
};

const suggestionChip: React.CSSProperties = {
padding: "10px 14px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.10)",
background: "rgba(255,255,255,0.04)",
color: "rgba(255,255,255,0.90)",
fontSize: "13px",
cursor: "pointer",
};

const assistantBubble: React.CSSProperties = {
maxWidth: "80%",
padding: "20px 20px",
borderRadius: "22px 22px 22px 12px",
background:
"linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.035))",
color: "white",
border: "1px solid rgba(255,255,255,0.08)",
fontSize: "16px",
lineHeight: 1.72,
};

const userBubble: React.CSSProperties = {
maxWidth: "72%",
padding: "16px 20px",
borderRadius: "22px 22px 12px 22px",
background:
"linear-gradient(135deg, rgba(235,243,255,1), rgba(213,228,255,0.96))",
color: "#0f1324",
border: "1px solid rgba(255,255,255,0.18)",
fontSize: "16px",
lineHeight: 1.64,
};

const typingRow: React.CSSProperties = {
display: "flex",
gap: "8px",
alignItems: "center",
};

const typingDot: React.CSSProperties = {
width: "9px",
height: "9px",
borderRadius: "50%",
background: "#dce8ff",
animation: "typingPulse 1s ease-in-out infinite",
};

const typingDotDelay1: React.CSSProperties = {
...typingDot,
animationDelay: "0.15s",
};

const typingDotDelay2: React.CSSProperties = {
...typingDot,
animationDelay: "0.3s",
};

const inputZone: React.CSSProperties = {
marginTop: "16px",
borderTop: "1px solid rgba(255,255,255,0.08)",
paddingTop: "16px",
position: "relative",
zIndex: 1,
};

const inputRow: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "150px minmax(0, 1fr)",
gap: "12px",
alignItems: "stretch",
};

const voiceReturnShell: React.CSSProperties = {
borderRadius: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
textAlign: "center",
display: "flex",
flexDirection: "column",
justifyContent: "center",
height: "100%",
minHeight: "68px",
padding: "10px",
};

const voiceEyebrow: React.CSSProperties = {
color: "rgba(154,182,255,0.9)",
fontSize: "10px",
letterSpacing: "0.08em",
marginBottom: "8px",
};

const voiceCoreButton: React.CSSProperties = {
width: "100%",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"radial-gradient(circle at 50% 30%, rgba(113,150,255,0.16), rgba(255,255,255,0.02))",
padding: "10px 8px",
cursor: "pointer",
minHeight: "48px",
};

const voiceWaveWrap: React.CSSProperties = {
height: "28px",
display: "flex",
justifyContent: "center",
alignItems: "center",
gap: "5px",
};

const voiceWave: React.CSSProperties = {
width: "4px",
borderRadius: "999px",
background: "rgba(255,255,255,0.95)",
animation: "waveBounce 1.2s ease-in-out infinite",
};

const inputZoneInner: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr auto",
gap: "10px",
alignItems: "stretch",
};

const textarea: React.CSSProperties = {
minHeight: "68px",
maxHeight: "190px",
resize: "vertical",
borderRadius: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02))",
color: "white",
padding: "18px 18px",
outline: "none",
fontSize: "15px",
fontWeight: 400,
lineHeight: 1.7,
fontFamily:
'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
};

const sendButton: React.CSSProperties = {
border: "1px solid rgba(138,168,255,0.18)",
cursor: "pointer",
padding: "11px 15px",
borderRadius: "16px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.92), rgba(75,109,241,0.80))",
color: "white",
fontSize: "13px",
fontWeight: 400,
minWidth: "72px",
};

const analysisShell: React.CSSProperties = {
borderRadius: "34px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.048), rgba(255,255,255,0.024))",
boxShadow:
"0 22px 74px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04)",
position: "sticky",
top: "92px",
minHeight: "fit-content",
overflow: "hidden",
backdropFilter: "blur(14px)",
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
position: "relative",
zIndex: 1,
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
fontWeight: 500,
marginBottom: "18px",
position: "relative",
zIndex: 1,
};

const scoreArea: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "110px 1fr",
gap: "18px",
alignItems: "center",
marginBottom: "24px",
position: "relative",
zIndex: 1,
};

const circleWrap: React.CSSProperties = {
width: "110px",
height: "110px",
position: "relative",
display: "grid",
placeItems: "center",
};

const circleSvg: React.CSSProperties = {
display: "block",
};

const circleCenter: React.CSSProperties = {
position: "absolute",
inset: 0,
display: "grid",
placeItems: "center",
pointerEvents: "none",
};

const circleText: React.CSSProperties = {
color: "white",
fontSize: "22px",
fontWeight: 400,
textShadow: "0 0 8px rgba(255,255,255,0.22)",
};

const analysisFeatureTitle: React.CSSProperties = {
fontSize: "17px",
fontWeight: 500,
marginBottom: "8px",
};

const analysisFeatureText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.75,
};

const analysisSection: React.CSSProperties = {
marginBottom: "22px",
position: "relative",
zIndex: 1,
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
color: "rgba(255,255,255,0.82)",
fontSize: "14px",
fontWeight: 400,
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
fontSize: "13px",
color: "rgba(255,255,255,0.82)",
fontWeight: 400,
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
color: "rgba(255,255,255,0.84)",
fontSize: "13px",
lineHeight: 1.6,
fontWeight: 400,
};

const progressTrack: React.CSSProperties = {
height: "10px",
width: "100%",
borderRadius: "999px",
background: "rgba(255,255,255,0.08)",
overflow: "hidden",
};

const progressFill: React.CSSProperties = {
height: "100%",
borderRadius: "999px",
background: "linear-gradient(90deg, #6e93ff, #a8c1ff)",
};

const progressText: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "13px",
marginTop: "8px",
};