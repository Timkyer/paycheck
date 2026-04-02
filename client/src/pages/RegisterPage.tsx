import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
const navigate = useNavigate();
const { register } = useAuth();

const [form, setForm] = useState({
firstName: "",
lastName: "",
city: "",
age: "",
email: "",
password: "",
});

const [error, setError] = useState("");
const [loading, setLoading] = useState(false);

function update<K extends keyof typeof form>(key: K, value: string) {
setForm((prev) => ({ ...prev, [key]: value }));
if (error) setError("");
}

async function handleSubmit(e: React.FormEvent) {
e.preventDefault();
setError("");

const cleanForm = {
firstName: form.firstName.trim(),
lastName: form.lastName.trim(),
city: form.city.trim(),
age: form.age.trim(),
email: form.email.trim().toLowerCase(),
password: form.password.trim(),
};

if (
!cleanForm.firstName ||
!cleanForm.lastName ||
!cleanForm.city ||
!cleanForm.age ||
!cleanForm.email ||
!cleanForm.password
) {
setError("Bitte fülle alle Felder aus.");
return;
}

const ageNumber = Number(cleanForm.age);

if (!Number.isFinite(ageNumber) || ageNumber <= 0) {
setError("Bitte gib ein gültiges Alter ein.");
return;
}

if (cleanForm.password.length < 6) {
setError("Dein Passwort muss mindestens 6 Zeichen lang sein.");
return;
}

try {
setLoading(true);

const result = await Promise.resolve(
register({
...cleanForm,
age: String(ageNumber),
})
);

if (result && result.ok === false) {
setError(result.error || "Registrierung fehlgeschlagen.");
return;
}

navigate("/nova");
} catch (err: any) {
console.error("Register Fehler:", err);
setError(err?.message || "Registrierung fehlgeschlagen.");
} finally {
setLoading(false);
}
}

function handleGoogleRegister() {
alert("Google Registrierung bauen wir als Nächstes richtig mit Firebase oder Supabase ein.");
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<div style={card}>
<div style={eyebrow}>NOVARA ACCESS</div>
<h1 style={title}>Erstelle dein Profil</h1>
<p style={subtitle}>
Mit diesen Daten kann Nova direkt dein erstes Karriereprofil aufbauen.
</p>

<button type="button" onClick={handleGoogleRegister} style={googleButton}>
<GoogleIcon />
<span>Mit Google registrieren</span>
</button>

<div style={divider}>
<span style={dividerLine} />
<span style={dividerText}>oder</span>
<span style={dividerLine} />
</div>

<form onSubmit={handleSubmit} style={formWrap}>
<div style={twoCols}>
<input
value={form.firstName}
onChange={(e) => update("firstName", e.target.value)}
placeholder="Vorname"
autoComplete="given-name"
style={input}
/>
<input
value={form.lastName}
onChange={(e) => update("lastName", e.target.value)}
placeholder="Nachname"
autoComplete="family-name"
style={input}
/>
</div>

<div style={twoCols}>
<input
value={form.city}
onChange={(e) => update("city", e.target.value)}
placeholder="Wohnort"
autoComplete="address-level2"
style={input}
/>
<input
value={form.age}
onChange={(e) => update("age", e.target.value)}
placeholder="Alter"
inputMode="numeric"
style={input}
/>
</div>

<input
value={form.email}
onChange={(e) => update("email", e.target.value)}
placeholder="E-Mail"
type="email"
autoComplete="email"
style={input}
/>

<input
value={form.password}
onChange={(e) => update("password", e.target.value)}
placeholder="Passwort"
type="password"
autoComplete="new-password"
style={input}
/>

{error ? <div style={errorText}>{error}</div> : null}

<button type="submit" style={primaryButton} disabled={loading}>
{loading ? "Wird erstellt..." : "Registrieren"}
</button>
</form>

<div style={footerText}>
Schon ein Konto?{" "}
<Link to="/login" style={link}>
Einloggen
</Link>
</div>
</div>
</main>
</div>
);
}

function GoogleIcon() {
return (
<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
<path
fill="#FFC107"
d="M43.611 20.083H42V20H24v8h11.303C33.654 32.657 29.215 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.27 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
/>
<path
fill="#FF3D00"
d="M6.306 14.691l6.571 4.819C14.655 16.108 18.961 13 24 13c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.27 4 24 4c-7.682 0-14.318 4.337-17.694 10.691z"
/>
<path
fill="#4CAF50"
d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.145 35.091 26.715 36 24 36c-5.194 0-9.624-3.332-11.283-7.946l-6.522 5.025C9.53 39.556 16.227 44 24 44z"
/>
<path
fill="#1976D2"
d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.084 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
/>
</svg>
);
}

const page: React.CSSProperties = {
minHeight: "100vh",
background:
"radial-gradient(circle at 18% 20%, rgba(63,103,255,0.18), transparent 24%), radial-gradient(circle at 82% 18%, rgba(76,115,255,0.10), transparent 22%), #05070f",
color: "white",
};

const main: React.CSSProperties = {
padding: "36px 24px 60px",
display: "grid",
placeItems: "center",
};

const card: React.CSSProperties = {
width: "100%",
maxWidth: "720px",
padding: "34px",
borderRadius: "30px",
border: "1px solid rgba(255,255,255,0.08)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))",
boxShadow: "0 24px 100px rgba(0,0,0,0.34)",
backdropFilter: "blur(14px)",
};

const eyebrow: React.CSSProperties = {
color: "rgba(166,186,255,0.9)",
fontSize: "12px",
letterSpacing: "0.08em",
marginBottom: "14px",
};

const title: React.CSSProperties = {
fontSize: "46px",
lineHeight: 1,
letterSpacing: "-0.04em",
margin: "0 0 12px 0",
};

const subtitle: React.CSSProperties = {
color: "rgba(255,255,255,0.62)",
fontSize: "16px",
lineHeight: 1.8,
margin: "0 0 22px 0",
};

const googleButton: React.CSSProperties = {
width: "100%",
display: "flex",
alignItems: "center",
justifyContent: "center",
gap: "12px",
padding: "15px 18px",
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.10)",
background: "rgba(255,255,255,0.05)",
color: "white",
cursor: "pointer",
fontSize: "15px",
marginBottom: "18px",
};

const divider: React.CSSProperties = {
display: "flex",
alignItems: "center",
gap: "10px",
marginBottom: "18px",
};

const dividerLine: React.CSSProperties = {
flex: 1,
height: "1px",
background: "rgba(255,255,255,0.10)",
};

const dividerText: React.CSSProperties = {
color: "rgba(255,255,255,0.45)",
fontSize: "13px",
};

const formWrap: React.CSSProperties = {
display: "grid",
gap: "14px",
};

const twoCols: React.CSSProperties = {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: "14px",
};

const input: React.CSSProperties = {
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.08)",
background: "rgba(255,255,255,0.03)",
color: "white",
padding: "16px",
fontSize: "15px",
outline: "none",
};

const primaryButton: React.CSSProperties = {
border: "none",
borderRadius: "18px",
padding: "15px 18px",
background:
"linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))",
color: "white",
cursor: "pointer",
fontSize: "15px",
opacity: 1,
};

const errorText: React.CSSProperties = {
color: "#ff8b8b",
fontSize: "14px",
};

const footerText: React.CSSProperties = {
marginTop: "18px",
color: "rgba(255,255,255,0.62)",
};

const link: React.CSSProperties = {
color: "white",
};
