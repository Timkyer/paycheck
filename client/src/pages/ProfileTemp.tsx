import { useMemo, useState } from "react";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";
import { useNina } from "../context/NinaContext";

type ExperienceItem = {
id: string;
title: string;
company: string;
period: string;
description: string;
};

type EducationItem = {
id: string;
school: string;
degree: string;
period: string;
};

export default function ProfilePage() {
const { user, updateProfile } = useAuth();
const nina = useNina();

const [profileImage, setProfileImage] = useState<string | null>(
localStorage.getItem("nina_profile_image") || null
);

const [form, setForm] = useState({
firstName: user?.firstName || "",
lastName: user?.lastName || "",
city: user?.city || "",
age: user?.age || "",
email: user?.email || "",
bio:
localStorage.getItem("nina_profile_bio") ||
`Hi, ich bin ${user?.firstName || "User"} und baue aktuell mit Nina mein Karriereprofil auf.`,
interests:
localStorage.getItem("nina_profile_interests") ||
"Marketing, KI, Startups, Content",
targetJob:
localStorage.getItem("nina_profile_targetJob") || "Noch offen",
skills:
localStorage.getItem("nina_profile_skills") ||
"Kommunikation, Kreativität, Lernbereitschaft",
experienceSummary:
localStorage.getItem("nina_profile_experienceSummary") ||
"Erste praktische Erfahrungen, hohe Motivation und Bereitschaft, mich schnell in neue Themen einzuarbeiten.",
educationSummary:
localStorage.getItem("nina_profile_educationSummary") ||
"Schule / Ausbildung / Weiterbildung wird weiter ergänzt.",
});

const [experiences, setExperiences] = useState<ExperienceItem[]>(() => {
const raw = localStorage.getItem("nina_profile_experiences");
if (raw) return JSON.parse(raw);

return [
{
id: crypto.randomUUID(),
title: "Erste praktische Erfahrung",
company: "Selbst / Projekt",
period: "2024 - heute",
description:
"Eigene Projekte aufgebaut, neue Tools gelernt und erste berufliche Richtung entwickelt.",
},
];
});

const [education, setEducation] = useState<EducationItem[]>(() => {
const raw = localStorage.getItem("nina_profile_education");
if (raw) return JSON.parse(raw);

return [
{
id: crypto.randomUUID(),
school: "Eigener Bildungsweg",
degree: "Wird ergänzt",
period: "Aktuell",
},
];
});

const [saved, setSaved] = useState(false);

const novaInsights = useMemo(() => {
const interestList = form.interests
.split(",")
.map((item) => item.trim())
.filter(Boolean);

const skillList = form.skills
.split(",")
.map((item) => item.trim())
.filter(Boolean);

let profileDirection = "Orientierung";
if (form.targetJob.toLowerCase().includes("marketing")) profileDirection = "Marketing";
if (form.targetJob.toLowerCase().includes("design")) profileDirection = "Design / Creative";
if (form.targetJob.toLowerCase().includes("sales")) profileDirection = "Sales / Business";
if (
form.targetJob.toLowerCase().includes("developer") ||
form.targetJob.toLowerCase().includes("frontend") ||
form.targetJob.toLowerCase().includes("backend")
) {
profileDirection = "Development";
}

return {
direction: profileDirection,
strongestSignals: interestList.slice(0, 4),
topSkills: skillList.slice(0, 4),
profileScore: Math.min(
96,
28 +
(form.bio.trim() ? 8 : 0) +
(form.targetJob.trim() && form.targetJob !== "Noch offen" ? 12 : 0) +
Math.min(20, interestList.length * 4) +
Math.min(20, skillList.length * 4) +
Math.min(16, experiences.length * 6)
),
};
}, [form, experiences]);

function update<K extends keyof typeof form>(key: K, value: string) {
setForm((prev) => ({ ...prev, [key]: value }));
setSaved(false);
}

function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
const file = e.target.files?.[0];
if (!file) return;

const reader = new FileReader();
reader.onload = () => {
const result = String(reader.result);
setProfileImage(result);
localStorage.setItem("nina_profile_image", result);
};
reader.readAsDataURL(file);
setSaved(false);
}

function addExperience() {
setExperiences((prev) => [
...prev,
{
id: crypto.randomUUID(),
title: "",
company: "",
period: "",
description: "",
},
]);
setSaved(false);
}

function updateExperience(id: string, field: keyof ExperienceItem, value: string) {
setExperiences((prev) =>
prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
);
setSaved(false);
}

function removeExperience(id: string) {
setExperiences((prev) => prev.filter((item) => item.id !== id));
setSaved(false);
}

function addEducation() {
setEducation((prev) => [
...prev,
{
id: crypto.randomUUID(),
school: "",
degree: "",
period: "",
},
]);
setSaved(false);
}

function updateEducation(id: string, field: keyof EducationItem, value: string) {
setEducation((prev) =>
prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
);
setSaved(false);
}

function removeEducation(id: string) {
setEducation((prev) => prev.filter((item) => item.id !== id));
setSaved(false);
}

function fillWithNovaSuggestions() {
update("bio", `Ich bin ${form.firstName || "der Nutzer"} aus ${form.city || "meiner Region"} und arbeite aktuell gemeinsam mit Nina daran, mein Profil für passende Karrierewege zu schärfen. Ich bin motiviert, entwicklungsbereit und möchte gezielt den nächsten beruflichen Schritt machen.`);
update("interests", "Marketing, Kommunikation, KI, digitale Arbeit, Wachstum");
update("targetJob", "Marketing / Communication / Brand");
update("skills", "Kommunikation, Kreativität, Lernbereitschaft, Zielorientierung, Eigeninitiative");
update(
"experienceSummary",
"Ich bringe erste praktische Erfahrungen, hohe Motivation und den Willen mit, mich schnell in neue Aufgaben einzuarbeiten."
);
update(
"educationSummary",
"Aktueller Bildungsweg und weitere Qualifikationen werden laufend ergänzt."
);

setExperiences([
{
id: crypto.randomUUID(),
title: "Eigenes Projekt / Selbstständige Lernphase",
company: "Persönliche Entwicklung",
period: "2024 - heute",
description:
"Selbstständig neue Themen gelernt, digitale Tools genutzt und an beruflicher Orientierung gearbeitet.",
},
]);

setEducation([
{
id: crypto.randomUUID(),
school: "Schule / Bildungsweg",
degree: "Wird konkretisiert",
period: "Aktuell",
},
]);

setSaved(false);
}

function handleSave(e: React.FormEvent) {
e.preventDefault();

updateProfile({
firstName: form.firstName,
lastName: form.lastName,
city: form.city,
age: form.age,
email: form.email,
});

localStorage.setItem("nina_profile_bio", form.bio);
localStorage.setItem("nina_profile_interests", form.interests);
localStorage.setItem("nina_profile_targetJob", form.targetJob);
localStorage.setItem("nina_profile_skills", form.skills);
localStorage.setItem("nina_profile_experienceSummary", form.experienceSummary);
localStorage.setItem("nina_profile_educationSummary", form.educationSummary);
localStorage.setItem("nina_profile_experiences", JSON.stringify(experiences));
localStorage.setItem("nina_profile_education", JSON.stringify(education));

setSaved(true);
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<div style={hero}>
<div style={heroGlowLeft} />
<div style={heroGlowRight} />

<div style={heroCard}>
<div style={profileTop}>
<div style={avatarColumn}>
<div style={avatarWrap}>
{profileImage ? (
<img src={profileImage} alt="Profil" style={avatarImage} />
) : (
<div style={avatarFallback}>
{(form.firstName?.[0] || "N").toUpperCase()}
{(form.lastName?.[0] || "U").toUpperCase()}
</div>
)}
</div>

<label style={uploadButton}>
Profilbild ändern
<input
type="file"
accept="image/*"
onChange={handleImageUpload}
style={{ display: "none" }}
/>
</label>
</div>

<div style={heroInfo}>
<div style={eyebrow}>NINA PROFILE</div>
<h1 style={title}>
{form.firstName} {form.lastName}
</h1>
<p style={subtitle}>
Dein persönliches Karriereprofil. Nina kann Vorschläge eintragen und du kannst alles jederzeit selbst anpassen.
</p>

<div style={heroMeta}>
<MetaPill label="Wohnort" value={form.city || "Nicht gesetzt"} />
<MetaPill label="Alter" value={form.age || "Nicht gesetzt"} />
<MetaPill label="Ziel" value={form.targetJob || "Offen"} />
</div>

<div style={heroActions}>
<button type="button" onClick={fillWithNovaSuggestions} style={secondaryButton}>
Mit Nina vorfüllen
</button>
<button type="submit" form="profile-form" style={primaryButton}>
Profil speichern
</button>
</div>

{saved ? <div style={savedText}>Profil gespeichert.</div> : null}
</div>
</div>
</div>
</div>

<div style={contentGrid}>
<form id="profile-form" onSubmit={handleSave} style={leftColumn}>
<SectionCard title="Persönliche Daten" description="Grunddaten für dein sichtbares Profil.">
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
/>
</SectionCard>

<SectionCard title="Bio" description="Kurzbeschreibung über dich, deine Energie und deine Richtung.">
<TextAreaField
label="Bio"
value={form.bio}
onChange={(value) => update("bio", value)}
rows={5}
/>
</SectionCard>

<SectionCard title="Karriere & Profil" description="Diese Infos helfen Nina, dich besser einzuordnen.">
<Field
label="Zieljob / Wunschrolle"
value={form.targetJob}
onChange={(value) => update("targetJob", value)}
/>

<TextAreaField
label="Interessen"
value={form.interests}
onChange={(value) => update("interests", value)}
rows={3}
/>

<TextAreaField
label="Skills"
value={form.skills}
onChange={(value) => update("skills", value)}
rows={3}
/>
</SectionCard>

<SectionCard title="Berufserfahrung" description="Alles, was du schon gemacht hast oder gerade aufbaust.">
<TextAreaField
label="Kurz-Zusammenfassung"
value={form.experienceSummary}
onChange={(value) => update("experienceSummary", value)}
rows={4}
/>

<div style={stack}>
{experiences.map((item) => (
<div key={item.id} style={subCard}>
<div style={subCardTop}>
<div style={subCardTitle}>Experience Entry</div>
<button type="button" onClick={() => removeExperience(item.id)} style={smallRemoveButton}>
Entfernen
</button>
</div>

<div style={twoCols}>
<Field
label="Rolle"
value={item.title}
onChange={(value) => updateExperience(item.id, "title", value)}
/>
<Field
label="Firma / Bereich"
value={item.company}
onChange={(value) => updateExperience(item.id, "company", value)}
/>
</div>

<Field
label="Zeitraum"
value={item.period}
onChange={(value) => updateExperience(item.id, "period", value)}
/>

<TextAreaField
label="Beschreibung"
value={item.description}
onChange={(value) => updateExperience(item.id, "description", value)}
rows={4}
/>
</div>
))}
</div>

<button type="button" onClick={addExperience} style={addButton}>
+ Erfahrung hinzufügen
</button>
</SectionCard>

<SectionCard title="Ausbildung" description="Schule, Weiterbildung, Studium oder andere Lernwege.">
<TextAreaField
label="Kurz-Zusammenfassung"
value={form.educationSummary}
onChange={(value) => update("educationSummary", value)}
rows={3}
/>

<div style={stack}>
{education.map((item) => (
<div key={item.id} style={subCard}>
<div style={subCardTop}>
<div style={subCardTitle}>Education Entry</div>
<button type="button" onClick={() => removeEducation(item.id)} style={smallRemoveButton}>
Entfernen
</button>
</div>

<div style={twoCols}>
<Field
label="Schule / Institution"
value={item.school}
onChange={(value) => updateEducation(item.id, "school", value)}
/>
<Field
label="Abschluss / Richtung"
value={item.degree}
onChange={(value) => updateEducation(item.id, "degree", value)}
/>
</div>

<Field
label="Zeitraum"
value={item.period}
onChange={(value) => updateEducation(item.id, "period", value)}
/>
</div>
))}
</div>

<button type="button" onClick={addEducation} style={addButton}>
+ Ausbildung hinzufügen
</button>
</SectionCard>
</form>

<aside style={rightColumn}>
<SectionCard title="Nina Insights" description="Automatisch aus deinem Profil abgeleitet.">
<div style={insightHero}>
<CircleProgress value={novaInsights.profileScore} />
<div>
<div style={insightTitle}>Profilstärke</div>
<div style={insightText}>
Nina erkennt aktuell deine stärkste Richtung in Richtung{" "}
<strong>{novaInsights.direction}</strong>.
</div>
</div>
</div>

<InsightGroup title="Stärkste Signale" items={novaInsights.strongestSignals} />
<InsightGroup title="Top Skills" items={novaInsights.topSkills} />
</SectionCard>

<SectionCard title="Öffentliches Profilbild" description="So wirkt dein Profil aktuell auf einen Blick.">
<div style={miniProfileCard}>
<div style={miniProfileTop}>
{profileImage ? (
<img src={profileImage} alt="Profil" style={miniProfileAvatar} />
) : (
<div style={miniProfileAvatarFallback}>
{(form.firstName?.[0] || "N").toUpperCase()}
</div>
)}

<div>
<div style={miniProfileName}>
{form.firstName} {form.lastName}
</div>
<div style={miniProfileSub}>
{form.city || "Ort fehlt"} · {form.targetJob || "Richtung offen"}
</div>
</div>
</div>

<div style={miniProfileBio}>{form.bio}</div>
</div>
</SectionCard>

<SectionCard title="Nina Empfehlung" description="Was du als N\u00E4chstes verbessern kannst.">
<div style={recommendationBox}>
Erg\u00E4nze deine Berufserfahrung konkreter, benenne deine st\u00E4rksten Skills klarer und definiere deine Zielrolle so pr\u00E4zise wie m\u00F6glich.
</div>
</SectionCard>

<SectionCard title="Meine Dokumente" description="Deine gespeicherten Bewerbungs-Dokumente.">
  {nina.savedDocuments.length === 0 ? (
    <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.38)", lineHeight: 1.6 }}>
      Noch keine Dokumente gespeichert. Erstelle oder lade einen Lebenslauf im Application Hub hoch.
    </div>
  ) : (
    <div style={{ display: "grid", gap: "6px", maxHeight: "320px", overflowY: "auto" }}>
      {nina.savedDocuments.slice(0, 20).map((doc) => (
        <div key={doc.id} style={{
          padding: "10px 12px",
          borderRadius: "12px",
          border: "1px solid rgba(255,255,255,0.06)",
          background: "rgba(255,255,255,0.02)",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "rgba(240,245,255,0.82)" }}>{doc.type}</div>
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.30)" }}>
              {new Date(doc.createdAt).toLocaleDateString("de-DE", { day: "2-digit", month: "short" })}
            </div>
          </div>
          {doc.jobTitle && (
            <div style={{ fontSize: "11px", color: "rgba(140,170,240,0.60)", marginTop: "3px" }}>
              {doc.jobTitle}
            </div>
          )}
        </div>
      ))}
    </div>
  )}
</SectionCard>
</aside>
</div>
</main>
</div>
);
}

function Field({
label,
value,
onChange,
}: {
label: string;
value: string;
onChange: (value: string) => void;
}) {
return (
<label style={fieldWrap}>
<span style={fieldLabel}>{label}</span>
<input value={value} onChange={(e) => onChange(e.target.value)} style={input} />
</label>
);
}

function TextAreaField({
label,
value,
onChange,
rows = 4,
}: {
label: string;
value: string;
onChange: (value: string) => void;
rows?: number;
}) {
return (
<label style={fieldWrap}>
<span style={fieldLabel}>{label}</span>
<textarea
value={value}
onChange={(e) => onChange(e.target.value)}
rows={rows}
style={textarea}
/>
</label>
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

function MetaPill({ label, value }: { label: string; value: string }) {
return (
<div style={metaPill}>
<div style={metaPillLabel}>{label}</div>
<div style={metaPillValue}>{value}</div>
</div>
);
}

function InsightGroup({ title, items }: { title: string; items: string[] }) {
return (
<div style={{ marginTop: "18px" }}>
<div style={insightGroupTitle}>{title}</div>
<div style={chipGrid}>
{items.map((item) => (
<div key={item} style={chip}>
{item}
</div>
))}
</div>
</div>
);
}

function CircleProgress({ value }: { value: number }) {
const size = 116;
const stroke = 5;
const radius = (size - stroke) / 2;
const circumference = 2 * Math.PI * radius;
const progress = Math.max(0, Math.min(100, value));
const offset = circumference - (progress / 100) * circumference;

return (
<div style={circleWrap}>
<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: "block" }}>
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
stroke="rgba(255,255,255,0.95)"
strokeWidth={stroke}
strokeLinecap="round"
strokeDasharray={circumference}
strokeDashoffset={offset}
transform={`rotate(-90 ${size / 2} ${size / 2})`}
style={{ filter: "drop-shadow(0 0 5px rgba(255,255,255,0.24))" }}
/>
</svg>

<div style={circleCenter}>
<div style={circleText}>{value}%</div>
</div>
</div>
);
}

const page: React.CSSProperties = {
minHeight: "100vh",
background:
"radial-gradient(circle at 16% 18%, rgba(63,103,255,0.16), transparent 24%), radial-gradient(circle at 84% 12%, rgba(78,112,255,0.12), transparent 22%), #05070f",
color: "white",
};

const main: React.CSSProperties = {
maxWidth: "1480px",
margin: "0 auto",
padding: "24px 28px 70px",
};

const hero: React.CSSProperties = {
position: "relative",
marginBottom: "28px",
};

const heroGlowLeft: React.CSSProperties = {
position: "absolute",
left: "-120px",
top: "10px",
width: "240px",
height: "240px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(104,132,255,0.12), transparent 72%)",
filter: "blur(18px)",
pointerEvents: "none",
};

const heroGlowRight: React.CSSProperties = {
position: "absolute",
right: "-120px",
top: "30px",
width: "240px",
height: "240px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(104,132,255,0.08), transparent 72%)",
filter: "blur(18px)",
pointerEvents: "none",
};

const heroCard: React.CSSProperties = {
borderRadius: "34px",
padding: "28px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
backdropFilter: "blur(14px)",
boxShadow: "0 28px 100px rgba(0,0,0,0.32)",
};

const profileTop: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "220px 1fr",
gap: "28px",
alignItems: "center",
};

const avatarColumn: React.CSSProperties = {
display: "grid",
justifyItems: "center",
gap: "14px",
};

const avatarWrap: React.CSSProperties = {
width: "170px",
height: "170px",
borderRadius: "50%",
border: "1px solid rgba(255,255,255,0.10)",
background: "rgba(255,255,255,0.04)",
overflow: "hidden",
display: "grid",
placeItems: "center",
boxShadow: "0 0 40px rgba(104,132,255,0.14)",
};

const avatarImage: React.CSSProperties = {
width: "100%",
height: "100%",
objectFit: "cover",
};

const avatarFallback: React.CSSProperties = {
fontSize: "42px",
fontWeight: 700,
color: "white",
};

const uploadButton: React.CSSProperties = {
padding: "11px 16px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.10)",
background: "rgba(255,255,255,0.04)",
color: "white",
fontSize: "14px",
cursor: "pointer",
};

const heroInfo: React.CSSProperties = {
minWidth: 0,
};

const eyebrow: React.CSSProperties = {
fontSize: "12px",
letterSpacing: "0.08em",
color: "rgba(166,186,255,0.9)",
marginBottom: "12px",
};

const title: React.CSSProperties = {
fontSize: "58px",
lineHeight: 0.95,
letterSpacing: "-0.05em",
margin: "0 0 14px 0",
};

const subtitle: React.CSSProperties = {
color: "rgba(255,255,255,0.64)",
fontSize: "17px",
lineHeight: 1.8,
maxWidth: "820px",
margin: "0 0 18px 0",
};

const heroMeta: React.CSSProperties = {
display: "flex",
flexWrap: "wrap",
gap: "12px",
marginBottom: "18px",
};

const metaPill: React.CSSProperties = {
padding: "10px 14px",
borderRadius: "16px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
};

const metaPillLabel: React.CSSProperties = {
color: "rgba(255,255,255,0.46)",
fontSize: "11px",
marginBottom: "3px",
};

const metaPillValue: React.CSSProperties = {
color: "white",
fontSize: "14px",
fontWeight: 600,
};

const heroActions: React.CSSProperties = {
display: "flex",
gap: "12px",
flexWrap: "wrap",
};

const primaryButton: React.CSSProperties = {
border: "none",
borderRadius: "16px",
padding: "14px 18px",
background: "linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
};

const secondaryButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.10)",
borderRadius: "16px",
padding: "14px 18px",
background: "rgba(255,255,255,0.04)",
color: "white",
cursor: "pointer",
fontSize: "15px",
};

const savedText: React.CSSProperties = {
marginTop: "14px",
color: "#bdf5bd",
fontSize: "14px",
};

const contentGrid: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "minmax(0, 1fr) 420px",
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

const textarea: React.CSSProperties = {
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
padding: "15px 16px",
fontSize: "15px",
outline: "none",
resize: "vertical",
lineHeight: 1.7,
fontFamily:
'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
};

const stack: React.CSSProperties = {
display: "grid",
gap: "14px",
};

const subCard: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const subCardTop: React.CSSProperties = {
display: "flex",
justifyContent: "space-between",
alignItems: "center",
marginBottom: "12px",
};

const subCardTitle: React.CSSProperties = {
fontSize: "14px",
fontWeight: 700,
};

const smallRemoveButton: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.10)",
background: "transparent",
color: "rgba(255,255,255,0.8)",
borderRadius: "12px",
padding: "8px 10px",
cursor: "pointer",
fontSize: "12px",
};

const addButton: React.CSSProperties = {
marginTop: "14px",
border: "1px solid rgba(255,255,255,0.10)",
background: "rgba(255,255,255,0.04)",
color: "white",
borderRadius: "14px",
padding: "12px 14px",
cursor: "pointer",
fontSize: "14px",
};

const insightHero: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "116px 1fr",
gap: "16px",
alignItems: "center",
};

const insightTitle: React.CSSProperties = {
fontSize: "18px",
fontWeight: 700,
marginBottom: "6px",
};

const insightText: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "14px",
lineHeight: 1.7,
};

const insightGroupTitle: React.CSSProperties = {
fontSize: "12px",
letterSpacing: "0.08em",
color: "rgba(255,255,255,0.48)",
marginBottom: "10px",
};

const chipGrid: React.CSSProperties = {
display: "flex",
flexWrap: "wrap",
gap: "10px",
};

const chip: React.CSSProperties = {
padding: "10px 12px",
borderRadius: "999px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.04)",
fontSize: "13px",
};

const miniProfileCard: React.CSSProperties = {
borderRadius: "22px",
padding: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
};

const miniProfileTop: React.CSSProperties = {
display: "flex",
alignItems: "center",
gap: "12px",
marginBottom: "14px",
};

const miniProfileAvatar: React.CSSProperties = {
width: "58px",
height: "58px",
borderRadius: "50%",
objectFit: "cover",
};

const miniProfileAvatarFallback: React.CSSProperties = {
width: "58px",
height: "58px",
borderRadius: "50%",
display: "grid",
placeItems: "center",
background: "rgba(255,255,255,0.06)",
fontWeight: 700,
};

const miniProfileName: React.CSSProperties = {
fontSize: "18px",
fontWeight: 700,
};

const miniProfileSub: React.CSSProperties = {
fontSize: "13px",
color: "rgba(255,255,255,0.58)",
marginTop: "3px",
};

const miniProfileBio: React.CSSProperties = {
color: "rgba(255,255,255,0.72)",
fontSize: "14px",
lineHeight: 1.7,
};

const recommendationBox: React.CSSProperties = {
borderRadius: "20px",
padding: "18px",
background: "rgba(255,255,255,0.03)",
border: "1px solid rgba(255,255,255,0.08)",
color: "rgba(255,255,255,0.78)",
lineHeight: 1.8,
fontSize: "14px",
};

const circleWrap: React.CSSProperties = {
width: "116px",
height: "116px",
position: "relative",
display: "grid",
placeItems: "center",
};

const circleCenter: React.CSSProperties = {
position: "absolute",
inset: 0,
display: "grid",
placeItems: "center",
};

const circleText: React.CSSProperties = {
fontSize: "22px",
fontWeight: 500,
color: "white",
};
