import { useMemo, useState } from "react";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";

type PremiumPlan = "starter" | "pro" | "elite";

export default function PremiumPage() {
  const { activatePremium } = useAuth();

  const [selectedPlan, setSelectedPlan] = useState<PremiumPlan>("pro");

  const selectedContent = useMemo(() => {
    return planDetails[selectedPlan];
  }, [selectedPlan]);

  function handleSelect(plan: PremiumPlan) {
    setSelectedPlan(plan);

    const detailsSection = document.getElementById("premium-details");
    if (detailsSection) {
      detailsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleBuy(plan: PremiumPlan) {
    activatePremium();
  }

return (
<div style={page}>
<Navbar />

<main style={main}>
<section style={heroSection}>
<div style={heroGlowLeft} />
<div style={heroGlowRight} />

<div style={heroBadge}>
<span style={heroDot} />
NOVARA PREMIUM
</div>

<h1 style={heroTitle}>Schalte dir vollen Zugang zu Nova frei</h1>

<p style={heroText}>
Die kostenlose Version zeigt dir nur den Einstieg. Premium gibt dir
Zugriff auf die besten Job-Matches, priorisierte Treffer und ein
deutlich stärkeres Karriere-Erlebnis. So sparst du Zeit, siehst die
wertvollsten Chancen zuerst und holst deutlich mehr aus Novara heraus.
</p>

<div style={factRow}>
<FactPill label="Kostenlos" value="Nur 1 Match sichtbar" />
<FactPill label="Premium" value="Top Jobs sofort sichtbar" />
<FactPill label="Vorteil" value="Bessere Chancen, schnellerer Überblick" />
<FactPill label="Nächster Schritt" value="Direkt zum Premium-Zugang" />
</div>
</section>

<section style={plansSection}>
<div style={sectionTop}>
<div style={eyebrow}>PLANS</div>
<h2 style={sectionTitle}>Drei Premium-Angebote für drei Nutzertypen</h2>
<p style={sectionText}>
Wähle das Modell, das am besten zu deinem Ziel passt: schneller Einstieg,
maximale Preis-Leistung oder die volle Premium-Version ohne Limit.
</p>
</div>

<div style={plansGrid}>
<PlanCard
active={selectedPlan === "starter"}
name="Starter"
price="9,99€"
priceSub="/ Monat"
subtitle="Perfekt, wenn du sofort alle gelockten Job-Matches freischalten und deutlich mehr Chancen sehen willst."
highlights={[
"Alle Premium Jobs sichtbar",
"Direkte Sicht auf priorisierte Treffer",
"Schneller Upgrade-Schritt aus Free heraus",
]}
onDetails={() => handleSelect("starter")}
onBuy={() => handleBuy("starter")}
/>

<PlanCard
active={selectedPlan === "pro"}
name="Pro"
price="19,99€"
priceSub="/ Monat"
subtitle="Das stärkste Gesamtpaket für Nutzer, die nicht nur Jobs sehen, sondern wirklich besser und gezielter vorankommen wollen."
highlights={[
"Alle Jobs + smartere Match-Struktur",
"Stärkeres Profil im gesamten Flow",
"Beste Balance aus Nutzen, Preis und Wirkung",
]}
onDetails={() => handleSelect("pro")}
onBuy={() => handleBuy("pro")}
featured
/>

<PlanCard
active={selectedPlan === "elite"}
name="Elite"
price="39,99€"
priceSub="/ Monat"
subtitle="Die volle Premium-Version für Nutzer, die maximale Sichtbarkeit, höchste Qualität und das beste Novara-Erlebnis wollen."
highlights={[
"Volle Freischaltung aller Matches",
"Maximaler Zugang ohne Limits",
"Beste Basis für zukünftige KI-Features",
]}
onDetails={() => handleSelect("elite")}
onBuy={() => handleBuy("elite")}
/>
</div>
</section>

<section id="premium-details" style={detailsSection}>
<div style={detailsHeader}>
<div style={detailsIntroBlock}>
<div style={eyebrow}>DETAILS</div>
<h2 style={sectionTitle}>{selectedContent.title}</h2>
<p style={sectionText}>{selectedContent.intro}</p>
</div>

<div style={detailsPriceCard}>
<div style={detailsPricePlan}>{selectedContent.badge}</div>
<div style={detailsPriceValue}>
{selectedContent.price}
<span style={detailsPriceSub}>{selectedContent.priceSub}</span>
</div>
<div style={detailsPriceText}>{selectedContent.priceText}</div>
</div>
</div>

<div style={detailsBody}>
<div style={detailsMainCard}>
<DetailBlock
title="Für wen ist dieses Paket gedacht?"
text={selectedContent.forWho}
/>

<DetailListBlock
title="Was ist enthalten?"
items={selectedContent.includes}
/>

<DetailBlock
title="Warum lohnt sich dieses Upgrade?"
text={selectedContent.whyItMatters}
/>

<DetailBlock
title="Wie fühlt es sich im Produkt an?"
text={selectedContent.experience}
/>

<DetailBlock
title="Warum ist dieses Paket so attraktiv?"
text={selectedContent.businessFit}
/>
</div>

<div style={detailsSideColumn}>
<div style={sideCard}>
<div style={sideTitle}>Kurzfakten</div>
<div style={sideFacts}>
{selectedContent.quickFacts.map((fact) => (
<div key={fact.label} style={sideFactItem}>
<div style={sideFactLabel}>{fact.label}</div>
<div style={sideFactValue}>{fact.value}</div>
</div>
))}
</div>
</div>

<div style={sideCard}>
<div style={sideTitle}>Was du damit gewinnst</div>
<p style={sideText}>
Du bekommst mehr Sichtbarkeit, mehr relevante Treffer und einen
deutlich klareren Überblick darüber, welche Jobs sich wirklich lohnen.
Statt nur zu suchen, arbeitest du mit einer Version von Novara,
die dir echte Vorteile freischaltet.
</p>
</div>

<div style={sideCard}>
<div style={sideTitle}>Jetzt freischalten</div>
<p style={sideText}>
Wenn du mehr aus deiner Jobsuche machen willst, ist Premium der
schnellste Weg. Ein Upgrade reicht, um sofort deutlich mehr Chancen
zu sehen als in der kostenlosen Version.
</p>

<button
type="button"
style={ctaButton}
onClick={() => handleBuy(selectedPlan)}
>
Premium erwerben
</button>
</div>
</div>
</div>
</section>
</main>
</div>
);
}

function PlanCard({
active,
name,
price,
priceSub,
subtitle,
highlights,
onDetails,
onBuy,
featured = false,
}: {
active: boolean;
name: string;
price: string;
priceSub: string;
subtitle: string;
highlights: string[];
onDetails: () => void;
onBuy: () => void;
featured?: boolean;
}) {
return (
<div
style={{
...planCard,
...(active ? activePlanCard : {}),
...(featured ? featuredPlanCard : {}),
}}
>
{featured ? <div style={featuredBadge}>MOST POPULAR</div> : null}

<div
role="button"
tabIndex={0}
onClick={onDetails}
onKeyDown={(e) => {
if (e.key === "Enter" || e.key === " ") onDetails();
}}
style={planTopClickable}
>
<div style={planName}>{name}</div>

<div style={planPrice}>
{price}
<span style={planPriceSub}>{priceSub}</span>
</div>

<div style={planSubtitle}>{subtitle}</div>

<div style={planHighlights}>
{highlights.map((item) => (
<div key={item} style={planHighlightItem}>
<span style={planHighlightDot} />
{item}
</div>
))}
</div>
</div>

<div style={planButtonRow}>
<button type="button" onClick={onDetails} style={secondaryPlanButton}>
Details ansehen
</button>

<button type="button" onClick={onBuy} style={primaryPlanButton}>
Premium erwerben
</button>
</div>
</div>
);
}

function FactPill({ label, value }: { label: string; value: string }) {
return (
<div style={factPill}>
<div style={factLabel}>{label}</div>
<div style={factValue}>{value}</div>
</div>
);
}

function DetailBlock({ title, text }: { title: string; text: string }) {
return (
<div style={detailBlock}>
<div style={detailTitle}>{title}</div>
<p style={detailParagraph}>{text}</p>
</div>
);
}

function DetailListBlock({
title,
items,
}: {
title: string;
items: string[];
}) {
return (
<div style={detailBlock}>
<div style={detailTitle}>{title}</div>
<ul style={detailList}>
{items.map((item) => (
<li key={item} style={detailListItem}>
{item}
</li>
))}
</ul>
</div>
);
}

const planDetails: Record<
PremiumPlan,
{
title: string;
badge: string;
price: string;
priceSub: string;
priceText: string;
intro: string;
forWho: string;
includes: string[];
whyItMatters: string;
experience: string;
businessFit: string;
quickFacts: { label: string; value: string }[];
}
> = {
starter: {
title: "Starter Premium",
badge: "STARTER",
price: "9,99€",
priceSub: " / Monat",
priceText: "Der schnellste und einfachste Einstieg in Premium.",
intro:
"Starter ist ideal für alle, die sofort mehr sehen wollen. Du schaltest die gelockten Premium-Matches frei und bekommst direkt Zugang zu den wichtigsten Chancen, ohne lange zu überlegen.",
forWho:
"Dieses Paket ist perfekt für Nutzer, die die kostenlose Version bereits interessant finden und jetzt einfach den nächsten Schritt machen wollen. Wer schnell mehr Matches sehen und sofort mehr Möglichkeiten haben will, ist hier genau richtig.",
includes: [
"Alle gelockten Premium-Jobangebote sichtbar",
"Direkter Zugriff auf priorisierte Treffer",
"Klarerer Überblick statt nur Basisansicht",
"Sofort spürbarer Mehrwert gegenüber Free",
],
whyItMatters:
"Starter lohnt sich, weil du mit wenig Aufwand sofort mehr Chancen freischaltest. Statt nur einen kleinen Einblick zu sehen, bekommst du direkt einen deutlich größeren Überblick über interessante Treffer.",
experience:
"Im Produkt fühlt sich Starter wie ein sofortiger Unlock an: mehr Jobs, weniger Barrieren und ein direkterer Weg zu den Chancen, die wirklich relevant für dich sind.",
businessFit:
"Starter ist besonders attraktiv, weil es der leichteste Einstieg in Premium ist. Der Preis ist niedrig genug für einen spontanen Kauf, der Nutzen aber sofort sichtbar.",
quickFacts: [
{ label: "Preisniveau", value: "Niedrige Einstiegshürde" },
{ label: "Ideal für", value: "Schnellen Unlock" },
{ label: "Größter Vorteil", value: "Mehr Jobs sofort sichtbar" },
{ label: "Perfekt für", value: "Ersten Premium-Schritt" },
],
},
pro: {
title: "Pro Premium",
badge: "PRO",
price: "19,99€",
priceSub: " / Monat",
priceText: "Das stärkste Gesamtpaket für die meisten Nutzer.",
intro:
"Pro ist die beste Wahl für alle, die Premium nicht nur als Freischaltung sehen, sondern als echtes Upgrade ihrer gesamten Jobsuche. Mehr Struktur, bessere Priorisierung und ein deutlich stärkeres Erlebnis.",
forWho:
"Dieses Paket ist für Nutzer gedacht, die aktiv auf Jobsuche sind und nicht nur mehr Treffer, sondern bessere Orientierung und mehr Qualität in ihrem gesamten Flow wollen.",
includes: [
"Alle Premium Jobs und priorisierten Treffer",
"Erweiterte Profilwirkung im Matching-Flow",
"Mehr Kontext und bessere Struktur",
"Deutlich stärkeres Premium-Erlebnis im Alltag",
],
whyItMatters:
"Pro ist so attraktiv, weil es nicht nur mehr zeigt, sondern die ganze Nutzung wertvoller macht. Du bekommst nicht einfach Masse, sondern ein klareres, stärkeres und professionelleres Erlebnis.",
experience:
"Im Produkt fühlt sich Pro wie die echte Vollversion an, die die meisten Nutzer eigentlich haben wollen: mehr Qualität, mehr Übersicht und ein deutlich stärkeres Gefühl von Kontrolle.",
businessFit:
"Pro ist das attraktivste Gesamtpaket, weil es den besten Mix aus Preis, Nutzen und wahrgenommenem Wert bietet. Es fühlt sich nach einem echten Upgrade an und nicht nur nach einem kleinen Zusatz.",
quickFacts: [
{ label: "Preisniveau", value: "Stärkstes Kernangebot" },
{ label: "Ideal für", value: "Aktive Jobsuchende" },
{ label: "Größter Vorteil", value: "Beste Preis-Leistung" },
{ label: "Perfekt für", value: "Volles Standard-Premium" },
],
},
elite: {
title: "Elite Premium",
badge: "ELITE",
price: "39,99€",
priceSub: " / Monat",
priceText: "Die maximale Premium-Version ohne Limit.",
intro:
"Elite ist die High-End Version für Nutzer, die das Maximum aus Novara herausholen wollen. Wer keine Kompromisse will und das stärkste Erlebnis sucht, bekommt hier den vollen Zugang.",
forWho:
"Dieses Paket ist ideal für ambitionierte Nutzer, die maximale Sichtbarkeit, volle Freischaltung und das hochwertigste Produkt-Erlebnis wollen.",
includes: [
"Volle Freischaltung aller Job-Matches",
"Maximale Priorisierung und Premium-Tiefe",
"Beste Grundlage für spätere KI-Features",
"High-End Gefühl im gesamten Produkt-Flow",
],
whyItMatters:
"Elite lohnt sich für alle, die nicht irgendwo dazwischen stehen wollen, sondern direkt die stärkste Version nutzen möchten. Wer maximale Chancen, maximale Sichtbarkeit und maximale Qualität will, ist hier richtig.",
experience:
"Im Produkt fühlt sich Elite wie die absolute Vollversion an: keine Barrieren, keine Limits, kein Zurückhalten. Alles ist offen, priorisiert und auf das bestmögliche Erlebnis ausgerichtet.",
businessFit:
"Elite wirkt besonders stark, weil es euch und dem Nutzer zeigt, dass Novara nicht nur ein kleines Tool ist, sondern ein Produkt mit echter Premium-Tiefe und klarem High-End Anspruch.",
quickFacts: [
{ label: "Preisniveau", value: "High-End Angebot" },
{ label: "Ideal für", value: "Power User" },
{ label: "Größter Vorteil", value: "Maximaler Zugang" },
{ label: "Perfekt für", value: "Volles Premium-Erlebnis" },
],
},
};

const page: React.CSSProperties = {
minHeight: "100vh",
background:
"radial-gradient(circle at 18% 18%, rgba(55,95,255,0.14), transparent 24%), radial-gradient(circle at 82% 16%, rgba(73,104,255,0.10), transparent 20%), radial-gradient(circle at 50% 72%, rgba(30,48,120,0.16), transparent 34%), #04070d",
color: "white",
};

const main: React.CSSProperties = {
maxWidth: "1280px",
margin: "0 auto",
padding: "40px 28px 90px",
};

const heroSection: React.CSSProperties = {
position: "relative",
textAlign: "center",
padding: "42px 0 24px",
overflow: "hidden",
};

const heroGlowLeft: React.CSSProperties = {
position: "absolute",
left: "-140px",
top: "0px",
width: "280px",
height: "280px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(104,132,255,0.12), transparent 72%)",
filter: "blur(18px)",
pointerEvents: "none",
};

const heroGlowRight: React.CSSProperties = {
position: "absolute",
right: "-140px",
top: "20px",
width: "280px",
height: "280px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(104,132,255,0.09), transparent 72%)",
filter: "blur(18px)",
pointerEvents: "none",
};

const heroBadge: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "12px 18px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.78)",
fontSize: "13px",
letterSpacing: "0.08em",
marginBottom: "22px",
};

const heroDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#d7e5ff",
boxShadow: "0 0 14px rgba(215,229,255,0.95)",
};

const heroTitle: React.CSSProperties = {
fontSize: "66px",
lineHeight: 1.02,
letterSpacing: "-0.05em",
margin: "0 0 16px 0",
maxWidth: "980px",
marginInline: "auto",
};

const heroText: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "18px",
lineHeight: 1.85,
maxWidth: "920px",
margin: "0 auto 28px",
};

const factRow: React.CSSProperties = {
display: "flex",
gap: "14px",
flexWrap: "wrap",
justifyContent: "center",
};

const factPill: React.CSSProperties = {
minWidth: "180px",
padding: "14px 16px",
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
};

const factLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "12px",
marginBottom: "6px",
};

const factValue: React.CSSProperties = {
color: "white",
fontSize: "15px",
fontWeight: 600,
};

const plansSection: React.CSSProperties = {
marginTop: "36px",
};

const sectionTop: React.CSSProperties = {
marginBottom: "24px",
};

const eyebrow: React.CSSProperties = {
fontSize: "12px",
letterSpacing: "0.08em",
color: "rgba(166,186,255,0.9)",
marginBottom: "10px",
};

const sectionTitle: React.CSSProperties = {
fontSize: "42px",
lineHeight: 1.05,
letterSpacing: "-0.04em",
margin: "0 0 12px 0",
};

const sectionText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "16px",
lineHeight: 1.8,
margin: 0,
maxWidth: "860px",
};

const plansGrid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr 1fr",
gap: "18px",
};

const planCard: React.CSSProperties = {
position: "relative",
borderRadius: "30px",
padding: "28px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow: "0 20px 80px rgba(0,0,0,0.24)",
textAlign: "left",
color: "white",
};

const activePlanCard: React.CSSProperties = {
border: "1px solid rgba(128,154,255,0.28)",
boxShadow: "0 26px 90px rgba(45,72,160,0.22)",
};

const featuredPlanCard: React.CSSProperties = {
background:
"linear-gradient(180deg, rgba(74,105,255,0.14), rgba(255,255,255,0.02))",
};

const featuredBadge: React.CSSProperties = {
position: "absolute",
top: "18px",
right: "18px",
padding: "8px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.10)",
background: "rgba(255,255,255,0.05)",
color: "rgba(222,232,255,0.92)",
fontSize: "11px",
letterSpacing: "0.08em",
};

const planTopClickable: React.CSSProperties = {
cursor: "pointer",
};

const planName: React.CSSProperties = {
fontSize: "24px",
fontWeight: 700,
marginBottom: "14px",
};

const planPrice: React.CSSProperties = {
fontSize: "40px",
lineHeight: 1,
fontWeight: 700,
letterSpacing: "-0.04em",
marginBottom: "12px",
};

const planPriceSub: React.CSSProperties = {
fontSize: "15px",
color: "rgba(255,255,255,0.58)",
marginLeft: "6px",
fontWeight: 500,
};

const planSubtitle: React.CSSProperties = {
color: "rgba(255,255,255,0.66)",
fontSize: "15px",
lineHeight: 1.75,
marginBottom: "18px",
};

const planHighlights: React.CSSProperties = {
display: "grid",
gap: "10px",
marginBottom: "22px",
};

const planHighlightItem: React.CSSProperties = {
display: "flex",
alignItems: "center",
gap: "10px",
color: "rgba(255,255,255,0.82)",
fontSize: "14px",
};

const planHighlightDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#dce6ff",
boxShadow: "0 0 14px rgba(220,230,255,0.85)",
};

const planButtonRow: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "12px",
};

const secondaryPlanButton: React.CSSProperties = {
width: "100%",
borderRadius: "18px",
padding: "15px 18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
color: "white",
textAlign: "center",
fontSize: "15px",
fontWeight: 600,
cursor: "pointer",
};

const primaryPlanButton: React.CSSProperties = {
width: "100%",
borderRadius: "18px",
padding: "15px 18px",
border: "none",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
textAlign: "center",
fontSize: "15px",
fontWeight: 600,
cursor: "pointer",
};

const detailsSection: React.CSSProperties = {
marginTop: "36px",
borderRadius: "34px",
padding: "30px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow: "0 24px 100px rgba(0,0,0,0.28)",
};

const detailsHeader: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "24px",
alignItems: "start",
marginBottom: "26px",
};

const detailsIntroBlock: React.CSSProperties = {
flex: 1,
};

const detailsPriceCard: React.CSSProperties = {
width: "320px",
borderRadius: "26px",
padding: "24px",
border: "1px solid rgba(128,154,255,0.18)",
background:
"linear-gradient(180deg, rgba(85,117,255,0.10), rgba(255,255,255,0.03))",
};

const detailsPricePlan: React.CSSProperties = {
color: "rgba(207,220,255,0.88)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};

const detailsPriceValue: React.CSSProperties = {
fontSize: "38px",
lineHeight: 1,
letterSpacing: "-0.05em",
fontWeight: 700,
marginBottom: "10px",
};

const detailsPriceSub: React.CSSProperties = {
fontSize: "14px",
color: "rgba(255,255,255,0.58)",
marginLeft: "6px",
fontWeight: 500,
};

const detailsPriceText: React.CSSProperties = {
color: "rgba(255,255,255,0.66)",
fontSize: "14px",
lineHeight: 1.7,
};

const detailsBody: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 340px",
gap: "22px",
};

const detailsMainCard: React.CSSProperties = {
borderRadius: "28px",
padding: "26px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const detailBlock: React.CSSProperties = {
marginBottom: "26px",
};

const detailTitle: React.CSSProperties = {
fontSize: "22px",
fontWeight: 700,
marginBottom: "12px",
};

const detailParagraph: React.CSSProperties = {
margin: 0,
color: "rgba(255,255,255,0.68)",
fontSize: "15px",
lineHeight: 1.85,
};

const detailList: React.CSSProperties = {
margin: 0,
paddingLeft: "20px",
};

const detailListItem: React.CSSProperties = {
color: "rgba(255,255,255,0.82)",
fontSize: "15px",
lineHeight: 1.9,
marginBottom: "6px",
};

const detailsSideColumn: React.CSSProperties = {
display: "grid",
gap: "18px",
};

const sideCard: React.CSSProperties = {
borderRadius: "24px",
padding: "22px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const sideTitle: React.CSSProperties = {
fontSize: "18px",
fontWeight: 700,
marginBottom: "14px",
};

const sideFacts: React.CSSProperties = {
display: "grid",
gap: "12px",
};

const sideFactItem: React.CSSProperties = {
borderRadius: "16px",
padding: "12px 14px",
border: "1px solid rgba(255,255,255,0.07)",
background: "rgba(255,255,255,0.03)",
};

const sideFactLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "12px",
marginBottom: "6px",
};

const sideFactValue: React.CSSProperties = {
color: "white",
fontSize: "14px",
fontWeight: 600,
};

const sideText: React.CSSProperties = {
color: "rgba(255,255,255,0.68)",
fontSize: "14px",
lineHeight: 1.8,
margin: 0,
};

const ctaButton: React.CSSProperties = {
width: "100%",
border: "none",
borderRadius: "16px",
padding: "15px 16px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 600,
marginTop: "16px",
};
