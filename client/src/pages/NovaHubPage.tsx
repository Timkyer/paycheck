import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";
import { speak, stopSpeaking, isOnboardingCompleted, setOnboardingCompleted } from "../services/voice";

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
const [searchParams, setSearchParams] = useSearchParams();
const { user } = useAuth();
const isPremium = !!user?.isPremium;

const [query, setQuery] = useState("");
const [hasSearched, setHasSearched] = useState(false);
const [convExpanded, setConvExpanded] = useState(false);
const [appHubExpanded, setAppHubExpanded] = useState(false);
const [focusMode, setFocusMode] = useState(false);

const [liveStage, setLiveStage] = useState<LiveStage>("listening");
const [livePulse, setLivePulse] = useState(0);

// ── Cinematic intro system (first-time + welcome-back) ──
// introStage: 0=core only, 1=left, 2=right, 3=buttons, 4=done
const introModeRef = useRef<"first_time" | "welcome_back">(!isOnboardingCompleted() ? "first_time" : "welcome_back");
// introStage: 0=core, 1=text, 2=right1, 3=right2, 4=right3, 5=left, 6=buttons, 7=done
const initialVoiceEntry = useRef(searchParams.get("voice") === "1");
const [introStage, setIntroStage] = useState(initialVoiceEntry.current ? 7 : 0);
const introStarted = useRef(initialVoiceEntry.current);
const isIntroActive = introStage < 7 && !focusMode;

// Helper: speak with console logging for debugging
async function introSpeak(text: string, fallbackMs: number) {
  console.log("[intro] TTS request:", text.slice(0, 40) + "...");
  try {
    await speak(text);
    console.log("[intro] TTS playback completed");
  } catch (err) {
    console.warn("[intro] TTS failed, using fallback delay:", err);
    await new Promise((r) => setTimeout(r, fallbackMs));
  }
}

useEffect(() => {
  if (introStarted.current || focusMode) return;
  introStarted.current = true;
  const name = user?.firstName || "";
  const mode = introModeRef.current;
  console.log("[intro] Starting mode:", mode, "| user:", name || "(no name)");

  // 0.75s boot, then ~2s smooth cascade
  const b = 750;
  if (mode === "first_time") {
    setTimeout(() => introSpeak(`Hallo${name ? ` ${name}` : ""}, schön dass wir uns endlich kennenlernen.`, 1800), b);
    setTimeout(() => setIntroStage(1), b + 0);          // welcome text
    setTimeout(() => setIntroStage(2), b + 600);         // right panel 1
    setTimeout(() => setIntroStage(3), b + 850);         // right panel 2
    setTimeout(() => setIntroStage(4), b + 1100);        // right panel 3
    setTimeout(() => setIntroStage(5), b + 1400);        // left sidebar
    setTimeout(() => setIntroStage(6), b + 1900);        // buttons (longer delay than welcome-back)
    setTimeout(() => { setOnboardingCompleted(); setIntroStage(7); }, b + 2800);
  } else {
    setTimeout(() => introSpeak(name ? `Willkommen zurück, ${name}.` : `Willkommen zurück.`, 1000), b);
    setTimeout(() => setIntroStage(1), b + 0);           // welcome text
    setTimeout(() => setIntroStage(2), b + 300);         // right panel 1
    setTimeout(() => setIntroStage(3), b + 430);         // right panel 2
    setTimeout(() => setIntroStage(4), b + 560);         // right panel 3
    setTimeout(() => setIntroStage(5), b + 750);         // left sidebar
    setTimeout(() => setIntroStage(6), b + 1100);        // buttons
    setTimeout(() => setIntroStage(7), b + 1700);        // done
  }

  return () => { stopSpeaking(); };
}, []); // eslint-disable-line react-hooks/exhaustive-deps

// Panel/element visibility — fade only, no vertical movement
const introVis = (minStage: number, withSlide = false): React.CSSProperties =>
  introStage >= minStage
    ? { opacity: 1, transform: "translateY(0)", transition: "opacity 0.6s ease-out, transform 0.5s ease-out" }
    : { opacity: 0, pointerEvents: "none" as const, ...(withSlide ? { transform: "translateY(6px)" } : {}), transition: "opacity 0.6s ease-out, transform 0.5s ease-out" };

// ── Real data from localStorage ──
const storedProfile = useMemo(() => {
  try { const r = localStorage.getItem("nina_user_profile"); return r ? JSON.parse(r) : {}; }
  catch { return {}; }
}, [focusMode]);

const realConversations = useMemo(() => {
  try {
    const r = localStorage.getItem("nina_conversations");
    if (!r) return [];
    return JSON.parse(r)
      .sort((a: any, b: any) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
      .slice(0, 4)
      .map((c: any) => ({ id: c.id, title: c.title || "Gespräch", subtitle: `${c.messages?.length || 0} Nachrichten` }));
  } catch { return []; }
}, [focusMode]);

const profileFields = ["background", "likes", "dislikes", "workStyle", "constraints", "goal"];
const filledFields = profileFields.filter((f) => {
  const v = storedProfile[f];
  return v !== null && v !== undefined && (!Array.isArray(v) || v.length > 0);
});
const profileProgress = Math.min(100, Math.round((filledFields.length / profileFields.length) * 100));
const hasEnoughForJobs = filledFields.length >= 3;

const realDirections = (storedProfile.goal || []) as string[];
const realStrengths = (storedProfile.likes || []) as string[];

const liveSignals: LiveSignal[] = [
  { id: "s1", label: "Profil", value: `${filledFields.length}/6 Felder` },
  { id: "s2", label: "Richtung", value: realDirections.length > 0 ? realDirections[0] : "offen" },
  { id: "s3", label: "Stärken", value: realStrengths.length > 0 ? `${realStrengths.length} erkannt` : "offen" },
  { id: "s4", label: "Status", value: hasEnoughForJobs ? "bereit" : "sammelt" },
];

const liveProfilePoints: LiveProfilePoint[] = [
  ...realStrengths.slice(0, 2).map((s, i) => ({ id: `ps${i}`, label: s })),
  ...realDirections.slice(0, 2).map((d, i) => ({ id: `pd${i}`, label: d })),
].slice(0, 4);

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

const location = useLocation();

// Reset to default view on every navigation to this page (unless ?voice=1)
useEffect(() => {
  window.scrollTo(0, 0);
  const hasVoiceParam = searchParams.get("voice") === "1";
  if (hasVoiceParam) {
    // Skip intro, auto-trigger voice mode
    setIntroStage(7);
    introStarted.current = true;
    setSearchParams({}, { replace: true });
    setTimeout(() => handleStartVoice(), 150);
  } else {
    setVoiceMode(false);
    setFocusMode(false);
  }
}, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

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

const recentConversations: ConversationItem[] = realConversations;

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

// ── Voice mode state ──
const [voiceMode, setVoiceMode] = useState(false);
// btnT: 0=idle, 1=shift+fade-secondary, 2=collapse-secondary(centers primary), 3=scale+fade-primary
const [btnT, setBtnT] = useState(0);
// panelFade: 1=visible, 0=faded out
const [panelFade, setPanelFade] = useState(1);
const [voiceAppExpanded, setVoiceAppExpanded] = useState(false);
const [nhAppExpanded, setNhAppExpanded] = useState(false);

function handleStartVoice() {
  window.scrollTo({ top: 0, behavior: "smooth" });
  // Button animation
  setBtnT(1);
  setTimeout(() => setBtnT(2), 450);
  setTimeout(() => setBtnT(3), 950);
  // Right panel fade-out (left stays, Application Hub expands)
  setTimeout(() => setPanelFade(0), 800);
  // After right faded: swap right content + activate voice mode (triggers left App Hub expansion)
  setTimeout(() => {
    setBtnT(0);
    setVoiceMode(true);
  }, 1300);
  // Right panel fade back in with new content
  setTimeout(() => setPanelFade(1), 1450);
}

// Auto-trigger voice mode when arriving from Chat Page
useEffect(() => {
  if (initialVoiceEntry.current) {
    initialVoiceEntry.current = false;
    // Small delay so the hub renders first, then the button animation plays
    const t = setTimeout(() => handleStartVoice(), 150);
    return () => clearTimeout(t);
  }
}, []); // eslint-disable-line react-hooks/exhaustive-deps

function handleStartChat() {
  navigate("/chat");
}

function handleOpenVoiceCall() {
  setVoiceMode(true);
}

function handleExitVoice() {
  setVoiceMode(false);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleResetFocus() {
setFocusMode(false);
window.scrollTo({ top: 0, behavior: "smooth" });
}

return (
<div style={page}>
<Navbar />

<main style={main}>
<div style={layout(false)}>
{!focusMode ? (
<aside style={leftSidebar(false)}>

{/* Letzte Gespräche — staggered intro, always visible */}
<div style={{ ...sidebarCard, ...introVis(5), transitionDelay: introStage >= 5 ? "0ms" : "0ms" }}>
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
    <div><div style={sidebarEyebrow}>RECENT</div><div style={sidebarTitle}>Letzte Gespräche</div></div>
    <button type="button" onClick={() => navigate("/chat")} style={{ background: "rgba(74,124,255,0.12)", border: "1px solid rgba(74,124,255,0.2)", borderRadius: "10px", padding: "6px 12px", color: "rgba(255,255,255,0.8)", cursor: "pointer", fontSize: "12px", fontWeight: 500 }}>+ Neu</button>
  </div>
  <div style={conversationList}>
    {recentConversations.length === 0 ? (
      <div style={{ color: "rgba(255,255,255,0.3)", fontSize: "13px", padding: "8px 0" }}>Noch keine Gespräche</div>
    ) : recentConversations.map((item) => (
      <button key={item.id} type="button" onClick={() => navigate("/chat")} style={conversationItem}>
        <div style={conversationTitle}>{item.title}</div>
        <div style={conversationSubtitle}>{item.subtitle}</div>
      </button>
    ))}
  </div>
</div>

{/* Application Hub — slides in when voiceMode activates */}
<div style={{
  borderRadius: "30px",
  border: voiceMode ? "1px solid rgba(255,255,255,0.08)" : "1px solid transparent",
  background: voiceMode ? "linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))" : "transparent",
  maxHeight: voiceMode ? "600px" : "0px",
  padding: voiceMode ? "28px" : "0px 28px",
  opacity: voiceMode ? 1 : 0,
  overflow: "hidden",
  transition: "max-height 0.65s cubic-bezier(0.33, 1, 0.68, 1), opacity 0.5s ease-out 0.1s, padding 0.65s cubic-bezier(0.33, 1, 0.68, 1), border-color 0.4s ease, background 0.4s ease",
}}>
  <div style={sidebarEyebrow}>APPLICATION HUB</div>
  <div style={sidebarTitle}>Bewerbung & nächste Schritte</div>
  <div style={sidebarText}>Hier unterstützt dich Nina bei Bewerbungen, Unterlagen und nächsten Schritten.</div>
  {nhAppExpanded && (
    <div style={{ display: "grid", gap: "6px", marginTop: "12px", marginBottom: "14px" }}>
      {[
        { num: "01", label: "LEBENSLAUF", title: "Optimierter CV" },
        { num: "02", label: "ANSCHREIBEN", title: "Bewerbungsanschreiben" },
        { num: "03", label: "PROFIL", title: "Profilzusammenfassung" },
        { num: "04", label: "INTERVIEW", title: "Interview Vorbereitung" },
      ].map((m) => (
        <button key={m.num} type="button" onClick={() => navigate("/application-hub")} style={{ textAlign: "left", padding: "13px 14px", borderRadius: "14px", border: "1px solid rgba(255,255,255,0.07)", background: "linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.02))", color: "white", cursor: "pointer" }}>
          <div style={{ color: "rgba(160,188,255,0.8)", fontSize: "11px", letterSpacing: "0.08em", marginBottom: "5px" }}>{m.num} · {m.label}</div>
          <div style={{ fontSize: "15px", fontWeight: 700 }}>{m.title}</div>
        </button>
      ))}
    </div>
  )}
  <button type="button" onClick={() => setNhAppExpanded((p) => !p)} style={{ width: "100%", border: "none", borderRadius: "14px", padding: "13px 16px", background: "linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))", color: "white", cursor: "pointer", fontSize: "13px", fontWeight: 700 }}>
    {nhAppExpanded ? "Einklappen" : "Erstelle mir etwas"}
  </button>
</div>

{/* Account — staggered intro (150ms after conversations), always visible, shifts down naturally */}
<div style={{ ...sidebarCard, opacity: introStage >= 5 ? 1 : 0, transition: "opacity 0.6s ease-out 0.15s" }}>
  <div style={sidebarEyebrow}>ACCOUNT</div>
  <div style={sidebarTitle}>Dein Zugriff</div>
  <div style={statusRow}><span style={statusLabel}>Plan</span><span style={statusValue}>{isPremium ? "Premium" : "Free"}</span></div>
  <div style={statusRow}><span style={statusLabel}>Profil</span><span style={statusValue}>{user?.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "Nutzer"}</span></div>
  <div style={statusRow}><span style={statusLabel}>Ort</span><span style={statusValue}>{user?.city || "Nicht gesetzt"}</span></div>
  {!isPremium ? (
    <button type="button" onClick={handlePremiumClick} style={sidebarButton}>Premium freischalten</button>
  ) : (
    <button type="button" onClick={() => navigate("/profile")} style={sidebarButtonAlt}>Profil öffnen</button>
  )}
</div>
</aside>
) : null}

<div style={centerColumn}>
<section style={{
  ...heroCard(focusMode),
  ...(!focusMode ? { minHeight: "740px", display: "flex", flexDirection: "column" as const, alignItems: "center", justifyContent: "flex-start", paddingTop: "80px" } : {}),
  // Voice mode: fade out card background
  ...(voiceMode && !focusMode ? {
    background: "transparent",
    border: "1px solid transparent",
    boxShadow: "none",
    transition: "background 0.5s ease-in-out, border-color 0.5s ease-in-out, box-shadow 0.5s ease-in-out",
  } : !focusMode ? {
    transition: "background 0.5s ease-in-out, border-color 0.5s ease-in-out, box-shadow 0.5s ease-in-out",
  } : {}),
}}>
{!focusMode ? (
<div style={{
  ...heroTopBadge,
  transform: voiceMode ? "translateY(-12px)" : "translateY(0)",
  transition: "transform 0.5s ease-in-out",
}}>
<span style={heroDot} />
NINA CORE
</div>
) : null}

{!focusMode ? (
<>
<div style={{
  ...coreWrap(false),
  transform: voiceMode ? "scale(1.15)" : "scale(1)",
  transition: "transform 0.5s ease-in-out",
}}>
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

{voiceMode ? (
  <>
    <p style={{ ...heroText, marginTop: "24px", transform: "translateY(56px)", transition: "transform 0.5s ease-in-out" }}>Nina hört zu</p>
    <button type="button" onClick={() => navigate("/chat")} style={{ marginTop: "16px", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "16px", padding: "12px 24px", background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.55)", cursor: "pointer", fontSize: "14px", fontWeight: 600, transform: "translateY(18px)", transition: "transform 0.5s ease-in-out" }}>
      Lieber schreiben
    </button>

    {/* Job results overlay — appears when Nina has matches */}
    {hasEnoughForJobs && realDirections.length > 0 ? (
      <div style={jobOverlay}>
        <div style={jobOverlayHeader}>
          <div style={jobOverlayTitle}>Passende Chancen erkannt</div>
          <div style={jobOverlaySubline}>Nina hat relevante Rollen für dich isoliert.</div>
        </div>
        <div style={jobOverlayStack}>
          {realDirections.slice(0, 3).map((dir, i) => (
            <div key={i} style={{ ...jobOverlayCard, animationDelay: `${i * 0.1}s` }} className="job-overlay-card">
              <div style={jobOverlayCardTop}>
                <div>
                  <div style={jobOverlayCardTitle}>{dir}</div>
                  <div style={jobOverlayCardCompany}>Basierend auf deinem Profil</div>
                </div>
                <div style={jobOverlayCardFit}>Passend</div>
              </div>
              <div style={jobOverlayCardWhy}>Passt zu deiner Richtung und erkannten Stärken.</div>
              <div style={jobOverlayCardActions}>
                <button type="button" onClick={() => navigate("/chat")} style={jobOverlayBtn}>Details</button>
                <button type="button" onClick={() => navigate("/application-hub")} style={jobOverlayBtnPrimary}>Bewerben</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : voiceMode && !hasEnoughForJobs ? (
      <div style={{ ...heroText, marginTop: "32px", transform: "translateY(40px)", color: "rgba(255,255,255,0.35)", fontSize: "13px" }}>
        Nina analysiert passende Chancen...
      </div>
    ) : null}
  </>
) : (
  <>
    {introModeRef.current === "first_time" && (
      <div style={{ ...introVis(1), marginTop: "40px" }}>
        <h1 style={heroTitle}>Finde deinen nächsten Job mit Nina</h1>
        <p style={heroText}>Beschreibe kurz, was du suchst, und Nina aktiviert direkt den nächsten Schritt für dich.</p>
      </div>
    )}
    {introModeRef.current === "welcome_back" && (
      <div style={{ ...introVis(1), marginTop: "40px" }}>
        <p style={heroText}>Willkommen zurück{user?.firstName ? `, ${user.firstName}` : ""}.</p>
      </div>
    )}
    <div style={{
      ...heroActionRow,
      marginTop: "24px",
      ...introVis(6, true),
      transform: btnT >= 1 ? "translateX(-12px)" : (introStage >= 6 ? "translateY(0)" : "translateY(6px)"),
      transition: "transform 0.45s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.6s ease-out",
      pointerEvents: btnT > 0 ? "none" as const : "auto",
    }}>
      <button type="button" onClick={handleStartVoice} style={{
        ...primaryVoiceButton,
        transition: "opacity 0.35s ease-in-out, transform 0.4s cubic-bezier(0.33, 1, 0.68, 1)",
        ...(btnT >= 3 ? { opacity: 0, transform: "translateX(12px) scale(1.07)" } : btnT >= 2 ? { transform: "translateX(12px)" } : {}),
      }}>
        <span style={waveWrap}>
          <span style={{ ...waveBar, height: "10px", animationDelay: "0s" }} />
          <span style={{ ...waveBar, height: "18px", animationDelay: "0.12s" }} />
          <span style={{ ...waveBar, height: "24px", animationDelay: "0.24s" }} />
          <span style={{ ...waveBar, height: "15px", animationDelay: "0.36s" }} />
        </span>
        Mit Nina sprechen
      </button>
      <button type="button" onClick={handleStartChat} style={{
        ...secondaryCta,
        transition: btnT >= 2
          ? "opacity 0.25s ease-in-out, max-width 0.45s cubic-bezier(0.33, 1, 0.68, 1), padding 0.45s cubic-bezier(0.33, 1, 0.68, 1)"
          : "opacity 0.25s ease-in-out",
        ...(btnT >= 1 ? { opacity: 0 } : {}),
        ...(btnT >= 2 ? { maxWidth: "0px", padding: "0", overflow: "hidden" as const, margin: 0 } : { maxWidth: "300px" }),
      }}>
        Lieber mit Nina schreiben
      </button>
    </div>
  </>
)}
</>
) : (
<div style={focusShell}>
{/* ── LEFT: Memory + Intelligence ── */}
<div style={fpSideCol}>

{/* Letzte Gespräche — collapsible */}
<div style={fpCard}>
  <button type="button" onClick={() => setConvExpanded(!convExpanded)} style={fpCardHeader}>
    <div>
      <div style={fpEyebrow}>SESSION MEMORY</div>
      <div style={fpTitle}>Letzte Gespräche</div>
    </div>
    <span style={fpToggle}>{convExpanded ? "−" : "+"}</span>
  </button>
  <div style={{ overflow: "hidden", maxHeight: convExpanded ? "300px" : "0", transition: "max-height 0.4s ease", opacity: convExpanded ? 1 : 0 }}>
    <div style={fpConvList}>
      {recentConversations.length > 0 ? recentConversations.map((item) => (
        <button key={item.id} type="button" onClick={() => navigate("/chat")} style={fpConvItem}>
          <div style={fpConvTitle}>{item.title}</div>
          <div style={fpConvSub}>{item.subtitle}</div>
        </button>
      )) : (
        <div style={fpEmptyState}>Noch keine Gespräche. Starte dein erstes Gespräch mit Nina.</div>
      )}
    </div>
  </div>
</div>

{/* Profil Analyse — intelligence panel */}
<div style={fpCard}>
  <div style={fpEyebrow}>COGNITIVE PROFILE</div>
  <div style={fpTitle}>Profil Analyse</div>

  <div style={fpMeterWrap}>
    <div style={fpMeterTrack}><div style={{ ...fpMeterFill, width: `${profileProgress}%` }} /></div>
    <div style={fpMeterLabel}>{profileProgress}% aufgebaut</div>
  </div>

  {realDirections.length > 0 && (
    <div style={fpSection}>
      <div style={fpSectionLabel}>RICHTUNG</div>
      <div style={fpChipRow}>
        {realDirections.slice(0, 3).map((d, i) => <span key={i} style={fpChip}>{d}</span>)}
      </div>
    </div>
  )}

  {realStrengths.length > 0 && (
    <div style={fpSection}>
      <div style={fpSectionLabel}>STÄRKEN</div>
      <div style={fpChipRow}>
        {realStrengths.slice(0, 4).map((s, i) => <span key={i} style={fpChip}>{s}</span>)}
      </div>
    </div>
  )}

  <div style={fpSection}>
    <div style={fpSectionLabel}>STATUS</div>
    {liveSignals.map((s) => (
      <div key={s.id} style={fpSignalRow}>
        <span style={fpSignalLabel}>{s.label}</span>
        <span style={fpSignalValue}>{s.value}</span>
      </div>
    ))}
  </div>

  {(() => {
    const gapMap: Record<string, string> = { background: "Erfahrung", likes: "Stärken", dislikes: "No-Gos", workStyle: "Arbeitsstil", constraints: "Rahmenbedingungen", goal: "Zielrichtung" };
    const gaps = profileFields.filter((f) => !filledFields.includes(f)).map((f) => gapMap[f] || f);
    return gaps.length > 0 ? (
      <div style={fpSection}>
        <div style={fpSectionLabel}>OFFENE LÜCKEN</div>
        <div style={fpChipRow}>
          {gaps.slice(0, 3).map((g, i) => <span key={i} style={fpChipMuted}>{g}</span>)}
        </div>
      </div>
    ) : null;
  })()}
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

<button
type="button"
onClick={handleStartChat}
style={focusWriteButton}
>
Lieber schreiben
</button>
</div>

{/* ── RIGHT: Opportunities + Execution ── */}
<div style={fpSideCol}>

{/* Jobs — data-driven with empty states */}
<div style={fpCard}>
  <div style={fpEyebrow}>JOB INTELLIGENCE</div>
  <div style={fpTitle}>Job Matching</div>

  {!hasEnoughForJobs ? (
    <div style={fpEmptyState}>
      {profileProgress === 0
        ? "Nina wartet auf deinen ersten Input."
        : profileProgress < 30
        ? "Analyse läuft — Nina braucht noch mehr Signale."
        : "Fast bereit — noch wenige Felder offen."}
    </div>
  ) : (
    <>
      {realDirections.length > 0 && (
        <div style={fpJobHero}>
          <div style={fpJobHeroMatch}>Richtung</div>
          <div style={fpJobHeroTitle}>{realDirections[0]}</div>
          <div style={fpJobHeroCompany}>
            {realDirections.length > 1 ? `+ ${realDirections.slice(1).join(", ")}` : "Primäre Zielrichtung"}
          </div>
        </div>
      )}
      <div style={fpSection}>
        <div style={fpSectionLabel}>MATCHING STATUS</div>
        <div style={fpSignalRow}>
          <span style={fpSignalLabel}>Profil</span>
          <span style={fpSignalValue}>{profileProgress}%</span>
        </div>
        <div style={fpSignalRow}>
          <span style={fpSignalLabel}>Richtung</span>
          <span style={fpSignalValue}>{realDirections.length > 0 ? "erkannt" : "offen"}</span>
        </div>
        <div style={fpSignalRow}>
          <span style={fpSignalLabel}>Bereitschaft</span>
          <span style={fpSignalValue}>{profileProgress >= 70 ? "hoch" : profileProgress >= 40 ? "mittel" : "niedrig"}</span>
        </div>
      </div>
      <button type="button" onClick={() => navigate("/chat")} style={fpActionBtn}>
        Jobs suchen lassen
      </button>
    </>
  )}
</div>

{/* Application Hub — collapsible command center */}
<div style={fpCard}>
  <button type="button" onClick={() => setAppHubExpanded(!appHubExpanded)} style={fpCardHeader}>
    <div>
      <div style={fpEyebrow}>EXECUTION CENTER</div>
      <div style={fpTitle}>Application Hub</div>
    </div>
    <span style={fpToggle}>{appHubExpanded ? "−" : "+"}</span>
  </button>
  <div style={{ overflow: "hidden", maxHeight: appHubExpanded ? "400px" : "0", transition: "max-height 0.4s ease", opacity: appHubExpanded ? 1 : 0 }}>
    <div style={fpAppGrid}>
      {[
        { label: "LEBENSLAUF", desc: "Optimierter CV", minFields: 3 },
        { label: "ANSCHREIBEN", desc: "Bewerbungsbrief", minFields: 3 },
        { label: "INTERVIEW", desc: "Vorbereitung", minFields: 2 },
        { label: "STRATEGIE", desc: "Nächste Schritte", minFields: 4 },
      ].map((mod) => {
        const ready = filledFields.length >= mod.minFields;
        return (
          <div key={mod.label} style={fpAppItem}>
            <div>
              <div style={fpAppLabel}>{mod.label}</div>
              <div style={fpAppDesc}>{mod.desc}</div>
            </div>
            <div style={ready ? fpAppReady : fpAppWaiting}>{ready ? "Bereit" : "Warte"}</div>
          </div>
        );
      })}
    </div>
    <button type="button" onClick={() => navigate("/application-hub")} style={fpActionBtn}>
      Erstelle mir etwas
    </button>
  </div>
  {!appHubExpanded && (
    <div style={fpAppCollapsedHint}>
      {filledFields.length >= 3 ? "Module bereit — aufklappen zum Starten" : "Nina bereitet Bewerbungsmodule vor"}
    </div>
  )}
</div>
</div>
</div>
)}
</section>

{/* Job matching section removed — jobs are shown in side panels and chat */}
</div>

{!focusMode ? (
<aside style={{ ...rightColumn, opacity: panelFade, transition: "opacity 0.45s ease-in-out" }}>
  {voiceMode ? (
    /* Voice mode: Live Analyse panel */
    <div style={vaShell}>
      <div style={vaGlow} />
      <div style={vaTopBar}><div style={vaEyebrow}>LIVE ANALYSE</div><div style={vaLivePill}><span style={vaLiveDot} />Echtzeit</div></div>
      {(user?.firstName || user?.city || user?.age) && (
        <div style={vaSteckbrief}>
          <div style={vaSteckbriefTitle}>STECKBRIEF</div>
          {user?.firstName && <div style={vaSteckbriefRow}><span style={vaSteckbriefLabel}>Name</span><span style={vaSteckbriefValue}>{`${user.firstName} ${user.lastName || ""}`.trim()}</span></div>}
          {user?.city && <div style={vaSteckbriefRow}><span style={vaSteckbriefLabel}>Standort</span><span style={vaSteckbriefValue}>{user.city}</span></div>}
          {user?.age && <div style={vaSteckbriefRow}><span style={vaSteckbriefLabel}>Alter</span><span style={vaSteckbriefValue}>{user.age}</span></div>}
        </div>
      )}
      <div style={vaSection}>
        <div style={vaSectionLabel}>PROFIL AUFBAU</div>
        <div style={{ height: "7px", borderRadius: "999px", background: "rgba(255,255,255,0.07)", overflow: "hidden", marginBottom: "6px" }}><div style={{ height: "100%", borderRadius: "999px", background: "linear-gradient(90deg, #6e93ff, #a8c1ff)", width: `${profileProgress}%`, transition: "width 0.6s ease-out" }} /></div>
        <div style={{ color: "rgba(255,255,255,0.42)", fontSize: "12px" }}>{profileProgress}% aufgebaut</div>
      </div>
      {realDirections.length > 0 && (<div style={vaSection}><div style={vaSectionLabel}>RICHTUNG</div><div style={vaChipRow}>{realDirections.slice(0, 4).map((d, i) => <span key={i} style={vaChip}>{d}</span>)}</div></div>)}
      {realStrengths.length > 0 && (<div style={vaSection}><div style={vaSectionLabel}>STÄRKEN</div><div style={vaChipRow}>{realStrengths.slice(0, 4).map((s, i) => <span key={i} style={vaChip}>{s}</span>)}</div></div>)}
      <div style={vaSection}><div style={vaSectionLabel}>STATUS</div>{liveSignals.map((s) => (<div key={s.id} style={vaSignalRow}><span style={vaSignalLabel}>{s.label}</span><span style={vaSignalValue}>{s.value}</span></div>))}</div>
      {(() => { const gapMap: Record<string, string> = { background: "Erfahrung", likes: "Stärken", dislikes: "No-Gos", workStyle: "Arbeitsstil", constraints: "Rahmen", goal: "Zielrichtung" }; const gaps = profileFields.filter((f) => !filledFields.includes(f)).map((f) => gapMap[f] || f); return gaps.length > 0 ? (<div style={vaSection}><div style={vaSectionLabel}>OFFENE LÜCKEN</div><div style={vaChipRow}>{gaps.map((g, i) => <span key={i} style={vaChipMuted}>{g}</span>)}</div></div>) : null; })()}
    </div>
  ) : (
    /* Hub mode: News / Updates intelligence layer */
    <>
      {/* Block 1 — Arbeitsmarkt: Was gerade passiert */}
      <div style={{ ...introVis(2), ...hubCard }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
          <div style={hubNewBadge}>NEW</div>
          <div style={hubCardEyebrow}>ARBEITSMARKT</div>
        </div>
        <div style={hubCardTitle}>Was gerade passiert</div>
        <div style={hubNewsBody}>
          Der Arbeitsmarkt verschiebt sich: Unternehmen setzen zunehmend auf hybride Rollen, die strategisches Denken mit operativer Umsetzung verbinden. Gleichzeitig steigt die Nachfrage nach Profilen mit KI-Kompetenz — besonders in Marketing, Produktentwicklung und Operations.
        </div>
      </div>

      {/* Block 2 — Markt Insights: Was wichtig ist */}
      <div style={{ ...introVis(3), ...hubCard }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
          <div style={hubNewBadge}>NEW</div>
          <div style={hubCardEyebrow}>MARKT INSIGHTS</div>
        </div>
        <div style={hubCardTitle}>Was wichtig ist</div>
        <div style={hubNewsBody}>
          Performance Marketing und datengetriebene Ansätze dominieren die Stellenanforderungen. Gleichzeitig werden Soft Skills wie Eigenverantwortung und Kommunikationsstärke häufiger explizit gefordert. Wer beides verbinden kann, hat aktuell einen klaren Vorteil.
        </div>
      </div>

      {/* Block 3 — Unsere nächsten Schritte */}
      <div style={{ ...introVis(4), ...hubCard }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
          <div style={hubNewBadge}>NEW</div>
          <div style={hubCardEyebrow}>ROADMAP</div>
        </div>
        <div style={hubCardTitle}>Was wir bauen</div>
        <div style={{ display: "grid", gap: "6px", marginTop: "8px" }}>
          {[
            "Netzwerk aufbauen",
            "Unternehmen direkt integrieren",
            "Freelancer-Angebote sichtbar machen",
            "Nina als KI-Lösung für Unternehmen öffnen",
          ].map((item, i) => (
            <div key={i} style={hubStepEntry}>
              <div style={hubStepIcon}>{"\u2192"}</div>
              <div style={hubJobText}>{item}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  )}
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

@keyframes jobOverlayIn {
0% { opacity: 0; transform: translateY(42px); }
100% { opacity: 1; transform: translateY(30px); }
}

@keyframes jobCardIn {
0% { opacity: 0; transform: translateY(6px); }
100% { opacity: 1; transform: translateY(0); }
}

.job-overlay-card {
  animation-fill-mode: both;
}

@keyframes statusFade {
0% { opacity: 0; }
100% { opacity: 1; }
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
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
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

function SystemPanel({ eyebrow, title, statuses, lines }: {
  eyebrow: string;
  title: string;
  statuses: string[];
  lines: string[];
}) {
  const [statusIdx, setStatusIdx] = useState(0);
  const [feed, setFeed] = useState<string[]>(() => [lines[0]]);
  const feedRef = useRef<HTMLDivElement>(null);
  const lineIdx = useRef(1);

  // Cycle status text every 2.5s
  useEffect(() => {
    const iv = setInterval(() => setStatusIdx((i) => (i + 1) % statuses.length), 2500);
    return () => clearInterval(iv);
  }, [statuses.length]);

  // Add new feed line every 350ms (~5x faster)
  useEffect(() => {
    const iv = setInterval(() => {
      setFeed((prev) => {
        const next = [...prev, lines[lineIdx.current % lines.length]];
        lineIdx.current++;
        return next.slice(-6);
      });
    }, 350);
    return () => clearInterval(iv);
  }, [lines]);

  // Auto-scroll feed to bottom
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [feed]);

  return (
    <div style={infoCard}>
      <div style={infoEyebrow}>{eyebrow}</div>
      <div style={sysTitle}>{title}</div>
      <div style={sysStatus} key={statusIdx}>{statuses[statusIdx]}</div>
      <div style={sysCmdArea} ref={feedRef}>
        {feed.map((line, i) => {
          const age = feed.length - 1 - i;
          const op = age === 0 ? 0.88 : age === 1 ? 0.62 : age === 2 ? 0.42 : age === 3 ? 0.28 : 0.18;
          return <div key={`${i}-${line}`} style={{ ...sysCmdLine, opacity: op }}>{line}</div>;
        })}
      </div>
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
gridTemplateColumns: focusMode ? "1fr" : "300px minmax(0, 1fr) 300px",
gap: focusMode ? "0px" : "22px",
alignItems: "start",
};
}

function leftSidebar(_focusMode: boolean): React.CSSProperties {
return {
display: "grid",
gap: "18px",
position: "sticky",
top: "96px",
};
}

function heroCard(focusMode: boolean): React.CSSProperties {
return {
borderRadius: focusMode ? "0px" : "38px",
padding: focusMode ? "72px 42px 92px" : "52px 42px 44px",
border: focusMode ? "none" : "1px solid rgba(255,255,255,0.08)",
background: focusMode
? "radial-gradient(circle at 50% 28%, rgba(74,112,255,0.13), transparent 18%), radial-gradient(circle at 50% 54%, rgba(46,76,180,0.09), transparent 34%), linear-gradient(180deg, rgba(6,9,18,0.98), rgba(4,6,14,1))"
: "linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
boxShadow: focusMode
? "none"
: "0 30px 120px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.04)",
position: "relative",
overflow: "hidden",
textAlign: "center",
minHeight: focusMode ? "calc(100vh - 110px)" : "auto",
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
"radial-gradient(circle at 18% 18%, rgba(45,80,200,0.14), transparent 24%), radial-gradient(circle at 82% 16%, rgba(55,88,200,0.10), transparent 20%), radial-gradient(circle at 50% 72%, rgba(22,38,100,0.16), transparent 34%), #040710",
};

// ── Voice mode layout styles ──
const voiceLayout: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "280px minmax(0, 1fr) 360px",
  gap: "22px",
  maxWidth: "1460px",
  margin: "0 auto",
  alignItems: "start",
  transition: "all 0.4s ease",
};

const voiceLeftPanel: React.CSSProperties = {
  display: "grid",
  gap: "18px",
  position: "sticky",
  top: "96px",
};

// ── Job results overlay styles ──
const jobOverlay: React.CSSProperties = {
  marginTop: "40px",
  transform: "translateY(30px)",
  width: "100%",
  maxWidth: "480px",
  borderRadius: "24px",
  padding: "24px",
  background: "rgba(12,16,32,0.75)",
  backdropFilter: "blur(20px)",
  WebkitBackdropFilter: "blur(20px)",
  border: "1px solid rgba(128,154,255,0.12)",
  boxShadow: "0 20px 60px rgba(0,0,0,0.4), 0 0 30px rgba(80,120,255,0.06), inset 0 1px 0 rgba(255,255,255,0.04)",
  animation: "jobOverlayIn 0.4s ease-out both",
};

const jobOverlayHeader: React.CSSProperties = {
  marginBottom: "18px",
  textAlign: "center",
};

const jobOverlayTitle: React.CSSProperties = {
  fontSize: "17px",
  fontWeight: 700,
  color: "rgba(220,232,255,0.94)",
  marginBottom: "4px",
};

const jobOverlaySubline: React.CSSProperties = {
  fontSize: "12px",
  color: "rgba(160,188,255,0.60)",
};

const jobOverlayStack: React.CSSProperties = {
  display: "grid",
  gap: "10px",
};

const jobOverlayCard: React.CSSProperties = {
  borderRadius: "16px",
  padding: "16px 18px",
  background: "rgba(255,255,255,0.035)",
  border: "1px solid rgba(128,154,255,0.10)",
  animation: "jobCardIn 0.35s ease-out both",
};

const jobOverlayCardTop: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: "12px",
  marginBottom: "8px",
};

const jobOverlayCardTitle: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "rgba(240,245,255,0.92)",
  marginBottom: "2px",
};

const jobOverlayCardCompany: React.CSSProperties = {
  fontSize: "12px",
  color: "rgba(255,255,255,0.42)",
};

const jobOverlayCardFit: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 700,
  color: "rgba(140,180,255,0.92)",
  padding: "4px 10px",
  borderRadius: "999px",
  border: "1px solid rgba(128,154,255,0.18)",
  background: "rgba(80,110,220,0.12)",
  flexShrink: 0,
};

const jobOverlayCardWhy: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(255,255,255,0.50)",
  lineHeight: 1.5,
  marginBottom: "12px",
};

const jobOverlayCardActions: React.CSSProperties = {
  display: "flex",
  gap: "8px",
};

const jobOverlayBtn: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "10px",
  padding: "8px 14px",
  background: "rgba(255,255,255,0.04)",
  color: "rgba(255,255,255,0.70)",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: 600,
};

const jobOverlayBtnPrimary: React.CSSProperties = {
  border: "none",
  borderRadius: "10px",
  padding: "8px 14px",
  background: "linear-gradient(135deg, rgba(100,134,255,0.85), rgba(70,100,240,0.70))",
  color: "white",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: 700,
};

const voiceCenterPanel: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  textAlign: "center",
  borderRadius: "38px",
  padding: "52px 42px 44px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
  boxShadow: "0 30px 120px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.04)",
  minHeight: "600px",
  justifyContent: "center",
};

const voiceRightPanel: React.CSSProperties = {
  position: "sticky",
  top: "96px",
};

// Voice analysis panel — matches ChatPage exactly
const vaShell: React.CSSProperties = {
  borderRadius: "24px",
  padding: "22px",
  border: "1px solid rgba(255,255,255,0.07)",
  background: "linear-gradient(180deg, rgba(255,255,255,0.042), rgba(255,255,255,0.018))",
  boxShadow: "0 16px 60px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.04)",
  position: "relative",
  overflow: "hidden",
};
const vaGlow: React.CSSProperties = {
  position: "absolute", inset: 0,
  background: "radial-gradient(circle at 50% 0%, rgba(82,122,255,0.10), transparent 32%)",
  pointerEvents: "none",
};
const vaTopBar: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" };
const vaEyebrow: React.CSSProperties = { color: "rgba(154,182,255,0.85)", fontSize: "10px", letterSpacing: "0.08em" };
const vaLivePill: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: "6px", padding: "5px 10px", borderRadius: "999px", border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.035)", color: "rgba(255,255,255,0.70)", fontSize: "11px" };
const vaLiveDot: React.CSSProperties = { width: "6px", height: "6px", borderRadius: "50%", background: "#cfe0ff", boxShadow: "0 0 10px rgba(207,224,255,0.8)" };
const vaSteckbrief: React.CSSProperties = { borderRadius: "16px", padding: "14px 16px", border: "1px solid rgba(128,154,255,0.12)", background: "linear-gradient(180deg, rgba(85,117,255,0.06), rgba(255,255,255,0.02))", marginBottom: "14px" };
const vaSteckbriefTitle: React.CSSProperties = { color: "rgba(154,182,255,0.85)", fontSize: "10px", letterSpacing: "0.10em", marginBottom: "10px", fontWeight: 700 };
const vaSteckbriefRow: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" };
const vaSteckbriefLabel: React.CSSProperties = { color: "rgba(255,255,255,0.44)", fontSize: "12px" };
const vaSteckbriefValue: React.CSSProperties = { color: "rgba(255,255,255,0.88)", fontSize: "13px", fontWeight: 600 };
const vaSection: React.CSSProperties = { marginBottom: "16px" };
const vaSectionLabel: React.CSSProperties = { color: "rgba(255,255,255,0.42)", fontSize: "10px", letterSpacing: "0.08em", marginBottom: "7px" };
const vaChipRow: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "6px" };
const vaChip: React.CSSProperties = { padding: "7px 11px", borderRadius: "999px", border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.035)", fontSize: "13px", color: "rgba(255,255,255,0.80)" };
const vaChipMuted: React.CSSProperties = { ...vaChip, color: "rgba(255,255,255,0.40)", border: "1px solid rgba(255,255,255,0.05)" };
const vaSignalRow: React.CSSProperties = { display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" };
const vaSignalLabel: React.CSSProperties = { color: "rgba(255,255,255,0.42)", fontSize: "13px" };
const vaSignalValue: React.CSSProperties = { color: "rgba(200,218,255,0.88)", fontSize: "13px", fontWeight: 600 };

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
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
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

// ============================================================
// FOCUS MODE — Premium Panel Styles
// ============================================================

const fpSideCol: React.CSSProperties = {
  display: "grid",
  gap: "18px",
  alignContent: "start",
};

const fpCard: React.CSSProperties = {
  borderRadius: "22px",
  padding: "22px 24px",
  border: "1px solid rgba(128,154,255,0.10)",
  background: "linear-gradient(180deg, rgba(16,22,48,0.85), rgba(10,14,30,0.90))",
  boxShadow: "0 20px 60px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.04)",
};

const fpCardHeader: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  width: "100%",
  border: "none",
  background: "none",
  color: "white",
  cursor: "pointer",
  padding: 0,
  textAlign: "left",
};

const fpToggle: React.CSSProperties = {
  color: "rgba(160,188,255,0.6)",
  fontSize: "18px",
  fontWeight: 300,
  width: "28px",
  height: "28px",
  display: "grid",
  placeItems: "center",
  borderRadius: "8px",
  border: "1px solid rgba(255,255,255,0.06)",
  background: "rgba(255,255,255,0.03)",
  flexShrink: 0,
};

const fpEyebrow: React.CSSProperties = {
  color: "rgba(140,172,255,0.80)",
  fontSize: "10px",
  letterSpacing: "0.12em",
  fontWeight: 700,
  marginBottom: "4px",
};

const fpTitle: React.CSSProperties = {
  fontSize: "19px",
  fontWeight: 700,
  color: "rgba(240,245,255,0.94)",
  marginBottom: "14px",
};

const fpSection: React.CSSProperties = {
  marginTop: "16px",
};

const fpSectionLabel: React.CSSProperties = {
  color: "rgba(255,255,255,0.35)",
  fontSize: "9px",
  letterSpacing: "0.10em",
  fontWeight: 700,
  marginBottom: "6px",
};

const fpChipRow: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "5px",
};

const fpChip: React.CSSProperties = {
  padding: "5px 12px",
  borderRadius: "999px",
  border: "1px solid rgba(128,154,255,0.14)",
  background: "rgba(80,110,220,0.08)",
  fontSize: "12px",
  color: "rgba(200,218,255,0.82)",
  fontWeight: 600,
  transition: "opacity 0.4s ease",
};

const fpChipMuted: React.CSSProperties = {
  ...fpChip,
  border: "1px solid rgba(255,255,255,0.06)",
  background: "rgba(255,255,255,0.025)",
  color: "rgba(255,255,255,0.40)",
};

const fpSignalRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  padding: "8px 0",
  borderBottom: "1px solid rgba(255,255,255,0.04)",
};

const fpSignalLabel: React.CSSProperties = {
  color: "rgba(255,255,255,0.42)",
  fontSize: "13px",
};

const fpSignalValue: React.CSSProperties = {
  color: "rgba(200,218,255,0.88)",
  fontSize: "13px",
  fontWeight: 600,
};

const fpMeterWrap: React.CSSProperties = {
  marginBottom: "16px",
};

const fpMeterTrack: React.CSSProperties = {
  height: "6px",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.06)",
  overflow: "hidden",
  marginBottom: "5px",
};

const fpMeterFill: React.CSSProperties = {
  height: "100%",
  borderRadius: "999px",
  background: "linear-gradient(90deg, rgba(100,140,255,0.90), rgba(170,200,255,0.90))",
  transition: "width 0.6s ease-out",
};

const fpMeterLabel: React.CSSProperties = {
  color: "rgba(255,255,255,0.40)",
  fontSize: "11px",
};

// Conversations
const fpConvList: React.CSSProperties = {
  display: "grid",
  gap: "6px",
  paddingTop: "10px",
};

const fpConvItem: React.CSSProperties = {
  width: "100%",
  textAlign: "left",
  padding: "10px 12px",
  borderRadius: "12px",
  border: "1px solid rgba(255,255,255,0.05)",
  background: "rgba(255,255,255,0.02)",
  color: "white",
  cursor: "pointer",
  transition: "background 0.2s ease, border-color 0.2s ease",
};

const fpConvTitle: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 700,
  marginBottom: "2px",
};

const fpConvSub: React.CSSProperties = {
  fontSize: "11px",
  color: "rgba(255,255,255,0.40)",
};

// Jobs
const fpJobHero: React.CSSProperties = {
  padding: "18px",
  borderRadius: "16px",
  border: "1px solid rgba(128,154,255,0.16)",
  background: "linear-gradient(180deg, rgba(60,90,200,0.12), rgba(30,50,120,0.06))",
  marginBottom: "12px",
  transition: "opacity 0.5s ease",
};

const fpJobHeroMatch: React.CSSProperties = {
  display: "inline-block",
  fontSize: "12px",
  fontWeight: 700,
  color: "rgba(140,180,255,0.95)",
  padding: "4px 10px",
  borderRadius: "999px",
  border: "1px solid rgba(128,154,255,0.20)",
  background: "rgba(80,110,220,0.12)",
  marginBottom: "10px",
};

const fpJobHeroTitle: React.CSSProperties = {
  fontSize: "18px",
  fontWeight: 700,
  color: "rgba(240,245,255,0.95)",
  marginBottom: "4px",
};

const fpJobHeroCompany: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(255,255,255,0.48)",
};

const fpJobStack: React.CSSProperties = {
  display: "grid",
  gap: "8px",
};

const fpJobCard: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "14px 16px",
  borderRadius: "14px",
  border: "1px solid rgba(128,154,255,0.08)",
  background: "linear-gradient(180deg, rgba(60,90,180,0.05), rgba(255,255,255,0.01))",
  transition: "opacity 0.5s ease, transform 0.5s ease",
};

const fpJobTitle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: 700,
  color: "rgba(240,245,255,0.92)",
  marginBottom: "2px",
};

const fpJobCompany: React.CSSProperties = {
  fontSize: "11px",
  color: "rgba(255,255,255,0.42)",
};

const fpJobMatch: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 700,
  color: "rgba(140,180,255,0.90)",
  padding: "4px 10px",
  borderRadius: "999px",
  border: "1px solid rgba(128,154,255,0.16)",
  background: "rgba(80,110,220,0.10)",
};

const fpMomentum: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  marginTop: "10px",
  color: "rgba(160,188,255,0.65)",
  fontSize: "11px",
  fontWeight: 600,
};

const fpMomentumDot: React.CSSProperties = {
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  background: "rgba(140,180,255,0.7)",
  boxShadow: "0 0 8px rgba(140,180,255,0.5)",
};

// Application Hub
const fpAppGrid: React.CSSProperties = {
  display: "grid",
  gap: "8px",
  paddingTop: "10px",
};

const fpAppItem: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "14px 16px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.06)",
  background: "rgba(255,255,255,0.025)",
};

const fpAppLabel: React.CSSProperties = {
  fontSize: "10px",
  letterSpacing: "0.08em",
  color: "rgba(140,172,255,0.72)",
  fontWeight: 700,
};

const fpAppDesc: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(255,255,255,0.72)",
  fontWeight: 600,
  marginTop: "2px",
};

const fpAppReady: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 700,
  color: "rgba(140,220,170,0.85)",
  padding: "3px 9px",
  borderRadius: "999px",
  border: "1px solid rgba(140,220,170,0.18)",
  background: "rgba(140,220,170,0.06)",
};

const fpAppWaiting: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 600,
  color: "rgba(255,255,255,0.35)",
  padding: "3px 9px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.06)",
  background: "rgba(255,255,255,0.02)",
};

const fpAppCollapsedHint: React.CSSProperties = {
  color: "rgba(255,255,255,0.30)",
  fontSize: "12px",
  marginTop: "6px",
};

const fpEmptyState: React.CSSProperties = {
  color: "rgba(255,255,255,0.35)",
  fontSize: "13px",
  lineHeight: 1.6,
  padding: "12px 0",
};

const fpActionBtn: React.CSSProperties = {
  width: "100%",
  marginTop: "14px",
  border: "none",
  borderRadius: "14px",
  padding: "13px 16px",
  background: "linear-gradient(135deg, rgba(100,134,255,0.90), rgba(70,100,240,0.78))",
  color: "white",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: 700,
  boxShadow: "0 8px 20px rgba(60,94,220,0.18)",
};

const focusWriteButton: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "16px",
  padding: "14px 28px",
  background: "rgba(255,255,255,0.04)",
  color: "rgba(255,255,255,0.55)",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: 600,
  marginTop: "16px",
  transition: "all 0.2s ease",
};

// Keep old styles for non-focus mode compatibility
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
"linear-gradient(180deg, rgba(12,18,35,0.40), rgba(255,255,255,0.02))",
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
color: "rgba(255,255,255,0.55)",
fontSize: "14px",
lineHeight: 1.7,
transition: "opacity 0.5s ease",
fontStyle: "italic",
};

const sysTitle: React.CSSProperties = {
  fontSize: "20px",
  fontWeight: 700,
  lineHeight: 1.15,
  marginBottom: "6px",
  color: "rgba(220,232,255,0.95)",
  letterSpacing: "-0.02em",
};

const sysStatus: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(140,172,255,0.72)",
  marginBottom: "16px",
  fontWeight: 500,
  animation: "statusFade 0.5s ease-out",
};

const sysCmdArea: React.CSSProperties = {
  borderTop: "1px solid rgba(255,255,255,0.06)",
  paddingTop: "14px",
  display: "grid",
  gap: "5px",
  maxHeight: "108px",
  overflowY: "hidden",
  scrollBehavior: "smooth",
};

const sysCmdLine: React.CSSProperties = {
  fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace",
  fontSize: "11.5px",
  lineHeight: 1.5,
  color: "rgba(160,188,255,0.70)",
  letterSpacing: "0.01em",
  transition: "opacity 0.25s ease-out",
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

// Hub mode — real content panels (replacing SystemPanels)
const hubCard: React.CSSProperties = {
  borderRadius: "20px",
  padding: "18px 20px",
  border: "1px solid rgba(255,255,255,0.06)",
  background: "linear-gradient(180deg, rgba(12,18,35,0.45), rgba(8,12,24,0.30))",
  boxShadow: "0 8px 32px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.03)",
  marginBottom: "12px",
};

const hubCardEyebrow: React.CSSProperties = {
  fontSize: "9px",
  fontWeight: 700,
  letterSpacing: "0.10em",
  color: "rgba(140,170,240,0.55)",
  marginBottom: "4px",
};

const hubCardTitle: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "rgba(240,245,255,0.92)",
  letterSpacing: "-0.02em",
};

const hubCardEmpty: React.CSSProperties = {
  fontSize: "12.5px",
  color: "rgba(255,255,255,0.30)",
  lineHeight: 1.55,
  marginTop: "8px",
};

const hubJobEntry: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "6px 0",
};

const hubJobDot: React.CSSProperties = {
  width: "5px",
  height: "5px",
  borderRadius: "50%",
  background: "rgba(140,170,240,0.50)",
  flexShrink: 0,
};

const hubJobText: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 500,
  color: "rgba(255,255,255,0.72)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const hubStepEntry: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "5px 0",
};

const hubStepIcon: React.CSSProperties = {
  fontSize: "11px",
  color: "rgba(140,220,170,0.60)",
  flexShrink: 0,
};

const hubNewBadge: React.CSSProperties = {
  fontSize: "8px",
  fontWeight: 800,
  letterSpacing: "0.08em",
  color: "rgba(140,220,170,0.85)",
  padding: "2px 6px",
  borderRadius: "4px",
  background: "rgba(40,100,70,0.18)",
  border: "1px solid rgba(70,140,100,0.16)",
};

const hubNewsBody: React.CSSProperties = {
  fontSize: "13px",
  lineHeight: 1.65,
  color: "rgba(255,255,255,0.60)",
  marginTop: "8px",
  fontWeight: 400,
};

const hubJobCard: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 12px",
  borderRadius: "12px",
  border: "1px solid rgba(255,255,255,0.05)",
  background: "rgba(255,255,255,0.02)",
};

const hubJobCardTitle: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 600,
  color: "rgba(240,245,255,0.88)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const hubJobCardMeta: React.CSSProperties = {
  fontSize: "11.5px",
  color: "rgba(255,255,255,0.38)",
  marginTop: "2px",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const hubJobCardMatch: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 700,
  color: "rgba(140,220,170,0.70)",
  flexShrink: 0,
};