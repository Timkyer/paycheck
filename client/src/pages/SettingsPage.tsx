import { useState } from "react";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";

export default function SettingsPage() {
const { user, updateProfile, logout } = useAuth();

const [form, setForm] = useState({
firstName: user?.firstName || "",
lastName: user?.lastName || "",
email: user?.email || "",
city: user?.city || "",
age: user?.age || "",
});

const [novaLanguage, setNovaLanguage] = useState("Deutsch");
const [novaTone, setNovaTone] = useState("Professionell & freundlich");
const [analysisMode, setAnalysisMode] = useState("Ausgewogen");
const [voiceReplies, setVoiceReplies] = useState(true);
const [saved, setSaved] = useState(false);

function update<K extends keyof typeof form>(key: K, value: string) {
setForm((prev) => ({ ...prev, [key]: value }));
setSaved(false);
}

function handleSave(e: React.FormEvent) {
e.preventDefault();

updateProfile({
firstName: form.firstName,
lastName: form.lastName,
city: form.city,
age: form.age,
});

setSaved(true);
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<section style={hero}>
<div style={heroBadge}>
<span style={heroDot} />
NOVARA SETTINGS
</div>

<h1 style={heroTitle}>Einstellungen</h1>

<p style={heroText}>
Verwalte hier deinen Account, passe Nova an deinen Stil an und
kontrolliere, wie sich deine Sitzung und dein Profil verhalten.
</p>
</section>

<section style={grid}>
<form onSubmit={handleSave} style={leftColumn}>
<SectionCard
title="Account"
description="Deine grundlegenden Profil- und Kontodaten."
>
<div style={twoCols}>
<Field
label="Vorname"
value={form.firstName}
onChange={(value) => update("firstName", value)}
/>
<Field
label="Nachname"
value={form.lastName}
onChange={(value) => update("lastName", value)}
/>
</div>

<div style={twoCols}>
<Field
label="Wohnort"
value={form.city}
onChange={(value) => update("city", value)}
/>
<Field
label="Alter"
value={form.age}
onChange={(value) => update("age", value)}
/>
</div>

<Field
label="E-Mail"
value={form.email}
onChange={(value) => update("email", value)}
disabled
/>

<div style={infoNote}>
Deine E-Mail ist aktuell Teil deiner Login-Struktur und wird
deshalb hier nicht geändert.
</div>

<button type="submit" style={primaryButton}>
Änderungen speichern
</button>

{saved ? <div style={savedText}>Einstellungen gespeichert.</div> : null}
</SectionCard>

<SectionCard
title="Nova Einstellungen"
description="Wie Nova mit dir arbeiten und reagieren soll."
>
<SelectField
label="Sprache"
value={novaLanguage}
onChange={setNovaLanguage}
options={["Deutsch", "English", "Deutsch + English"]}
/>

<SelectField
label="Gesprächston"
value={novaTone}
onChange={setNovaTone}
options={[
"Professionell & freundlich",
"Direkt & fokussiert",
"Locker & modern",
]}
/>

<SelectField
label="Analyse-Modus"
value={analysisMode}
onChange={setAnalysisMode}
options={[
"Ausgewogen",
"Tiefer analysieren",
"Schneller Überblick",
]}
/>

<ToggleRow
label="Voice-Antworten vorbereiten"
description="Später für die Voice-Version von Nova relevant."
enabled={voiceReplies}
onToggle={() => setVoiceReplies((prev) => !prev)}
/>
</SectionCard>

<SectionCard
title="Datenschutz & Sitzung"
description="Alles rund um lokale Speicherung und deinen Zugriff."
>
<div style={dangerBox}>
Aktuell speichert diese Version Daten lokal im Browser. Eine
echte Datenbank und produktive Nutzerverwaltung können später von
Profis eingebaut werden.
</div>

<div style={sessionActions}>
<button
type="button"
style={secondaryButton}
onClick={() => {
localStorage.removeItem("nova_profile_image");
localStorage.removeItem("nova_profile_bio");
localStorage.removeItem("nova_profile_interests");
localStorage.removeItem("nova_profile_targetJob");
localStorage.removeItem("nova_profile_skills");
localStorage.removeItem("nova_profile_experienceSummary");
localStorage.removeItem("nova_profile_educationSummary");
localStorage.removeItem("nova_profile_experiences");
localStorage.removeItem("nova_profile_education");
window.location.reload();
}}
>
Lokale Profildaten zurücksetzen
</button>

<button
type="button"
style={logoutDangerButton}
onClick={() => {
logout();
window.location.href = "/";
}}
>
Logout
</button>
</div>
</SectionCard>
</form>

<aside style={rightColumn}>
<SectionCard
title="Plan & Zugriff"
description="Dein aktueller Zugang innerhalb von Novara."
>
<div style={planCard}>
<div style={planLabel}>AKTUELLER PLAN</div>
<div style={planValue}>
{user?.isPremium ? "Premium" : "Free"}
</div>
<div style={planText}>
{user?.isPremium
? "Du hast aktuell vollen Zugriff auf freigeschaltete Premium-Elemente."
: "Du nutzt aktuell den freien Zugang. Premium erweitert Sichtbarkeit, Zugriff und Produkt-Tiefe."}
</div>
</div>
</SectionCard>

<SectionCard
title="Nova Status"
description="Wie Nova dich aktuell einordnet."
>
<InfoRow label="Profilname" value={user?.firstName || "Nicht gesetzt"} />
<InfoRow label="Ort" value={user?.city || "Nicht gesetzt"} />
<InfoRow
label="Zugriffsstatus"
value={user?.isPremium ? "Premium aktiv" : "Free aktiv"}
/>
<InfoRow label="System" value="Lokal gespeichert" />
</SectionCard>

<SectionCard
title="Hinweis für später"
description="Was Profis später hier weiter ausbauen können."
>
<ul style={bulletList}>
<li style={bulletItem}>Passwort ändern</li>
<li style={bulletItem}>Benachrichtigungen</li>
<li style={bulletItem}>Sprache & Voice-Persona</li>
<li style={bulletItem}>Stripe & Billing</li>
<li style={bulletItem}>Datenschutzexport / Daten löschen</li>
</ul>
</SectionCard>
</aside>
</section>
</main>
</div>
);
}

function SectionCard({
title,
description,
children,
}: {
title: string;
description: string;
children: React.ReactNode;
}) {
return (
<section style={sectionCard}>
<div style={sectionTop}>
<div style={sectionTitle}>{title}</div>
<div style={sectionDescription}>{description}</div>
</div>
{children}
</section>
);
}

function Field({
label,
value,
onChange,
disabled = false,
}: {
label: string;
value: string;
onChange: (value: string) => void;
disabled?: boolean;
}) {
return (
<label style={fieldWrap}>
<span style={fieldLabel}>{label}</span>
<input
value={value}
onChange={(e) => onChange(e.target.value)}
disabled={disabled}
style={{
...input,
opacity: disabled ? 0.62 : 1,
cursor: disabled ? "not-allowed" : "text",
}}
/>
</label>
);
}

function SelectField({
label,
value,
onChange,
options,
}: {
label: string;
value: string;
onChange: (value: string) => void;
options: string[];
}) {
return (
<label style={fieldWrap}>
<span style={fieldLabel}>{label}</span>
<select
value={value}
onChange={(e) => onChange(e.target.value)}
style={select}
>
{options.map((option) => (
<option key={option} value={option} style={{ color: "#111" }}>
{option}
</option>
))}
</select>
</label>
);
}

function ToggleRow({
label,
description,
enabled,
onToggle,
}: {
label: string;
description: string;
enabled: boolean;
onToggle: () => void;
}) {
return (
<div style={toggleRow}>
<div>
<div style={toggleLabel}>{label}</div>
<div style={toggleDescription}>{description}</div>
</div>

<button type="button" onClick={onToggle} style={toggleButton(enabled)}>
<span style={toggleKnob(enabled)} />
</button>
</div>
);
}

function InfoRow({ label, value }: { label: string; value: string }) {
return (
<div style={infoRow}>
<div style={infoRowLabel}>{label}</div>
<div style={infoRowValue}>{value}</div>
</div>
);
}

const page: React.CSSProperties = {
minHeight: "100vh",
background:
"radial-gradient(circle at 18% 20%, rgba(63,103,255,0.18), transparent 24%), radial-gradient(circle at 82% 18%, rgba(76,115,255,0.10), transparent 22%), radial-gradient(circle at 50% 80%, rgba(31,48,124,0.14), transparent 34%), #05070f",
color: "white",
};

const main: React.CSSProperties = {
maxWidth: "1440px",
margin: "0 auto",
padding: "34px 28px 70px",
};

const hero: React.CSSProperties = {
marginBottom: "24px",
};

const heroBadge: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "10px 16px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.78)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "14px",
};

const heroDot: React.CSSProperties = {
width: "8px",
height: "8px",
borderRadius: "50%",
background: "#d7e5ff",
boxShadow: "0 0 12px rgba(215,229,255,0.95)",
};

const heroTitle: React.CSSProperties = {
fontSize: "52px",
lineHeight: 1,
letterSpacing: "-0.04em",
margin: "0 0 12px 0",
};

const heroText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "17px",
lineHeight: 1.8,
maxWidth: "840px",
margin: 0,
};

const grid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "minmax(0, 1fr) 380px",
gap: "22px",
alignItems: "start",
};

const leftColumn: React.CSSProperties = {
display: "grid",
gap: "22px",
};

const rightColumn: React.CSSProperties = {
display: "grid",
gap: "22px",
position: "sticky",
top: "96px",
};

const sectionCard: React.CSSProperties = {
borderRadius: "30px",
padding: "24px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
backdropFilter: "blur(14px)",
boxShadow: "0 20px 80px rgba(0,0,0,0.26)",
};

const sectionTop: React.CSSProperties = {
marginBottom: "18px",
};

const sectionTitle: React.CSSProperties = {
fontSize: "24px",
fontWeight: 700,
marginBottom: "6px",
};

const sectionDescription: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "14px",
lineHeight: 1.7,
};

const twoCols: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "14px",
};

const fieldWrap: React.CSSProperties = {
display: "grid",
gap: "8px",
marginBottom: "14px",
};

const fieldLabel: React.CSSProperties = {
fontSize: "13px",
color: "rgba(255,255,255,0.72)",
};

const input: React.CSSProperties = {
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
padding: "15px 16px",
fontSize: "15px",
outline: "none",
};

const select: React.CSSProperties = {
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
padding: "15px 16px",
fontSize: "15px",
outline: "none",
};

const infoNote: React.CSSProperties = {
borderRadius: "16px",
padding: "14px 16px",
background: "rgba(255,255,255,0.03)",
border: "1px solid rgba(255,255,255,0.08)",
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.7,
marginBottom: "14px",
};

const primaryButton: React.CSSProperties = {
border: "none",
borderRadius: "16px",
padding: "14px 18px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
fontWeight: 700,
};

const secondaryButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.10)",
borderRadius: "16px",
padding: "14px 18px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "14px",
fontWeight: 600,
};

const logoutDangerButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.10)",
borderRadius: "16px",
padding: "14px 18px",
background:
"linear-gradient(135deg, rgba(244,247,255,0.98), rgba(212,225,255,0.94))",
color: "#101527",
cursor: "pointer",
fontSize: "14px",
fontWeight: 700,
};

const savedText: React.CSSProperties = {
marginTop: "14px",
color: "#bdf5bd",
fontSize: "14px",
};

const toggleRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "18px",
alignItems: "center",
padding: "16px 0 6px",
};

const toggleLabel: React.CSSProperties = {
fontSize: "15px",
fontWeight: 700,
marginBottom: "6px",
};

const toggleDescription: React.CSSProperties = {
color: "rgba(255,255,255,0.58)",
fontSize: "14px",
lineHeight: 1.7,
};

function toggleButton(enabled: boolean): React.CSSProperties {
return {
width: "62px",
height: "36px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: enabled
? "linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))"
: "rgba(255,255,255,0.08)",
cursor: "pointer",
position: "relative",
transition: "all 0.2s ease",
flexShrink: 0,
};
}

function toggleKnob(enabled: boolean): React.CSSProperties {
return {
position: "absolute",
top: "4px",
left: enabled ? "31px" : "4px",
width: "26px",
height: "26px",
borderRadius: "50%",
background: "white",
transition: "all 0.2s ease",
};
}

const dangerBox: React.CSSProperties = {
borderRadius: "18px",
padding: "16px 18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "rgba(255,255,255,0.72)",
fontSize: "14px",
lineHeight: 1.8,
marginBottom: "16px",
};

const sessionActions: React.CSSProperties = {
display: "flex",
gap: "12px",
flexWrap: "wrap",
};

const planCard: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(128,154,255,0.18)",
background:
"linear-gradient(180deg, rgba(85,117,255,0.10), rgba(255,255,255,0.03))",
};

const planLabel: React.CSSProperties = {
color: "rgba(207,220,255,0.88)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "10px",
};

const planValue: React.CSSProperties = {
fontSize: "30px",
lineHeight: 1,
fontWeight: 700,
marginBottom: "10px",
};

const planText: React.CSSProperties = {
color: "rgba(255,255,255,0.66)",
fontSize: "14px",
lineHeight: 1.75,
};

const infoRow: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
gap: "12px",
padding: "12px 0",
borderBottom: "1px solid rgba(255,255,255,0.06)",
};

const infoRowLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.52)",
fontSize: "14px",
};

const infoRowValue: React.CSSProperties = {
color: "white",
fontSize: "14px",
fontWeight: 600,
};

const bulletList: React.CSSProperties = {
margin: 0,
paddingLeft: "18px",
};

const bulletItem: React.CSSProperties = {
color: "rgba(255,255,255,0.72)",
fontSize: "14px",
lineHeight: 1.9,
};
