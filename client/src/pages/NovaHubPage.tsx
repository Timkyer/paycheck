import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";

type JobItem = {
id: string;
title: string;
company: string;
location: string;
type: string;
salary: string;
match: string;
locked: boolean;
};

type ConversationItem = {
id: string;
title: string;
subtitle: string;
};

type LiveStage = "listening" | "thinking" | "matching" | "profile" | "market";

type LiveSignal = {
id: string;
label: string;
value: string;
};

type LiveJobPreview = {
id: string;
title: string;
company: string;
match: string;
};

type LiveProfilePoint = {
id: string;
label: string;
};

export default function NovaHubPage() {
const navigate = useNavigate();
const { user } = useAuth();
const isPremium = !!user?.isPremium;

const [query, setQuery] = useState("");
const [hasSearched, setHasSearched] = useState(false);
const [focusMode, setFocusMode] = useState(false);

const [liveStage, setLiveStage] = useState<LiveStage>("listening");
const [livePulse, setLivePulse] = useState(0);

const liveSignals: LiveSignal[] = [
{
id: "s1",
label: "Audio",
value: liveStage === "listening" ? "wird erfasst" : "erkannt",
},
{
id: "s2",
label: "Intent",
value:
liveStage === "thinking"
? "wird analysiert"
: liveStage === "matching" ||
liveStage === "profile" ||
liveStage === "market"
? "verstanden"
: "wartet",
},
{
id: "s3",
label: "Profil",
value:
liveStage === "profile" || liveStage === "market"
? "wird aufgebaut"
: "vorbereitet",
},
{
id: "s4",
label: "Markt",
value: liveStage === "market" ? "wird gescannt" : "bereit",
},
];

const liveJobs: LiveJobPreview[] = [
{
id: "j1",
title: "UX Designer Remote",
company: "Orbit Studio",
match: "96%",
},
{
id: "j2",
title: "Growth Marketing Associate",
company: "Nina Scale",
match: "92%",
},
{
id: "j3",
title: "Frontend Developer",
company: "Blue Systems",
match: "94%",
},
];

const liveProfilePoints: LiveProfilePoint[] = [
{ id: "p1", label: "Kommunikation" },
{ id: "p2", label: "Kreativität" },
{ id: "p3", label: "Struktur" },
{ id: "p4", label: "Remote Fit" },
];

const jobs = useMemo(() => {
const base = buildMockJobs(query);

if (isPremium) {
return base.map((job) => ({
...job,
locked: false,
}));
}

return base.map((job, index) => ({
...job,
locked: index > 0,
}));
}, [query, isPremium]);

useEffect(() => {
window.scrollTo(0, 0);
}, []);

useEffect(() => {
if (!focusMode) {
setLiveStage("listening");
setLivePulse(0);
return;
}

window.scrollTo({ top: 0, behavior: "smooth" });

setLiveStage("listening");
setLivePulse(18);

const t1 = setTimeout(() => {
setLiveStage("thinking");
setLivePulse(36);
}, 1200);

const t2 = setTimeout(() => {
setLiveStage("matching");
setLivePulse(58);
}, 2600);

const t3 = setTimeout(() => {
setLiveStage("profile");
setLivePulse(78);
}, 4100);

const t4 = setTimeout(() => {
setLiveStage("market");
setLivePulse(96);
}, 5600);

return () => {
clearTimeout(t1);
clearTimeout(t2);
clearTimeout(t3);
clearTimeout(t4);
};
}, [focusMode]);

const recentConversations: ConversationItem[] = [
{
id: "c1",
title: "Marketing Karriere",
subtitle: "Letzte Analyse fortsetzen",
},
{
id: "c2",
title: "Remote UX Jobs",
subtitle: "Gespeicherte Richtung öffnen",
},
{
id: "c3",
title: "Sales & Business",
subtitle: "Vorheriges Gespräch laden",
},
{
id: "c4",
title: "Profil verbessern",
subtitle: "Nina Empfehlung ansehen",
},
];

function handleSearch(e: React.FormEvent) {
e.preventDefault();
if (!query.trim()) return;
setHasSearched(true);
setFocusMode(true);
window.scrollTo({ top: 0, behavior: "smooth" });
}

function handlePremiumClick() {
navigate("/premium");
}

function handleStartVoice() {
setFocusMode(true);
window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleStartChat() {
navigate("/chat");
}

function handleOpenVoiceCall() {
navigate("/voice");
}

function handleResetFocus() {
setFocusMode(false);
window.scrollTo({ top: 0, behavior: "smooth" });
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<div style={layout(focusMode)}>
{!focusMode ? (
<aside style={leftSidebar(false)}>
<div style={sidebarCard}>
<div style={sidebarEyebrow}>RECENT</div>
<div style={sidebarTitle}>Letzte Gespräche</div>
<div style={sidebarText}>
Greife schnell auf frühere Nina-Verläufe zu und setze direkt da
an, wo du aufgehört hast.
</div>

<div style={conversationList}>
{recentConversations.map((item) => (
<button
key={item.id}
type="button"
onClick={() => navigate("/chat")}
style={conversationItem}
>
<div style={conversationTitle}>{item.title}</div>
<div style={conversationSubtitle}>{item.subtitle}</div>
</button>
))}
</div>
</div>

<div style={sidebarCard}>
<div style={sidebarEyebrow}>ACCOUNT</div>
<div style={sidebarTitle}>Dein Status</div>

<div style={statusRow}>
<span style={statusLabel}>Plan</span>
<span style={statusValue}>
{isPremium ? "Premium" : "Free"}
</span>
</div>

<div style={statusRow}>
<span style={statusLabel}>Profil</span>
<span style={statusValue}>
{user?.firstName
? `${user.firstName} ${user.lastName || ""}`.trim()
: "Nutzer"}
</span>
</div>

<div style={statusRow}>
<span style={statusLabel}>Ort</span>
<span style={statusValue}>
{user?.city || "Nicht gesetzt"}
</span>
</div>

{!isPremium ? (
<button
type="button"
onClick={handlePremiumClick}
style={sidebarButton}
>
Premium freischalten
</button>
) : (
<button
type="button"
onClick={() => navigate("/profile")}
style={sidebarButtonAlt}
>
Profil öffnen
</button>
)}
</div>
</aside>
) : null}

<div style={centerColumn}>
<section style={heroCard(focusMode)}>
{!focusMode ? (
<div style={heroTopBadge}>
<span style={heroDot} />
NINA CORE
</div>
) : null}

{!focusMode ? (
<>
<div style={coreWrap(false)}>
<div style={animatedRing(290, 0.16, "0s")} />
<div style={animatedRing(230, 0.13, "0.8s")} />
<div style={animatedRing(174, 0.1, "1.5s")} />
<div style={animatedRing(122, 0.08, "2.2s")} />

<div style={coreGlow(false)} />
<div style={scanRingOuter(false)} />
<div style={scanRingMid(false)} />
<div style={scanRingInner(false)} />

<div style={techArcOne(false)} />
<div style={techArcTwo(false)} />
<div style={techArcThree(false)} />

<div style={coreCenter(false)} />
</div>

<h1 style={heroTitle}>Finde deinen nächsten Job mit Nina</h1>

<p style={heroText}>
Willkommen zurück
{user?.firstName ? `, ${user.firstName}` : ""}. Beschreibe
kurz, was du suchst, und Nina aktiviert direkt den nächsten
Schritt für dich.
</p>

<form onSubmit={handleSearch} style={searchForm}>
<input
value={query}
onChange={(e) => setQuery(e.target.value)}
placeholder="z. B. Marketing in Berlin, UX Design Remote oder Frontend Developer"
style={searchInput}
/>
<button type="submit" style={searchButton}>
Job-Matches finden
</button>
</form>

<div style={heroActionRow}>
<button
type="button"
onClick={handleStartVoice}
style={primaryVoiceButton}
>
<span style={waveWrap}>
<span
style={{
...waveBar,
height: "10px",
animationDelay: "0s",
}}
/>
<span
style={{
...waveBar,
height: "18px",
animationDelay: "0.12s",
}}
/>
<span
style={{
...waveBar,
height: "24px",
animationDelay: "0.24s",
}}
/>
<span
style={{
...waveBar,
height: "15px",
animationDelay: "0.36s",
}}
/>
</span>
Mit Nina sprechen
</button>

<button
type="button"
onClick={handleStartChat}
style={secondaryCta}
>
Lieber mit Nina schreiben
</button>

{!isPremium ? (
<button
type="button"
onClick={handlePremiumClick}
style={ghostButton}
>
Premium ansehen
</button>
) : null}
</div>
</>
) : (
<div style={focusShell}>
<div style={focusSideColumn}>
<div style={focusPanelLarge}>
<div style={focusPanelEyebrow}>PROFILE ANALYSIS</div>
<div style={focusPanelTitle}>
Nina baut dein Profil live auf
</div>
<div style={focusPanelText}>
Während Nina zuhört und analysiert, werden Muster,
Arbeitsstil, Stärken und Karriere-Richtung in Echtzeit
verdichtet.
</div>

<div style={focusProfileMeterWrap}>
<div style={focusProfileMeterTrack}>
<div
style={{
...focusProfileMeterFill,
width: `${livePulse}%`,
}}
/>
</div>
<div style={focusProfileMeterText}>
{livePulse}% aufgebaut
</div>
</div>

<div style={focusProfileChipWrap}>
{liveProfilePoints.map((point) => (
<div
key={point.id}
style={{
...focusProfileChip,
opacity:
liveStage === "profile" ||
liveStage === "market"
? 1
: 0.5,
}}
>
{point.label}
</div>
))}
</div>
</div>

<div style={focusPanelMedium}>
<div style={focusPanelEyebrow}>SIGNALS</div>
<div style={focusSignalStack}>
{liveSignals.map((signal) => (
<div key={signal.id} style={focusSignalRow}>
<span style={focusSignalRowLabel}>
{signal.label}
</span>
<span style={focusSignalRowValue}>
{signal.value}
</span>
</div>
))}
</div>
</div>
</div>

<div style={focusCenterStage}>
<div style={focusCenterCoreWrap}>
<div style={animatedRing(390, 0.16, "0s")} />
<div style={animatedRing(312, 0.13, "0.8s")} />
<div style={animatedRing(236, 0.1, "1.5s")} />

<div style={coreGlow(true)} />
<div style={scanRingOuter(true)} />
<div style={scanRingMid(true)} />
<div style={scanRingInner(true)} />

<div style={techArcOne(true)} />
<div style={techArcTwo(true)} />
<div style={techArcThree(true)} />

<div style={focusLightBeamOne} />
<div style={focusLightBeamTwo} />
<div style={focusLightBeamThree} />
<div style={focusLightGlowOuter} />

<div style={coreCenter(true)} />
</div>

<div style={focusThinkingHeaderCenter}>
<div style={focusThinkingEyebrow}>NINA COGNITION</div>
<div style={focusThinkingStatusCenter}>
<span style={focusThinkingDot} />
{liveStage === "listening" && "Hört zu"}
{liveStage === "thinking" && "Analysiert"}
{liveStage === "matching" && "Findet Matches"}
{liveStage === "profile" && "Baut Profil"}
{liveStage === "market" && "Scannt den Markt"}
</div>
</div>

<div style={focusLiveLineCenter}>
{liveStage === "listening" &&
"Nina erfasst gerade deine Sprache und strukturiert den Input in Echtzeit."}
{liveStage === "thinking" &&
"Nina analysiert Absicht, Richtung und relevante Signale aus deiner Anfrage."}
{liveStage === "matching" &&
"Nina priorisiert passende Job-Angebote und bewertet deren Relevanz."}
{liveStage === "profile" &&
"Nina baut parallel dein Profilbild, Stärken und Karriere-Richtung auf."}
{liveStage === "market" &&
"Nina scannt den Markt, verdichtet Chancen und bereitet die beste Route vor."}
</div>

<button
type="button"
onClick={handleOpenVoiceCall}
style={focusVoiceButton}
>
<span style={waveWrapFocus}>
<span
style={{
...waveBarFocus,
height: "12px",
animationDelay: "0s",
}}
/>
<span
style={{
...waveBarFocus,
height: "22px",
animationDelay: "0.12s",
}}
/>
<span
style={{
...waveBarFocus,
height: "30px",
animationDelay: "0.24s",
}}
/>
<span
style={{
...waveBarFocus,
height: "20px",
animationDelay: "0.36s",
}}
/>
</span>
Sprech mit Nina
</button>

<div style={focusDividerWrap}>
<div style={focusDivider} />
</div>

<button
type="button"
onClick={handleStartChat}
style={focusChatButton}
>
Lieber schreiben
</button>

<button
type="button"
onClick={handleResetFocus}
style={focusBackButton}
>
Zurück
</button>
</div>

<div style={focusSideColumn}>
<div style={focusPanelLarge}>
<div style={focusPanelEyebrow}>JOB MATCHING</div>
<div style={focusPanelTitle}>
Nina verdichtet passende Chancen
</div>
<div style={focusPanelText}>
Relevante Rollen, Marktbewegung und priorisierte Treffer
werden live sichtbar, während Nina deine Richtung
versteht.
</div>

<div style={focusPreviewStack}>
{liveJobs.map((job, index) => (
<div
key={job.id}
style={{
...focusJobPreviewCard,
opacity:
liveStage === "matching" ||
liveStage === "profile" ||
liveStage === "market"
? 1
: 0.35,
transform:
liveStage === "matching" ||
liveStage === "profile" ||
liveStage === "market"
? "translateY(0px)"
: `translateY(${10 + index * 3}px)`,
}}
>
<div>
<div style={focusJobPreviewTitle}>
{job.title}
</div>
<div style={focusJobPreviewCompany}>
{job.company}
</div>
</div>
<div style={focusJobPreviewMatch}>{job.match}</div>
</div>
))}
</div>
</div>

<div
style={{
...focusPanelMedium,
opacity: liveStage === "market" ? 1 : 0.44,
transform:
liveStage === "market"
? "translateY(0px)"
: "translateY(10px)",
}}
>
<div style={focusPanelEyebrow}>MARKET PORTAL</div>

<div style={focusMarketPortal}>
<div style={focusMarketGlow} />
<div style={focusMarketRingOuter} />
<div style={focusMarketRingInner} />
<div style={focusMarketCore} />
</div>

<div style={focusMarketText}>
Nina verdichtet Marktbewegungen, Nachfrage und Chancen in
deinem Zielbereich.
</div>
</div>
</div>
</div>
)}
</section>

{!focusMode ? (
<section style={jobsSection}>
<div style={sectionHeader}>
<div>
<div style={sectionEyebrow}>JOB MATCHES</div>
<h2 style={sectionTitle}>
{hasSearched
? `Ergebnisse für "${query || "deine Suche"}"`
: "Deine ersten Job-Matches"}
</h2>
<p style={sectionText}>
{hasSearched
? "Die besten Treffer sind bereits priorisiert. Premium schaltet die exklusiven Matches frei."
: "Hier siehst du, wie Nina deine Ergebnisse später strukturiert darstellen wird."}
</p>
</div>

{!isPremium ? (
<button
type="button"
onClick={handlePremiumClick}
style={miniPremiumButton}
>
Alle Matches freischalten
</button>
) : (
<div style={premiumLiveBadge}>Premium aktiv</div>
)}
</div>

<div style={jobGrid}>
{jobs.map((job, index) => (
<JobCard
key={job.id}
job={job}
featured={index === 0}
onPremiumClick={handlePremiumClick}
/>
))}
</div>

{!isPremium ? (
<div style={upgradeBanner}>
<div>
<div style={upgradeTitle}>
Die stärksten Matches sind gesperrt
</div>
<div style={upgradeText}>
Schalte Premium frei, um alle priorisierten Treffer,
direkte Job-Zugriffe und die volle Nina-Erfahrung zu
sehen.
</div>
</div>

<button
type="button"
onClick={handlePremiumClick}
style={upgradeButton}
>
Premium freischalten
</button>
</div>
) : null}
</section>
) : null}
</div>

{!focusMode ? (
<aside style={rightColumn}>
<SideInfoCard
eyebrow="LIVE MATCHING"
title="Nina strukturiert deinen Jobwunsch sofort."
text="Schon ohne finale KI-Logik steht dein kompletter Produkt-Flow: Suche, Matches, Premium-Lock und klare Nutzerführung."
/>
<SideInfoCard
eyebrow="PROFILE SYSTEM"
title="Dein Profil wächst mit jeder Interaktion weiter."
text="Gespräche, Suchanfragen und Zielrollen ergeben zusammen ein klareres Karrierebild, das später noch intelligenter erweitert werden kann."
/>
<SideInfoCard
eyebrow="NEXT STEP"
title="Premium macht aus dem Einstieg ein echtes Produkt."
text="Free zeigt den Einstieg. Premium öffnet die stärksten Matches, priorisierte Ergebnisse und die wertvollste Version eurer Plattform."
/>
</aside>
) : null}
</div>

<style>
{`
@keyframes pulseRing {
0% { transform: scale(0.96); opacity: 0.42; }
50% { transform: scale(1.04); opacity: 0.88; }
100% { transform: scale(0.96); opacity: 0.42; }
}

@keyframes pulseGlow {
0%, 100% { transform: scale(0.96); opacity: 0.72; }
50% { transform: scale(1.08); opacity: 1; }
}

@keyframes orbitSpin {
0% { transform: rotate(0deg); }
100% { transform: rotate(360deg); }
}

@keyframes orbitSpinReverse {
0% { transform: rotate(360deg); }
100% { transform: rotate(0deg); }
}

@keyframes coreFloatStrong {
0%, 100% { transform: translateY(0px) scale(1); }
25% { transform: translateY(-6px) scale(1.03); }
50% { transform: translateY(-12px) scale(1.06); }
75% { transform: translateY(-5px) scale(1.02); }
}

@keyframes waveBounce {
0%, 100% { transform: scaleY(0.65); opacity: 0.65; }
50% { transform: scaleY(1.2); opacity: 1; }
}

@keyframes focusLightMoveA {
0%, 100% { transform: rotate(18deg) translateX(-10px); opacity: 0.12; }
50% { transform: rotate(18deg) translateX(10px); opacity: 0.24; }
}

@keyframes focusLightMoveB {
0%, 100% { transform: rotate(-18deg) translateX(10px); opacity: 0.08; }
50% { transform: rotate(-18deg) translateX(-10px); opacity: 0.2; }
}

@keyframes focusLightMoveC {
0%, 100% { transform: rotate(90deg) translateY(-8px); opacity: 0.06; }
50% { transform: rotate(90deg) translateY(8px); opacity: 0.16; }
}
`}
</style>
</main>
</div>
);
}

function JobCard({
job,
featured,
onPremiumClick,
}: {
job: JobItem;
featured?: boolean;
onPremiumClick: () => void;
}) {
return (
<div
style={{
position: "relative",
borderRadius: "30px",
padding: "26px",
border: featured
? "1px solid rgba(134,165,255,0.28)"
: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow: featured
? "0 20px 80px rgba(39,68,160,0.22)"
: "0 18px 70px rgba(0,0,0,0.22)",
overflow: "hidden",
minHeight: "260px",
}}
>
{featured ? <div style={featuredTag}>TOP MATCH</div> : null}

<div style={jobTopLine}>
<div style={jobMatch}>{job.match}</div>
<div style={jobType}>{job.type}</div>
</div>

<div
style={{
filter: job.locked ? "blur(7px)" : "none",
opacity: job.locked ? 0.68 : 1,
transition: "0.25s ease",
}}
>
<h3 style={jobTitle}>{job.title}</h3>
<div style={jobCompany}>{job.company}</div>

<div style={jobMetaWrap}>
<JobMeta text={job.location} />
<JobMeta text={job.salary} />
</div>

<p style={jobDescription}>
Passender nächster Karriereschritt mit starkem Fit zu deinem aktuellen
Suchprofil und attraktiver Entwicklungsperspektive.
</p>

<button type="button" style={jobButton}>
Zum Job
</button>
</div>

{job.locked ? (
<div style={lockOverlay}>
<div style={lockBadge}>Premium</div>
<div style={lockTitle}>Bester Match gesperrt</div>
<div style={lockText}>
Schalte Premium frei, um alle priorisierten Job-Angebote und direkte
Zugriffe zu sehen.
</div>
<button
type="button"
onClick={onPremiumClick}
style={unlockButton}
>
Jetzt freischalten
</button>
</div>
) : null}
</div>
);
}

function JobMeta({ text }: { text: string }) {
return <div style={jobMeta}>{text}</div>;
}

function SideInfoCard({
eyebrow,
title,
text,
}: {
eyebrow: string;
title: string;
text: string;
}) {
return (
<div style={infoCard}>
<div style={infoEyebrow}>{eyebrow}</div>
<div style={infoTitle}>{title}</div>
<div style={infoText}>{text}</div>
</div>
);
}

function buildMockJobs(query: string): JobItem[] {
const lower = query.trim().toLowerCase();

const wantsMarketing = lower.includes("marketing");
const wantsDesign =
lower.includes("design") || lower.includes("ux") || lower.includes("ui");
const wantsTech =
lower.includes("developer") ||
lower.includes("frontend") ||
lower.includes("backend") ||
lower.includes("software") ||
lower.includes("tech");
const wantsSales = lower.includes("sales") || lower.includes("vertrieb");
const wantsRemote =
lower.includes("remote") ||
lower.includes("homeoffice") ||
lower.includes("home office");

const location = lower.includes("berlin")
? "Berlin"
: lower.includes("hamburg")
? "Hamburg"
: lower.includes("münchen") || lower.includes("munich")
? "München"
: wantsRemote
? "Remote"
: "Deutschland";

if (wantsMarketing) {
return [
{
id: "m1",
title: "Junior Marketing Manager",
company: "Nina Growth Studio",
location,
type: wantsRemote ? "Remote" : "Vollzeit",
salary: "36.000 € - 45.000 €",
match: "96% Match",
locked: false,
},
{
id: "m2",
title: "Performance Marketing Specialist",
company: "ScaleLab Media",
location,
type: wantsRemote ? "Remote" : "Hybrid",
salary: "42.000 € - 55.000 €",
match: "94% Match",
locked: true,
},
{
id: "m3",
title: "Content Marketing Manager",
company: "BrandForge",
location,
type: "Hybrid",
salary: "38.000 € - 50.000 €",
match: "92% Match",
locked: true,
},
{
id: "m4",
title: "Growth Marketing Associate",
company: "North Peak",
location,
type: "Vollzeit",
salary: "34.000 € - 44.000 €",
match: "89% Match",
locked: true,
},
];
}

if (wantsDesign) {
return [
{
id: "d1",
title: "UX/UI Designer",
company: "PixelNova",
location,
type: wantsRemote ? "Remote" : "Vollzeit",
salary: "40.000 € - 55.000 €",
match: "95% Match",
locked: false,
},
{
id: "d2",
title: "Product Designer",
company: "Orbit Digital",
location,
type: "Hybrid",
salary: "45.000 € - 60.000 €",
match: "93% Match",
locked: true,
},
{
id: "d3",
title: "Visual Designer",
company: "North Creative",
location,
type: "Vollzeit",
salary: "32.000 € - 42.000 €",
match: "90% Match",
locked: true,
},
{
id: "d4",
title: "Brand Designer",
company: "Studio Eight",
location,
type: wantsRemote ? "Remote" : "Hybrid",
salary: "37.000 € - 48.000 €",
match: "88% Match",
locked: true,
},
];
}

if (wantsTech) {
return [
{
id: "t1",
title: "Frontend Developer",
company: "CodeSpring",
location,
type: wantsRemote ? "Remote" : "Vollzeit",
salary: "48.000 € - 65.000 €",
match: "97% Match",
locked: false,
},
{
id: "t2",
title: "Full Stack Developer",
company: "StackWave",
location,
type: "Hybrid",
salary: "55.000 € - 75.000 €",
match: "94% Match",
locked: true,
},
{
id: "t3",
title: "Junior Software Engineer",
company: "ByteCore",
location,
type: "Vollzeit",
salary: "44.000 € - 58.000 €",
match: "91% Match",
locked: true,
},
{
id: "t4",
title: "React Developer",
company: "Blue Orbit Systems",
location,
type: wantsRemote ? "Remote" : "Hybrid",
salary: "50.000 € - 68.000 €",
match: "89% Match",
locked: true,
},
];
}

if (wantsSales) {
return [
{
id: "s1",
title: "Sales Manager",
company: "Elevate Commerce",
location,
type: "Vollzeit",
salary: "40.000 € - 56.000 €",
match: "94% Match",
locked: false,
},
{
id: "s2",
title: "Business Development Associate",
company: "GrowthPort",
location,
type: "Hybrid",
salary: "42.000 € - 54.000 €",
match: "91% Match",
locked: true,
},
{
id: "s3",
title: "Account Executive",
company: "DealCraft",
location,
type: "Vollzeit",
salary: "45.000 € - 62.000 €",
match: "89% Match",
locked: true,
},
{
id: "s4",
title: "Sales Development Representative",
company: "NorthScale",
location,
type: wantsRemote ? "Remote" : "Hybrid",
salary: "36.000 € - 46.000 €",
match: "87% Match",
locked: true,
},
];
}

return [
{
id: "g1",
title: "Projektassistenz",
company: "BrightWorks",
location,
type: "Hybrid",
salary: "34.000 € - 44.000 €",
match: "91% Match",
locked: false,
},
{
id: "g2",
title: "Customer Success Manager",
company: "CloudAxis",
location,
type: wantsRemote ? "Remote" : "Vollzeit",
salary: "40.000 € - 52.000 €",
match: "89% Match",
locked: true,
},
{
id: "g3",
title: "Operations Associate",
company: "NextPath",
location,
type: "Vollzeit",
salary: "35.000 € - 47.000 €",
match: "87% Match",
locked: true,
},
{
id: "g4",
title: "Junior Consultant",
company: "Momentum Partners",
location,
type: "Hybrid",
salary: "39.000 € - 51.000 €",
match: "85% Match",
locked: true,
},
];
}

function animatedRing(
size: number,
opacity: number,
delay: string,
): React.CSSProperties {
return {
position: "absolute",
width: `${size}px`,
height: `${size}px`,
borderRadius: "50%",
border: `1px solid rgba(140,170,255,${opacity})`,
boxShadow: `0 0 18px rgba(100,130,255,${opacity * 0.26})`,
animation: "pulseRing 4.8s ease-in-out infinite",
animationDelay: delay,
};
}

function layout(focusMode: boolean): React.CSSProperties {
return {
width: "100%",
maxWidth: focusMode ? "100%" : "1460px",
margin: "0 auto",
display: "grid",
gridTemplateColumns: focusMode ? "1fr" : "280px minmax(0, 1fr) 360px",
gap: focusMode ? "0px" : "22px",
alignItems: "start",
transition: "all 0.35s ease",
};
}

function leftSidebar(_focusMode: boolean): React.CSSProperties {
return {
display: "grid",
gap: "18px",
position: "sticky",
top: "96px",
transition: "all 0.35s ease",
};
}

function heroCard(focusMode: boolean): React.CSSProperties {
return {
borderRadius: focusMode ? "0px" : "38px",
padding: focusMode ? "72px 42px 92px" : "44px 42px",
border: focusMode ? "none" : "1px solid rgba(255,255,255,0.08)",
background: focusMode
? "radial-gradient(circle at 50% 28%, rgba(74,112,255,0.13), transparent 18%), radial-gradient(circle at 50% 54%, rgba(46,76,180,0.09), transparent 34%), linear-gradient(180deg, rgba(6,9,18,0.98), rgba(4,6,14,1))"
: "linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow: focusMode
? "none"
: "0 30px 120px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.04)",
position: "relative",
overflow: "hidden",
textAlign: "center",
minHeight: focusMode ? "calc(100vh - 110px)" : "auto",
transition: "all 0.4s ease",
};
}

function coreWrap(focusMode: boolean): React.CSSProperties {
return {
position: "relative",
height: focusMode ? "500px" : "300px",
display: "grid",
placeItems: "center",
marginBottom: focusMode ? "34px" : "18px",
transition: "all 0.4s ease",
};
}

function coreGlow(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "620px" : "390px",
height: focusMode ? "620px" : "390px",
borderRadius: "50%",
background: focusMode
? "radial-gradient(circle, rgba(90,129,255,0.24), rgba(90,129,255,0.08) 38%, transparent 68%)"
: "radial-gradient(circle, rgba(86,122,255,0.18), transparent 66%)",
filter: "blur(14px)",
animation: "pulseGlow 4.8s ease-in-out infinite",
transition: "all 0.4s ease",
};
}

function coreCenter(focusMode: boolean): React.CSSProperties {
return {
width: focusMode ? "122px" : "76px",
height: focusMode ? "122px" : "76px",
borderRadius: "50%",
background: focusMode
? "radial-gradient(circle at 30% 30%, #ffffff, #dce8ff 34%, #8fb2ff 66%, #4f75ff 100%)"
: "radial-gradient(circle at 30% 30%, #ffffff, #bad1ff 40%, #4972ff 100%)",
boxShadow: focusMode
? "0 0 110px rgba(111,156,255,0.62), 0 0 220px rgba(111,156,255,0.2)"
: "0 0 70px rgba(111,156,255,0.55), 0 0 150px rgba(111,156,255,0.18)",
position: "relative",
zIndex: 4,
animation: "coreFloatStrong 4.8s ease-in-out infinite",
transition: "all 0.4s ease",
};
}

function scanRingOuter(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "430px" : "340px",
height: focusMode ? "430px" : "340px",
borderRadius: "50%",
border: "1px solid rgba(160,190,255,0.08)",
boxShadow: "0 0 24px rgba(94,132,255,0.12)",
maskImage:
"conic-gradient(from 0deg, transparent 0deg, white 18deg, transparent 42deg, transparent 120deg, white 148deg, transparent 176deg, transparent 250deg, white 280deg, transparent 314deg, transparent 360deg)",
WebkitMaskImage:
"conic-gradient(from 0deg, transparent 0deg, white 18deg, transparent 42deg, transparent 120deg, white 148deg, transparent 176deg, transparent 250deg, white 280deg, transparent 314deg, transparent 360deg)",
animation: "orbitSpin 12s linear infinite",
zIndex: 2,
};
}

function scanRingMid(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "326px" : "262px",
height: focusMode ? "326px" : "262px",
borderRadius: "50%",
border: "1px solid rgba(160,190,255,0.10)",
maskImage:
"conic-gradient(from 90deg, transparent 0deg, white 24deg, transparent 48deg, transparent 180deg, white 205deg, transparent 232deg, transparent 360deg)",
WebkitMaskImage:
"conic-gradient(from 90deg, transparent 0deg, white 24deg, transparent 48deg, transparent 180deg, white 205deg, transparent 232deg, transparent 360deg)",
animation: "orbitSpinReverse 9s linear infinite",
zIndex: 2,
};
}

function scanRingInner(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "244px" : "186px",
height: focusMode ? "244px" : "186px",
borderRadius: "50%",
border: "1px solid rgba(180,210,255,0.12)",
maskImage:
"conic-gradient(from 180deg, transparent 0deg, white 22deg, transparent 54deg, transparent 210deg, white 236deg, transparent 262deg, transparent 360deg)",
WebkitMaskImage:
"conic-gradient(from 180deg, transparent 0deg, white 22deg, transparent 54deg, transparent 210deg, white 236deg, transparent 262deg, transparent 360deg)",
animation: "orbitSpin 7s linear infinite",
zIndex: 2,
};
}

function techArcOne(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "486px" : "380px",
height: focusMode ? "486px" : "380px",
borderRadius: "50%",
borderTop: "1px solid rgba(124,164,255,0.20)",
borderLeft: "1px solid rgba(124,164,255,0.06)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 16s linear infinite",
zIndex: 1,
};
}

function techArcTwo(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "380px" : "300px",
height: focusMode ? "380px" : "300px",
borderRadius: "50%",
borderRight: "1px solid rgba(152,188,255,0.18)",
borderBottom: "1px solid rgba(152,188,255,0.06)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-22deg)",
animation: "orbitSpinReverse 13s linear infinite",
zIndex: 1,
};
}

function techArcThree(focusMode: boolean): React.CSSProperties {
return {
position: "absolute",
width: focusMode ? "296px" : "230px",
height: focusMode ? "296px" : "230px",
borderRadius: "50%",
borderLeft: "1px solid rgba(180,212,255,0.18)",
borderTop: "1px solid rgba(180,212,255,0.06)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(40deg)",
animation: "orbitSpin 10s linear infinite",
zIndex: 1,
};
}

const page: React.CSSProperties = {
minHeight: "100vh",
color: "white",
background:
"radial-gradient(circle at 18% 18%, rgba(55,95,255,0.14), transparent 24%), radial-gradient(circle at 82% 16%, rgba(73,104,255,0.10), transparent 20%), radial-gradient(circle at 50% 72%, rgba(30,48,120,0.16), transparent 34%), #04070d",
};

const main: React.CSSProperties = {
padding: "34px 34px 90px",
};

const centerColumn: React.CSSProperties = {
display: "grid",
gap: "22px",
};

const rightColumn: React.CSSProperties = {
display: "grid",
gap: "18px",
position: "sticky",
top: "96px",
};

const sidebarCard: React.CSSProperties = {
borderRadius: "28px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow: "0 18px 70px rgba(0,0,0,0.22)",
};

const sidebarEyebrow: React.CSSProperties = {
color: "rgba(166,186,255,0.9)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};

const sidebarTitle: React.CSSProperties = {
fontSize: "20px",
lineHeight: 1.1,
fontWeight: 600,
marginBottom: "10px",
};

const sidebarText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.75,
marginBottom: "16px",
};

const conversationList: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const conversationItem: React.CSSProperties = {
textAlign: "left",
padding: "14px",
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
cursor: "pointer",
};

const conversationTitle: React.CSSProperties = {
fontSize: "14px",
fontWeight: 600,
marginBottom: "4px",
};

const conversationSubtitle: React.CSSProperties = {
fontSize: "13px",
color: "rgba(255,255,255,0.58)",
};

const statusRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "12px",
padding: "10px 0",
borderBottom: "1px solid rgba(255,255,255,0.06)",
};

const statusLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.52)",
fontSize: "13px",
};

const statusValue: React.CSSProperties = {
color: "white",
fontSize: "13px",
fontWeight: 600,
};

const sidebarButton: React.CSSProperties = {
marginTop: "16px",
width: "100%",
border: "none",
borderRadius: "16px",
padding: "14px 16px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
};

const sidebarButtonAlt: React.CSSProperties = {
marginTop: "16px",
width: "100%",
border: "1px solid rgba(255,255,255,0.08)",
borderRadius: "16px",
padding: "14px 16px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
};

const heroTopBadge: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "10px 16px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.78)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "24px",
};

const heroDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#d7e5ff",
boxShadow: "0 0 14px rgba(215,229,255,0.95)",
};

const heroTitle: React.CSSProperties = {
fontSize: "54px",
lineHeight: 1.04,
letterSpacing: "-0.05em",
fontWeight: 600,
margin: "0 0 16px 0",
maxWidth: "760px",
marginInline: "auto",
};

const heroText: React.CSSProperties = {
color: "rgba(255,255,255,0.66)",
fontSize: "16px",
lineHeight: 1.8,
maxWidth: "760px",
margin: "0 auto 28px",
};

const searchForm: React.CSSProperties = {
width: "100%",
maxWidth: "860px",
margin: "0 auto",
display: "grid",
gridTemplateColumns: "1fr 220px",
gap: "14px",
};

const searchInput: React.CSSProperties = {
width: "100%",
borderRadius: "20px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
padding: "17px 18px",
fontSize: "15px",
outline: "none",
};

const searchButton: React.CSSProperties = {
border: "none",
borderRadius: "20px",
padding: "17px 18px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
};

const heroActionRow: React.CSSProperties = {
display: "flex",
justifyContent: "center",
gap: "14px",
flexWrap: "wrap",
marginTop: "18px",
};

const primaryVoiceButton: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
gap: "12px",
padding: "17px 22px",
borderRadius: "999px",
border: "none",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
};

const secondaryCta: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
padding: "17px 22px",
borderRadius: "999px",
color: "white",
fontSize: "15px",
border: "1px solid rgba(255,255,255,0.08)",
background: "transparent",
cursor: "pointer",
};

const ghostButton: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
padding: "17px 22px",
borderRadius: "999px",
color: "white",
fontSize: "15px",
border: "1px solid rgba(255,255,255,0.08)",
background: "transparent",
cursor: "pointer",
};

const focusShell: React.CSSProperties = {
width: "100%",
maxWidth: "1440px",
margin: "0 auto",
display: "grid",
gridTemplateColumns: "320px minmax(0, 1fr) 320px",
gap: "28px",
alignItems: "center",
};

const focusSideColumn: React.CSSProperties = {
display: "grid",
gap: "18px",
};

const focusPanelLarge: React.CSSProperties = {
borderRadius: "24px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
backdropFilter: "blur(14px)",
boxShadow: "0 18px 70px rgba(0,0,0,0.18)",
textAlign: "left",
};

const focusPanelMedium: React.CSSProperties = {
borderRadius: "22px",
padding: "20px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.025)",
backdropFilter: "blur(14px)",
boxShadow: "0 18px 60px rgba(0,0,0,0.16)",
textAlign: "left",
transition: "all 0.35s ease",
};

const focusPanelEyebrow: React.CSSProperties = {
color: "rgba(176,198,255,0.82)",
fontSize: "11px",
letterSpacing: "0.12em",
marginBottom: "10px",
};

const focusPanelTitle: React.CSSProperties = {
color: "white",
fontSize: "24px",
lineHeight: 1.18,
fontWeight: 600,
marginBottom: "10px",
};

const focusPanelText: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "14px",
lineHeight: 1.8,
marginBottom: "18px",
};

const focusSignalStack: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const focusSignalRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "12px",
padding: "12px 0",
borderBottom: "1px solid rgba(255,255,255,0.06)",
};

const focusSignalRowLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.48)",
fontSize: "13px",
};

const focusSignalRowValue: React.CSSProperties = {
color: "white",
fontSize: "13px",
fontWeight: 600,
};

const focusCenterStage: React.CSSProperties = {
display: "flex",
flexDirection: "column",
alignItems: "center",
justifyContent: "center",
minHeight: "720px",
};

const focusCenterCoreWrap: React.CSSProperties = {
position: "relative",
width: "100%",
height: "500px",
display: "grid",
placeItems: "center",
marginBottom: "20px",
};

const focusThinkingHeaderCenter: React.CSSProperties = {
display: "grid",
gap: "12px",
justifyItems: "center",
marginBottom: "16px",
};

const focusThinkingEyebrow: React.CSSProperties = {
color: "rgba(184,204,255,0.8)",
fontSize: "12px",
letterSpacing: "0.12em",
};

const focusThinkingStatusCenter: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
padding: "10px 14px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.8)",
fontSize: "12px",
};

const focusThinkingDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#cfe0ff",
boxShadow: "0 0 14px rgba(207,224,255,0.8)",
};

const focusLiveLineCenter: React.CSSProperties = {
color: "rgba(255,255,255,0.78)",
fontSize: "15px",
lineHeight: 1.8,
maxWidth: "720px",
marginBottom: "26px",
textAlign: "center",
};

const focusPreviewStack: React.CSSProperties = {
display: "grid",
gap: "10px",
};

const focusJobPreviewCard: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "12px",
padding: "14px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.06)",
background: "rgba(255,255,255,0.028)",
transition: "all 0.35s ease",
};

const focusJobPreviewTitle: React.CSSProperties = {
color: "white",
fontSize: "14px",
fontWeight: 600,
marginBottom: "4px",
};

const focusJobPreviewCompany: React.CSSProperties = {
color: "rgba(255,255,255,0.56)",
fontSize: "13px",
};

const focusJobPreviewMatch: React.CSSProperties = {
color: "rgba(193,214,255,0.94)",
fontSize: "13px",
fontWeight: 700,
};

const focusProfileMeterWrap: React.CSSProperties = {
marginBottom: "14px",
};

const focusProfileMeterTrack: React.CSSProperties = {
height: "10px",
width: "100%",
borderRadius: "999px",
background: "rgba(255,255,255,0.08)",
overflow: "hidden",
};

const focusProfileMeterFill: React.CSSProperties = {
height: "100%",
borderRadius: "999px",
background: "linear-gradient(90deg, #6f96ff, #c0d7ff)",
transition: "width 0.45s ease",
};

const focusProfileMeterText: React.CSSProperties = {
marginTop: "8px",
color: "rgba(255,255,255,0.58)",
fontSize: "13px",
};

const focusProfileChipWrap: React.CSSProperties = {
display: "flex",
gap: "10px",
flexWrap: "wrap",
};

const focusProfileChip: React.CSSProperties = {
padding: "10px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "rgba(255,255,255,0.84)",
fontSize: "13px",
transition: "all 0.35s ease",
};

const focusMarketPortal: React.CSSProperties = {
position: "relative",
height: "150px",
display: "grid",
placeItems: "center",
marginBottom: "14px",
};

const focusMarketGlow: React.CSSProperties = {
position: "absolute",
width: "160px",
height: "160px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(89,128,255,0.18), transparent 68%)",
filter: "blur(10px)",
};

const focusMarketRingOuter: React.CSSProperties = {
position: "absolute",
width: "126px",
height: "126px",
borderRadius: "50%",
border: "1px solid rgba(150,182,255,0.18)",
animation: "pulseRing 4.2s ease-in-out infinite",
};

const focusMarketRingInner: React.CSSProperties = {
position: "absolute",
width: "88px",
height: "88px",
borderRadius: "50%",
border: "1px solid rgba(180,210,255,0.16)",
animation: "pulseRing 3.6s ease-in-out infinite",
};

const focusMarketCore: React.CSSProperties = {
width: "28px",
height: "28px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #d9e7ff 36%, #77a0ff 72%, #3e63dd 100%)",
boxShadow: "0 0 26px rgba(114,156,255,0.46)",
};

const focusMarketText: React.CSSProperties = {
color: "rgba(255,255,255,0.68)",
fontSize: "14px",
lineHeight: 1.7,
};

const focusVoiceButton: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
gap: "14px",
padding: "22px 38px",
borderRadius: "999px",
border: "1px solid rgba(141,170,255,0.16)",
background:
"linear-gradient(135deg, rgba(121,154,255,0.98), rgba(75,109,241,0.84))",
color: "white",
cursor: "pointer",
fontSize: "19px",
fontWeight: 700,
letterSpacing: "-0.01em",
boxShadow:
"0 12px 34px rgba(64,96,220,0.22), inset 0 1px 0 rgba(255,255,255,0.12)",
};

const focusDividerWrap: React.CSSProperties = {
display: "flex",
justifyContent: "center",
margin: "22px 0 16px",
width: "100%",
};

const focusDivider: React.CSSProperties = {
width: "240px",
height: "1px",
background:
"linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
};

const focusChatButton: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
padding: "10px 18px",
borderRadius: "999px",
border: "none",
background: "transparent",
color: "rgba(255,255,255,0.84)",
cursor: "pointer",
fontSize: "17px",
fontWeight: 500,
letterSpacing: "-0.01em",
};

const focusBackButton: React.CSSProperties = {
display: "block",
margin: "30px auto 0",
border: "none",
background: "transparent",
color: "rgba(255,255,255,0.46)",
cursor: "pointer",
fontSize: "14px",
};

const waveWrap: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "4px",
height: "22px",
};

const waveBar: React.CSSProperties = {
width: "4px",
borderRadius: "999px",
background: "rgba(255,255,255,0.94)",
transformOrigin: "center",
animation: "waveBounce 1.1s ease-in-out infinite",
};

const waveWrapFocus: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "4px",
height: "30px",
};

const waveBarFocus: React.CSSProperties = {
width: "4px",
borderRadius: "999px",
background: "rgba(255,255,255,0.98)",
transformOrigin: "center",
animation: "waveBounce 1.1s ease-in-out infinite",
};

const jobsSection: React.CSSProperties = {
borderRadius: "34px",
padding: "28px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow: "0 24px 100px rgba(0,0,0,0.20)",
};

const sectionHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "20px",
alignItems: "end",
marginBottom: "24px",
};

const sectionEyebrow: React.CSSProperties = {
color: "rgba(166,186,255,0.9)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};

const sectionTitle: React.CSSProperties = {
fontSize: "38px",
lineHeight: 1.05,
letterSpacing: "-0.04em",
fontWeight: 600,
margin: "0 0 10px 0",
};

const sectionText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "16px",
lineHeight: 1.8,
margin: 0,
};

const miniPremiumButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
cursor: "pointer",
borderRadius: "999px",
padding: "14px 18px",
fontSize: "14px",
};

const premiumLiveBadge: React.CSSProperties = {
border: "1px solid rgba(108,149,255,0.18)",
background: "rgba(93,128,255,0.10)",
color: "white",
borderRadius: "999px",
padding: "14px 18px",
fontSize: "14px",
fontWeight: 700,
};

const jobGrid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "18px",
};

const featuredTag: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
padding: "8px 12px",
borderRadius: "999px",
background: "rgba(115,144,255,0.12)",
border: "1px solid rgba(134,165,255,0.2)",
color: "rgba(220,230,255,0.92)",
fontSize: "11px",
letterSpacing: "0.08em",
marginBottom: "18px",
};

const jobTopLine: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "12px",
marginBottom: "16px",
};

const jobMatch: React.CSSProperties = {
color: "rgba(197,214,255,0.95)",
fontSize: "13px",
letterSpacing: "0.04em",
};

const jobType: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "13px",
};

const jobTitle: React.CSSProperties = {
fontSize: "28px",
lineHeight: 1.15,
letterSpacing: "-0.04em",
fontWeight: 600,
margin: "0 0 10px 0",
};

const jobCompany: React.CSSProperties = {
color: "rgba(255,255,255,0.76)",
fontSize: "16px",
marginBottom: "16px",
};

const jobMetaWrap: React.CSSProperties = {
display: "flex",
gap: "10px",
flexWrap: "wrap",
marginBottom: "18px",
};

const jobMeta: React.CSSProperties = {
padding: "8px 12px",
borderRadius: "999px",
background: "rgba(255,255,255,0.04)",
border: "1px solid rgba(255,255,255,0.07)",
color: "rgba(255,255,255,0.72)",
fontSize: "13px",
};

const jobDescription: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "15px",
lineHeight: 1.75,
margin: "0 0 22px 0",
};

const jobButton: React.CSSProperties = {
border: "none",
borderRadius: "18px",
padding: "14px 18px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
};

const lockOverlay: React.CSSProperties = {
position: "absolute",
inset: 0,
display: "grid",
placeItems: "center",
textAlign: "center",
padding: "30px",
background: "rgba(5,8,16,0.42)",
};

const lockBadge: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
padding: "8px 12px",
borderRadius: "999px",
background: "rgba(255,255,255,0.07)",
border: "1px solid rgba(255,255,255,0.08)",
color: "rgba(220,230,255,0.9)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "14px",
};

const lockTitle: React.CSSProperties = {
fontSize: "28px",
fontWeight: 700,
lineHeight: 1.1,
marginBottom: "10px",
};

const lockText: React.CSSProperties = {
color: "rgba(255,255,255,0.68)",
fontSize: "15px",
lineHeight: 1.7,
maxWidth: "320px",
margin: "0 auto 18px",
};

const unlockButton: React.CSSProperties = {
border: "none",
borderRadius: "18px",
padding: "14px 20px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
};

const upgradeBanner: React.CSSProperties = {
marginTop: "22px",
borderRadius: "24px",
padding: "20px 22px",
border: "1px solid rgba(128,154,255,0.16)",
background:
"linear-gradient(180deg, rgba(85,117,255,0.10), rgba(255,255,255,0.03))",
display: "flex",
justifyContent: "space-between",
gap: "18px",
alignItems: "center",
};

const upgradeTitle: React.CSSProperties = {
fontSize: "20px",
fontWeight: 700,
marginBottom: "6px",
};

const upgradeText: React.CSSProperties = {
fontSize: "15px",
color: "rgba(255,255,255,0.66)",
lineHeight: 1.75,
};

const upgradeButton: React.CSSProperties = {
border: "none",
borderRadius: "18px",
padding: "15px 18px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
whiteSpace: "nowrap",
};

const infoCard: React.CSSProperties = {
borderRadius: "30px",
padding: "28px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))",
minHeight: "170px",
};

const infoEyebrow: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "14px",
};

const infoTitle: React.CSSProperties = {
fontSize: "22px",
fontWeight: 600,
lineHeight: 1.2,
marginBottom: "12px",
color: "white",
};

const infoText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "15px",
lineHeight: 1.8,
};

const focusLightBeamOne: React.CSSProperties = {
position: "absolute",
width: "720px",
height: "180px",
background:
"linear-gradient(90deg, transparent, rgba(90,127,255,0.09), transparent)",
filter: "blur(22px)",
transform: "rotate(18deg)",
animation: "focusLightMoveA 5.8s ease-in-out infinite",
pointerEvents: "none",
};

const focusLightBeamTwo: React.CSSProperties = {
position: "absolute",
width: "720px",
height: "180px",
background:
"linear-gradient(90deg, transparent, rgba(90,127,255,0.07), transparent)",
filter: "blur(22px)",
transform: "rotate(-18deg)",
animation: "focusLightMoveB 6.1s ease-in-out infinite",
pointerEvents: "none",
};

const focusLightBeamThree: React.CSSProperties = {
position: "absolute",
width: "500px",
height: "700px",
background:
"linear-gradient(180deg, transparent, rgba(90,127,255,0.05), transparent)",
filter: "blur(28px)",
animation: "focusLightMoveC 6.4s ease-in-out infinite",
pointerEvents: "none",
};

const focusLightGlowOuter: React.CSSProperties = {
position: "absolute",
width: "760px",
height: "760px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(90,127,255,0.16), rgba(90,127,255,0.05) 40%, transparent 74%)",
filter: "blur(24px)",
pointerEvents: "none",
};