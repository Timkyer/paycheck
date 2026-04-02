import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/layout/Navbar";

export default function LandingPage() {
const navigate = useNavigate();
const { isAuthenticated, user } = useAuth();

const heroTitle =
isAuthenticated && user?.firstName
? `Willkommen zurück, ${user.firstName}. Wollen wir da anfangen, wo wir aufgehört haben?`
: "Eine neue Premium-Oberfläche für deinen nächsten Karriereschritt.";

return (
<div style={page}>
<Navbar />

<main style={main}>
<section style={heroSection}>
<div style={heroLeft}>
<div style={eyebrowPill}>
<span style={eyebrowDot} />
LUXURY CAREER INTELLIGENCE
</div>

<h1 style={heroTitleStyle}>{heroTitle}</h1>

<p style={heroText}>
NOVARA verbindet Gespräch, Analyse und Profilaufbau in einer
einzigen hochwertigen Oberfläche. Nina erkennt Muster, schärft
dein Profil, strukturiert deine Richtung und begleitet dich mit
einer klaren, modernen und intelligenten Nutzererfahrung.
</p>

<div style={ctaRow}>
<Link
to={isAuthenticated ? "/nina" : "/register"}
style={{
...primaryCta,
background:
"linear-gradient(135deg, rgba(245,248,255,0.98), rgba(214,227,255,0.94))",
color: "#0f1422",
border: "1px solid rgba(255,255,255,0.14)",
}}
>
<span style={waveWrap}>
<span
style={{
...waveBarDark,
height: "10px",
animationDelay: "0s",
}}
/>
<span
style={{
...waveBarDark,
height: "18px",
animationDelay: "0.12s",
}}
/>
<span
style={{
...waveBarDark,
height: "24px",
animationDelay: "0.24s",
}}
/>
<span
style={{
...waveBarDark,
height: "15px",
animationDelay: "0.36s",
}}
/>
</span>
{isAuthenticated ? "Weiter mit Nina" : "Sprich mit Nina"}
</Link>

<Link
to={isAuthenticated ? "/profile" : "/login"}
style={secondaryCta}
>
{isAuthenticated ? "Profil öffnen" : "Login"}
</Link>
</div>

<p style={heroSubText}>
{isAuthenticated
? "Dein Zugang ist aktiv. Du kannst direkt wieder mit Nina weitermachen, dein Profil erweitern und deine Richtung weiter schärfen."
: "Erstelle zuerst dein Profil, bestätige deine E-Mail und starte danach direkt in die Nina-Oberfläche. Während des Gesprächs wächst dein Profil intelligent weiter und die Analyse wird immer präziser."}
</p>

<div style={statsRow}>
<StatPill label="Live Analyse" value="Echtzeit" />
<StatPill label="Profilaufbau" value="Dynamisch" />
<StatPill label="System" value="Nina Core" />
</div>

<div style={miniCardGrid}>
<TrustTopCard
title="★★★★★ 4.9/5 Experience"
text="Nutzer bewerten die Oberfläche als modern, klar und motivierend."
/>
<TopInfoCard
title="Live Analyse"
text="Nina erkennt Richtung, Stärken und Potenziale in Echtzeit."
/>
<TopInfoCard
title="Dynamisches Profil"
text="Dein Profil wächst mit jeder Interaktion intelligent weiter."
/>
</div>
</div>

<div style={heroRight}>
<div style={heroPanel}>
<div style={heroPanelTop}>
<span style={heroPanelLabel}>NINA CORE</span>
<span style={liveTag}>
<span style={liveDot} />
Live
</span>
</div>

<div style={coreStage}>
<div style={landingCoreWrap}>
<div style={landingCoreGlow} />
<div style={landingCoreRingA} />
<div style={landingCoreRingB} />
<div style={landingCoreRingC} />
<div style={landingCoreArcA} />
<div style={landingCoreArcB} />
<div style={landingCoreArcC} />
<div style={landingCoreCenter} />
</div>
</div>

<div style={coreInfoGrid}>
<CoreMiniCard label="Analyse" value="Live" subtle="in Echtzeit" />
<CoreMiniCard
label="Profil"
value="Dynamisch"
subtle="wächst mit"
/>
<CoreMiniCard
label="Richtung"
value="Fokussiert"
subtle="statt beliebig"
/>
</div>

<div style={heroPanelBody}>
<h2 style={heroPanelTitle}>
Nina baut dein Profil intelligent, automatisch und dynamisch
auf.
</h2>

<p style={heroPanelText}>
Statt dass Informationen im Chat verloren gehen, werden sie
strukturiert, eingeordnet und zu einem echten Profil- und
Karrieresystem zusammengeführt.
</p>
</div>

<div style={softPanelGlow} />
</div>
</div>
</section>

<section style={metricsSection}>
<MetricCard
value="24/7"
label="Nina ist jederzeit verfügbar"
text="Gespräch, Analyse und Richtung bleiben sofort zugänglich."
/>
<MetricCard
value="Live"
label="Profil wächst im Flow"
text="Nicht statisch wie ein Formular, sondern intelligent während der Nutzung."
/>
<MetricCard
value="1 System"
label="Chat, Analyse und Profil"
text="Alles in einer Oberfläche statt in mehreren Tools verteilt."
/>
<MetricCard
value="Fokus"
label="Weniger Rauschen"
text="Nina soll priorisieren statt dich mit Möglichkeiten zu überladen."
/>
</section>

<section style={splitSection}>
<div style={bigPanel}>
<div style={sectionEyebrow}>WIE ES FUNKTIONIERT</div>
<h2 style={sectionTitle}>
Nina begleitet nicht nur einen Moment, sondern entwickelt Kontext.
</h2>
<p style={sectionText}>
Jede Interaktion soll das Bild klarer machen. Nina hört zu,
strukturiert Informationen und leitet daraus Richtungen und
nächste Schritte ab.
</p>

<div style={stepGrid}>
<StepCard
number="01"
title="Verstehen"
text="Nina hört zu, erkennt Details und baut daraus ein nutzbares Bild deiner Situation."
/>
<StepCard
number="02"
title="Strukturieren"
text="Informationen werden zu Profil, Analyse und klaren Mustern zusammengeführt."
/>
<StepCard
number="03"
title="Priorisieren"
text="Nina hebt die Richtungen hervor, bei denen du die stärkste Passung haben könntest."
/>
<StepCard
number="04"
title="Begleiten"
text="Später können daraus Jobsuche, Bewerbungen und weitere Schritte entstehen."
/>
</div>
</div>

<div style={sideStack}>
<FeatureHighlightCard
eyebrow="ANALYSE"
title="Live Verständnis"
text="Nina erkennt Stärken, Unsicherheiten, Interessen und Muster direkt während der Interaktion."
/>
<FeatureHighlightCard
eyebrow="PROFIL"
title="Automatischer Aufbau"
text="Dein Profil wird nicht statisch ausgefüllt, sondern intelligent aus deinen Aussagen weiterentwickelt."
/>
<FeatureHighlightCard
eyebrow="KARRIERE"
title="Passende Richtungen"
text="Nicht nur viele Möglichkeiten, sondern priorisierte relevante Richtungen."
/>
</div>
</section>

<section style={threeGridSection}>
<LargeFeatureCard
eyebrow="STRUKTUR"
title="Mehr Ordnung"
text="Informationen werden nicht verstreut, sondern als klares Profil- und Analysebild zusammengeführt."
/>
<LargeFeatureCard
eyebrow="BEWERBUNG"
title="Später auch Umsetzung"
text="Langfristig kann NOVARA Jobsuche, Bewerbungslogik und weitere Schritte aktiv unterstützen."
/>
<LargeFeatureCard
eyebrow="ZUKUNFT"
title="Wachsende Plattform"
text="Später können Networking, Freelancer-Fokus und Startup-Unterstützung sinnvoll ergänzt werden."
/>
</section>

<section style={quotePanel}>
<div style={quoteLeft}>
<div style={sectionEyebrow}>WARUM ES ANDERS IST</div>
<h2 style={sectionTitle}>
NOVARA fühlt sich nicht wie ein Tool an, sondern wie ein
intelligentes System.
</h2>
</div>

<div style={quoteRight}>
<div style={quoteText}>
Statt viele Funktionen nebeneinander zu stellen, verbindet NOVARA
Gespräch, Verständnis und Kontext in einer Oberfläche, die mit dem
Nutzer mitwächst.
</div>
</div>
</section>

<section style={faqSection}>
<div style={faqLeft}>
<div style={sectionEyebrow}>HÄUFIGE FRAGEN</div>
<h2 style={sectionTitle}>Alles Wichtige auf einen Blick.</h2>
<p style={sectionText}>
Diese Fragen nehmen typische Unsicherheiten direkt raus und helfen
Nutzern schneller zu verstehen, wie Novara gedacht ist.
</p>
</div>

<div style={faqRight}>
<FaqCard
question="Was ist Novara?"
answer="Novara ist eine moderne Karriereoberfläche, in der Nina dich durch Gespräch, Analyse und Profilaufbau begleitet."
/>
<FaqCard
question="Muss ich mich registrieren?"
answer="Ja. Um mit Nina wirklich zu sprechen und dein Profil zu speichern, brauchst du ein Konto."
/>
<FaqCard
question="Baut Nina mein Profil automatisch auf?"
answer="Genau das ist das Ziel. Während der Nutzung sollen relevante Informationen intelligent erkannt und strukturiert ergänzt werden."
/>
<FaqCard
question="Kann ich später auch per Sprache sprechen?"
answer="Ja, das ist Teil eurer Produktvision. Die Oberfläche wird dafür bereits vorbereitet."
/>
<FaqCard
question="Was passiert nach dem Einstieg?"
answer="Nach Registrierung, kurzem Onboarding und E-Mail-Bestätigung kommst du in die Nina-Oberfläche und kannst direkt starten."
/>
<FaqCard
question="Ist Novara nur für Jobsuche gedacht?"
answer="Der Fokus liegt zuerst auf Karriere, Jobsuche und Bewerbungen. Später können weitere Bereiche wie Networking dazukommen."
/>
</div>
</section>

<section style={contactSection}>
<div style={contactCard}>
<div style={sectionEyebrow}>HILFE & KONTAKT</div>
<h3 style={contactTitle}>
Du hast Fragen oder brauchst Unterstützung?
</h3>
<p style={sectionText}>
Wenn du Hilfe beim Einstieg brauchst oder uns direkt kontaktieren
möchtest, erreichst du uns über unsere Support-Adresse.
</p>

<div style={mailPill}>support@novara.ai</div>
</div>

<div style={contactCard}>
<div style={sectionEyebrow}>VERTRAUEN</div>
<div style={trustStack}>
<TrustRow
title="Klare Struktur"
text="Keine verstreuten Informationen, sondern eine Oberfläche mit System."
/>
<TrustRow
title="Fokus auf Relevanz"
text="Nina soll nicht nur viel sagen, sondern sinnvolle Richtung geben."
/>
<TrustRow
title="Langfristige Produktvision"
text="Von Gespräch und Profil bis hin zu Jobsuche und Bewerbung."
/>
</div>
</div>
</section>

<section style={finalCtaSection}>
<div>
<div style={sectionEyebrow}>START MIT NINA</div>
<h3 style={finalCtaTitle}>
Starte jetzt und baue dein Profil nicht statisch, sondern
intelligent mit Nina auf.
</h3>
<p style={sectionText}>
Erstelle dein Konto, bestätige deine E-Mail und starte direkt in
die Nina-Oberfläche.
</p>
</div>

<div style={ctaRow}>
<Link to={isAuthenticated ? "/nina" : "/register"} style={primaryCta}>
<span style={waveWrap}>
<span style={{ ...waveBar, height: "10px", animationDelay: "0s" }} />
<span
style={{ ...waveBar, height: "18px", animationDelay: "0.12s" }}
/>
<span
style={{ ...waveBar, height: "24px", animationDelay: "0.24s" }}
/>
<span
style={{ ...waveBar, height: "15px", animationDelay: "0.36s" }}
/>
</span>
{isAuthenticated ? "Weiter mit Nina" : "Jetzt mit Nina starten"}
</Link>

<Link
to={isAuthenticated ? "/profile" : "/login"}
style={secondaryCta}
>
{isAuthenticated ? "Profil" : "Login"}
</Link>
</div>
</section>
</main>

<footer style={footer}>
<div style={footerInner}>
<div>
<div style={footerBrand}>NOVARA</div>
<div style={footerText}>
Intelligente Karriereoberfläche für Gespräch, Analyse und
Profilaufbau.
</div>
</div>

<div style={footerLinks}>
<a href="#" style={footerLink}>
Impressum
</a>
<a href="#" style={footerLink}>
Datenschutz
</a>
<a href="#" style={footerLink}>
Hilfe
</a>
<a href="mailto:support@novara.ai" style={footerLink}>
Kontakt
</a>
</div>
</div>
</footer>

<style>
{`
@keyframes waveBounce {
0%, 100% { transform: scaleY(0.65); opacity: 0.65; }
50% { transform: scaleY(1.2); opacity: 1; }
}

@keyframes orbitSpin {
0% { transform: rotate(0deg); }
100% { transform: rotate(360deg); }
}

@keyframes orbitSpinReverse {
0% { transform: rotate(360deg); }
100% { transform: rotate(0deg); }
}

@keyframes novaGlowPulse {
0%, 100% { opacity: 0.56; transform: scale(0.98); }
50% { opacity: 0.84; transform: scale(1.04); }
}

@keyframes coreFloat {
0%, 100% { transform: translateY(0px) scale(1); }
25% { transform: translateY(-2px) scale(1.01); }
50% { transform: translateY(-6px) scale(1.03); }
75% { transform: translateY(-2px) scale(1.01); }
}
`}
</style>
</div>
);
}

function StatPill({ label, value }: { label: string; value: string }) {
return (
<div style={statPill}>
<div style={statValue}>{value}</div>
<div style={statLabel}>{label}</div>
</div>
);
}

function MetricCard({
value,
label,
text,
}: {
value: string;
label: string;
text: string;
}) {
return (
<div style={metricCard}>
<div style={metricValue}>{value}</div>
<div style={metricLabel}>{label}</div>
<div style={metricText}>{text}</div>
</div>
);
}

function TrustTopCard({ title, text }: { title: string; text: string }) {
return (
<div style={miniGlassCard}>
<div style={miniCardTitle}>{title}</div>
<div style={miniCardText}>{text}</div>
</div>
);
}

function TopInfoCard({ title, text }: { title: string; text: string }) {
return (
<div style={miniGlassCardSoft}>
<div style={miniCardTitle}>{title}</div>
<div style={miniCardText}>{text}</div>
</div>
);
}

function CoreMiniCard({
label,
value,
subtle,
}: {
label: string;
value: string;
subtle: string;
}) {
return (
<div style={coreMiniCard}>
<div style={coreMiniLabel}>{label}</div>
<div style={coreMiniValue}>{value}</div>
<div style={coreMiniSubtle}>{subtle}</div>
</div>
);
}

function FeatureHighlightCard({
eyebrow,
title,
text,
}: {
eyebrow: string;
title: string;
text: string;
}) {
return (
<div style={featureHighlightCard}>
<div style={sectionEyebrow}>{eyebrow}</div>
<div style={featureHighlightTitle}>{title}</div>
<div style={featureHighlightText}>{text}</div>
</div>
);
}

function LargeFeatureCard({
eyebrow,
title,
text,
}: {
eyebrow: string;
title: string;
text: string;
}) {
return (
<div style={largeFeatureCard}>
<div style={sectionEyebrow}>{eyebrow}</div>
<div style={largeFeatureTitle}>{title}</div>
<div style={largeFeatureText}>{text}</div>
</div>
);
}

function StepCard({
number,
title,
text,
}: {
number: string;
title: string;
text: string;
}) {
return (
<div style={stepCard}>
<div style={stepBadge}>{number}</div>
<div style={stepTitle}>{title}</div>
<div style={stepText}>{text}</div>
</div>
);
}

function FaqCard({
question,
answer,
}: {
question: string;
answer: string;
}) {
return (
<div style={faqCard}>
<div style={faqQuestion}>{question}</div>
<div style={faqAnswer}>{answer}</div>
</div>
);
}

function TrustRow({ title, text }: { title: string; text: string }) {
return (
<div style={trustRow}>
<div style={trustTitle}>{title}</div>
<div style={trustText}>{text}</div>
</div>
);
}

const page: React.CSSProperties = {
minHeight: "100vh",
color: "white",
background:
"radial-gradient(circle at 12% 18%, rgba(64,108,255,0.16), transparent 24%), radial-gradient(circle at 82% 16%, rgba(79,111,255,0.12), transparent 20%), radial-gradient(circle at 50% 70%, rgba(33,52,130,0.16), transparent 34%), #04070d",
};

const main: React.CSSProperties = {
padding: "34px 52px 90px",
};

const heroSection: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1.08fr 0.92fr",
gap: "54px",
alignItems: "center",
minHeight: "calc(100vh - 120px)",
marginBottom: "72px",
};

const heroLeft: React.CSSProperties = {};

const heroRight: React.CSSProperties = {
display: "flex",
justifyContent: "center",
};

const eyebrowPill: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "12px 18px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
color: "rgba(225,234,255,0.88)",
fontSize: "12px",
letterSpacing: "0.12em",
marginBottom: "26px",
boxShadow:
"inset 0 1px 0 rgba(255,255,255,0.04), 0 8px 30px rgba(0,0,0,0.18)",
backdropFilter: "blur(12px)",
WebkitBackdropFilter: "blur(12px)",
};

const eyebrowDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#e7efff",
boxShadow: "0 0 14px rgba(231,239,255,0.95)",
};

const heroTitleStyle: React.CSSProperties = {
fontSize: "92px",
lineHeight: 0.92,
letterSpacing: "-0.07em",
fontWeight: 650,
margin: "0 0 26px 0",
maxWidth: "900px",
color: "rgba(255,255,255,0.98)",
textShadow: "0 8px 40px rgba(0,0,0,0.18)",
};

const heroText: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "19px",
lineHeight: 1.9,
maxWidth: "760px",
marginBottom: "34px",
};

const ctaRow: React.CSSProperties = {
display: "flex",
alignItems: "center",
gap: "16px",
flexWrap: "wrap",
marginBottom: "26px",
};

const heroSubText: React.CSSProperties = {
color: "rgba(255,255,255,0.48)",
fontSize: "16px",
lineHeight: 1.85,
maxWidth: "740px",
marginBottom: "34px",
};

const statsRow: React.CSSProperties = {
display: "flex",
gap: "12px",
flexWrap: "wrap",
marginBottom: "36px",
};

const statPill: React.CSSProperties = {
borderRadius: "18px",
padding: "14px 16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
minWidth: "138px",
};

const statValue: React.CSSProperties = {
color: "white",
fontSize: "18px",
fontWeight: 700,
marginBottom: "4px",
};

const statLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.5)",
fontSize: "13px",
};

const miniCardGrid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1.1fr 1fr 1fr",
gap: "16px",
maxWidth: "980px",
};

const heroPanel: React.CSSProperties = {
width: "100%",
maxWidth: "650px",
minHeight: "610px",
borderRadius: "38px",
padding: "28px 28px 34px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow:
"0 30px 120px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.04)",
position: "relative",
overflow: "hidden",
backdropFilter: "blur(16px)",
WebkitBackdropFilter: "blur(16px)",
};

const heroPanelTop: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
color: "rgba(255,255,255,0.58)",
fontSize: "13px",
letterSpacing: "0.08em",
marginBottom: "18px",
};

const heroPanelLabel: React.CSSProperties = {};

const liveTag: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
};

const liveDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#d7e5ff",
boxShadow: "0 0 14px rgba(215,229,255,0.9)",
};

const coreStage: React.CSSProperties = {
position: "relative",
height: "300px",
display: "grid",
placeItems: "center",
marginBottom: "14px",
};

const coreInfoGrid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "repeat(3, 1fr)",
gap: "12px",
marginBottom: "20px",
};

const heroPanelBody: React.CSSProperties = {
textAlign: "center",
maxWidth: "530px",
margin: "0 auto",
};

const heroPanelTitle: React.CSSProperties = {
fontSize: "31px",
lineHeight: 1.18,
margin: "0 0 16px 0",
fontWeight: 700,
};

const heroPanelText: React.CSSProperties = {
margin: 0,
color: "rgba(255,255,255,0.62)",
fontSize: "16px",
lineHeight: 1.85,
};

const softPanelGlow: React.CSSProperties = {
position: "absolute",
inset: 0,
background:
"radial-gradient(circle at 50% 24%, rgba(71,109,255,0.12), transparent 26%)",
pointerEvents: "none",
};

const metricsSection: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
gap: "16px",
marginBottom: "110px",
};

const metricCard: React.CSSProperties = {
borderRadius: "26px",
padding: "24px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.018))",
};

const metricValue: React.CSSProperties = {
fontSize: "28px",
fontWeight: 700,
marginBottom: "10px",
color: "white",
};

const metricLabel: React.CSSProperties = {
fontSize: "15px",
fontWeight: 600,
color: "rgba(255,255,255,0.82)",
marginBottom: "8px",
};

const metricText: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "14px",
lineHeight: 1.7,
};

const splitSection: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1.15fr 0.85fr",
gap: "22px",
alignItems: "stretch",
marginBottom: "110px",
};

const bigPanel: React.CSSProperties = {
borderRadius: "36px",
padding: "40px",
minHeight: "420px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.015))",
position: "relative",
overflow: "hidden",
};

const sideStack: React.CSSProperties = {
display: "grid",
gap: "18px",
};

const sectionEyebrow: React.CSSProperties = {
color: "rgba(255,255,255,0.48)",
fontSize: "13px",
letterSpacing: "0.08em",
marginBottom: "18px",
};

const sectionTitle: React.CSSProperties = {
fontSize: "64px",
lineHeight: 1.02,
letterSpacing: "-0.05em",
margin: "0 0 18px 0",
maxWidth: "760px",
};

const sectionText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "18px",
lineHeight: 1.9,
maxWidth: "760px",
marginBottom: "36px",
};

const stepGrid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "16px",
};

const threeGridSection: React.CSSProperties = {
marginBottom: "110px",
display: "grid",
gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
gap: "18px",
};

const quotePanel: React.CSSProperties = {
marginBottom: "110px",
borderRadius: "36px",
padding: "42px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.018))",
display: "grid",
gridTemplateColumns: "0.95fr 1.05fr",
gap: "24px",
};

const quoteLeft: React.CSSProperties = {};

const quoteRight: React.CSSProperties = {
display: "flex",
alignItems: "flex-end",
};

const quoteText: React.CSSProperties = {
color: "rgba(255,255,255,0.84)",
fontSize: "28px",
lineHeight: 1.45,
letterSpacing: "-0.03em",
maxWidth: "760px",
};

const faqSection: React.CSSProperties = {
marginBottom: "110px",
borderRadius: "36px",
padding: "42px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.018))",
display: "grid",
gridTemplateColumns: "0.9fr 1.1fr",
gap: "28px",
};

const faqLeft: React.CSSProperties = {};

const faqRight: React.CSSProperties = {
display: "grid",
gap: "14px",
};

const contactSection: React.CSSProperties = {
marginBottom: "110px",
display: "grid",
gridTemplateColumns: "1.08fr 0.92fr",
gap: "22px",
};

const contactCard: React.CSSProperties = {
borderRadius: "34px",
padding: "36px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
};

const contactTitle: React.CSSProperties = {
fontSize: "42px",
lineHeight: 1.08,
margin: "0 0 16px 0",
};

const mailPill: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "16px 20px",
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
fontSize: "16px",
fontWeight: 500,
};

const trustStack: React.CSSProperties = {
display: "grid",
gap: "14px",
};

const finalCtaSection: React.CSSProperties = {
borderRadius: "36px",
padding: "42px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
display: "flex",
justifyContent: "space-between",
alignItems: "center",
gap: "24px",
flexWrap: "wrap",
marginBottom: "80px",
};

const finalCtaTitle: React.CSSProperties = {
fontSize: "42px",
lineHeight: 1.08,
margin: "0 0 14px 0",
maxWidth: "720px",
};

const footer: React.CSSProperties = {
padding: "0 52px 34px",
};

const footerInner: React.CSSProperties = {
borderTop: "1px solid rgba(255,255,255,0.08)",
paddingTop: "24px",
display: "flex",
justifyContent: "space-between",
gap: "20px",
flexWrap: "wrap",
};

const footerBrand: React.CSSProperties = {
fontSize: "16px",
fontWeight: 700,
letterSpacing: "0.08em",
marginBottom: "8px",
};

const footerText: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "14px",
lineHeight: 1.7,
};

const footerLinks: React.CSSProperties = {
display: "flex",
gap: "22px",
flexWrap: "wrap",
alignItems: "center",
};

const miniGlassCard: React.CSSProperties = {
borderRadius: "24px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.022))",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const miniGlassCardSoft: React.CSSProperties = {
borderRadius: "24px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.018))",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const miniCardTitle: React.CSSProperties = {
fontSize: "14px",
fontWeight: 700,
marginBottom: "10px",
color: "white",
};

const miniCardText: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "15px",
lineHeight: 1.7,
};

const coreMiniCard: React.CSSProperties = {
borderRadius: "18px",
padding: "14px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
textAlign: "center",
};

const coreMiniLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.45)",
fontSize: "12px",
marginBottom: "6px",
letterSpacing: "0.05em",
};

const coreMiniValue: React.CSSProperties = {
color: "white",
fontSize: "17px",
fontWeight: 700,
marginBottom: "4px",
};

const coreMiniSubtle: React.CSSProperties = {
color: "rgba(255,255,255,0.48)",
fontSize: "12px",
};

const featureHighlightCard: React.CSSProperties = {
borderRadius: "30px",
padding: "28px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))",
minHeight: "126px",
};

const featureHighlightTitle: React.CSSProperties = {
fontSize: "24px",
fontWeight: 700,
lineHeight: 1.2,
marginBottom: "10px",
color: "white",
};

const featureHighlightText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "16px",
lineHeight: 1.75,
};

const largeFeatureCard: React.CSSProperties = {
borderRadius: "30px",
padding: "28px",
minHeight: "200px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))",
};

const largeFeatureTitle: React.CSSProperties = {
fontSize: "26px",
fontWeight: 700,
lineHeight: 1.2,
marginBottom: "16px",
color: "white",
};

const largeFeatureText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "16px",
lineHeight: 1.82,
};

const stepCard: React.CSSProperties = {
borderRadius: "28px",
padding: "24px",
minHeight: "198px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.018))",
};

const stepBadge: React.CSSProperties = {
width: "48px",
height: "48px",
borderRadius: "18px",
display: "grid",
placeItems: "center",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
fontSize: "16px",
fontWeight: 700,
marginBottom: "20px",
};

const stepTitle: React.CSSProperties = {
fontSize: "22px",
fontWeight: 700,
color: "white",
marginBottom: "12px",
};

const stepText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "15px",
lineHeight: 1.8,
};

const faqCard: React.CSSProperties = {
borderRadius: "24px",
padding: "22px 24px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.018))",
};

const faqQuestion: React.CSSProperties = {
fontSize: "19px",
fontWeight: 700,
lineHeight: 1.3,
marginBottom: "10px",
color: "white",
};

const faqAnswer: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "15px",
lineHeight: 1.8,
};

const trustRow: React.CSSProperties = {
padding: "14px 0",
borderBottom: "1px solid rgba(255,255,255,0.08)",
};

const trustTitle: React.CSSProperties = {
fontSize: "17px",
fontWeight: 600,
color: "white",
marginBottom: "7px",
};

const trustText: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "15px",
lineHeight: 1.7,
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

const waveBarDark: React.CSSProperties = {
width: "4px",
borderRadius: "999px",
background: "#0f1422",
transformOrigin: "center",
animation: "waveBounce 1.1s ease-in-out infinite",
};

const landingCoreWrap: React.CSSProperties = {
position: "relative",
width: "240px",
height: "240px",
display: "grid",
placeItems: "center",
};

const landingCoreGlow: React.CSSProperties = {
position: "absolute",
width: "320px",
height: "320px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(82,122,255,0.18), rgba(82,122,255,0.06) 42%, transparent 72%)",
filter: "blur(12px)",
animation: "novaGlowPulse 4.8s ease-in-out infinite",
};

const landingCoreRingA: React.CSSProperties = {
position: "absolute",
width: "240px",
height: "240px",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.14)",
};

const landingCoreRingB: React.CSSProperties = {
position: "absolute",
width: "180px",
height: "180px",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.10)",
};

const landingCoreRingC: React.CSSProperties = {
position: "absolute",
width: "120px",
height: "120px",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.08)",
};

const landingCoreArcA: React.CSSProperties = {
position: "absolute",
width: "260px",
height: "260px",
borderRadius: "50%",
borderTop: "1px solid rgba(124,164,255,0.16)",
borderLeft: "1px solid rgba(124,164,255,0.04)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(18deg)",
animation: "orbitSpin 14s linear infinite",
};

const landingCoreArcB: React.CSSProperties = {
position: "absolute",
width: "200px",
height: "200px",
borderRadius: "50%",
borderRight: "1px solid rgba(175,206,255,0.14)",
borderBottom: "1px solid rgba(175,206,255,0.05)",
borderTop: "1px solid transparent",
borderLeft: "1px solid transparent",
transform: "rotate(-28deg)",
animation: "orbitSpinReverse 10s linear infinite",
};

const landingCoreArcC: React.CSSProperties = {
position: "absolute",
width: "140px",
height: "140px",
borderRadius: "50%",
borderLeft: "1px solid rgba(175,206,255,0.12)",
borderTop: "1px solid rgba(175,206,255,0.04)",
borderRight: "1px solid transparent",
borderBottom: "1px solid transparent",
transform: "rotate(35deg)",
animation: "orbitSpin 8s linear infinite",
};

const landingCoreCenter: React.CSSProperties = {
width: "50px",
height: "50px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #d7e6ff 34%, #8cb0ff 68%, #4a70ff 100%)",
boxShadow:
"0 0 18px rgba(111,156,255,0.52), 0 0 36px rgba(111,156,255,0.18)",
animation: "coreFloat 5s ease-in-out infinite",
};

const primaryCta: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "14px",
padding: "22px 34px",
borderRadius: "999px",
textDecoration: "none",
color: "white",
fontSize: "19px",
fontWeight: 600,
background:
"linear-gradient(90deg, rgba(255,255,255,0.10), rgba(255,255,255,0.035))",
border: "1px solid rgba(255,255,255,0.08)",
minWidth: "300px",
justifyContent: "center",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
};

const secondaryCta: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
justifyContent: "center",
padding: "18px 24px",
borderRadius: "999px",
textDecoration: "none",
color: "white",
fontSize: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
backdropFilter: "blur(10px)",
WebkitBackdropFilter: "blur(10px)",
};

const footerLink: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
textDecoration: "none",
fontSize: "14px",
};