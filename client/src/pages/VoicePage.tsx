import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import { useAuth } from "../context/AuthContext";
import { sendChatMessage } from "../api/api";
import { stopSpeaking, setPreferredMode } from "../services/voice";
import { useVoiceSession } from "../hooks/useVoiceSession";

type Message = { id: string; role: "assistant" | "user"; text: string };

// Shared storage keys — same as ChatPage for session continuity
const CONV_KEY = "nina_conversations";
const ACTIVE_KEY = "nina_active_conversation";
const PROFILE_KEY = "nina_user_profile";

function loadActiveMessages(): Message[] {
  try {
    const activeId = localStorage.getItem(ACTIVE_KEY);
    const raw = localStorage.getItem(CONV_KEY);
    if (!raw || !activeId) return [];
    const convs = JSON.parse(raw);
    const found = convs.find((c: any) => c.id === activeId);
    return found?.messages || [];
  } catch { return []; }
}

function loadProfile(): Record<string, any> {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

export default function VoicePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPremium = !!user?.isPremium;
  const mountedRef = useRef(true);

  const [messages, setMessages] = useState<Message[]>(loadActiveMessages);
  const [aiData, setAiData] = useState<any>(null);
  const [processing, setProcessing] = useState(false);

  // Voice session hook
  const handleTranscript = useCallback((text: string) => {
    handleVoiceInput(text);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const voice = useVoiceSession({ onTranscript: handleTranscript });

  // Profile data for side panels
  const profile = loadProfile();
  const interview = aiData?.interview;
  const enrichment = interview?.enrichment as Record<string, any> | undefined;
  const directions = interview?.directions || profile.goal || [];
  const strengths = interview?.strengths || profile.likes || [];
  const missingFields = interview?.missingFields || [];
  const depth = interview?.conversationDepth || 0;

  const profileFields = ["background", "likes", "dislikes", "workStyle", "constraints", "goal"];
  const filledCount = profileFields.filter((f) => {
    const v = profile[f];
    return v !== null && v !== undefined && (!Array.isArray(v) || v.length > 0);
  }).length;
  const profileProgress = Math.min(100, Math.round((filledCount / profileFields.length) * 84 + Math.min(10, depth * 2) + (directions.length > 0 ? 6 : 0)));

  useEffect(() => { setPreferredMode("voice"); }, []);
  useEffect(() => { return () => { mountedRef.current = false; voice.cleanup(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-greet on mount
  useEffect(() => {
    const name = user?.firstName || "";
    const isReturning = messages.some((m) => m.role === "user");
    const greeting = isReturning
      ? `Willkommen zurück${name ? `, ${name}` : ""}. Wir können direkt weitermachen.`
      : `Hey${name ? ` ${name}` : ""}, lass uns direkt loslegen.`;

    const t = setTimeout(() => {
      if (mountedRef.current) voice.activate(greeting);
    }, 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleVoiceInput = useCallback(async (text: string) => {
    if (!text.trim() || processing) return;
    setProcessing(true);
    const userMsg: Message = { id: crypto.randomUUID(), role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    try {
      const allMsgs = [...messages, userMsg];
      const historyForApi = allMsgs.map((m) => ({ role: m.role, content: m.text }));
      const data = await sendChatMessage(text, {
        messages: historyForApi,
        isPremium,
        profile: { location: user?.city || "", language: "de" },
      });
      setAiData(data);
      const replyText = data.reply || "Ich habe dich verstanden.";
      const replyMsg: Message = { id: crypto.randomUUID(), role: "assistant", text: replyText };
      setMessages((prev) => [...prev, replyMsg]);
      if (mountedRef.current) await voice.ninaSpeak(replyText);
    } catch {
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: "assistant", text: "Es gab ein Problem. Versuche es nochmal." }]);
      voice.setVoiceState("idle");
    } finally { setProcessing(false); }
  }, [messages, processing, isPremium, user, voice]);

  const stateLabel =
    voice.voiceState === "nina_speaking" ? "Nina spricht"
    : voice.voiceState === "listening" ? "Nina hört zu"
    : voice.voiceState === "processing" ? "Wird verarbeitet"
    : voice.voiceState === "error" ? "Mikrofon nicht verfügbar"
    : "Bereit";

  const lastNinaMsg = [...messages].reverse().find((m) => m.role === "assistant")?.text || "";

  return (
    <div style={page}>
      <Navbar />
      <main style={main}>
        <section style={layout}>
          {/* LEFT: Profile Intelligence */}
          <aside style={sidePanel}>
            <div style={panelCard}>
              <div style={panelEyebrow}>LIVE PROFIL</div>
              <div style={panelTitle}>Cognitive Status</div>
              <div style={progressWrap}>
                <div style={progressTrack}><div style={{ ...progressFill, width: `${profileProgress}%` }} /></div>
                <div style={progressLabel}>{profileProgress}% aufgebaut</div>
              </div>
              {directions.length > 0 && (
                <div style={panelSection}><div style={sectionLabel}>RICHTUNG</div><div style={chipRow}>{directions.slice(0, 4).map((d: string) => <span key={d} style={chip}>{d}</span>)}</div></div>
              )}
              {strengths.length > 0 && (
                <div style={panelSection}><div style={sectionLabel}>STÄRKEN</div><div style={chipRow}>{strengths.slice(0, 4).map((s: string) => <span key={s} style={chip}>{s}</span>)}</div></div>
              )}
              {enrichment?.energySources?.length > 0 && (
                <div style={panelSection}><div style={sectionLabel}>ENERGIE</div><div style={chipRow}>{enrichment.energySources.slice(0, 3).map((e: string) => <span key={e} style={chip}>{e}</span>)}</div></div>
              )}
              {depth > 0 && <div style={metaText}>{depth} Signale verarbeitet</div>}
            </div>
            <div style={panelCard}>
              <div style={panelEyebrow}>SESSION</div>
              <div style={panelTitle}>Gesprächsverlauf</div>
              <div style={metaText}>{messages.filter((m) => m.role === "user").length} Antworten</div>
              {missingFields.length > 0 && (
                <div style={panelSection}><div style={sectionLabel}>OFFEN</div><div style={chipRow}>{missingFields.slice(0, 3).map((f: string) => <span key={f} style={chipMuted}>{f}</span>)}</div></div>
              )}
            </div>
          </aside>

          {/* CENTER: Voice Core */}
          <div style={centerCol}>
            <div style={coreWrap}>
              <div style={coreGlow} className={voice.voiceState === "listening" ? "voice-ring-pulse" : ""} />
              <div style={coreRingA} />
              <div style={coreRingB} />
              <div style={coreDot} />
            </div>
            <div style={stateTag}>
              <span style={stateDot} className={voice.voiceState === "listening" || voice.voiceState === "nina_speaking" ? "voice-dot-pulse" : ""} />
              {stateLabel}
            </div>
            {lastNinaMsg && <div style={cognitionLine}>{lastNinaMsg.length > 140 ? lastNinaMsg.slice(0, 140) + "..." : lastNinaMsg}</div>}
            <div style={controlBar}>
              {voice.voiceState === "idle" && !processing && (
                <button type="button" style={primaryBtn} onClick={voice.startListening}>Sprechen</button>
              )}
              {voice.voiceState === "listening" && (
                <button type="button" style={ghostBtn} onClick={() => { voice.recognitionRef.current?.stop(); voice.setVoiceState("idle"); }}>Stopp</button>
              )}
              {voice.voiceState === "nina_speaking" && (
                <button type="button" style={ghostBtn} onClick={() => { stopSpeaking(); voice.setVoiceState("idle"); }}>Überspringen</button>
              )}
              {voice.voiceState === "error" && (
                <div style={errorWrap}>Mikrofon nicht verfügbar. <button type="button" style={linkBtn} onClick={() => navigate("/chat")}>Zum Chat</button></div>
              )}
            </div>
            <button type="button" style={switchBtn} onClick={() => { voice.deactivate(); navigate("/chat"); }}>Lieber schreiben</button>
          </div>

          {/* RIGHT: Market + Application */}
          <aside style={sidePanel}>
            <div style={panelCard}>
              <div style={panelEyebrow}>MARKET PORTAL</div>
              <div style={panelTitle}>
            



            #
            
              </div>
              {aiData?.jobs?.length > 0 ? (
                <div>{aiData.jobs.slice(0, 3).map((job: any) => (
                  <div key={job.id || job.title} style={jobItem}><div style={jobTitle}>{job.title}</div><div style={jobMeta}>{job.company}{job.location ? ` · ${job.location}` : ""}</div></div>
                ))}</div>
              ) : <div style={metaText}>{directions.length > 0 ? "Matching wird vorbereitet..." : "Nina sammelt Daten."}</div>}
            </div>
            <div style={panelCard}>
              <div style={panelEyebrow}>APPLICATION HUB</div>
              <div style={panelTitle}>Bewerbung & Schritte</div>
              <div style={appGrid}>
                {[["LEBENSLAUF", 4], ["ANSCHREIBEN", 4], ["INTERVIEW", 2], ["STRATEGIE", 5]].map(([label, min]) => (
                  <div key={label as string} style={appItem}>
                    <span style={appLabel}>{label as string}</span>
                    <span style={appStatus}>{filledCount >= (min as number) ? "Bereit" : "Warte"}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </section>
      </main>
      <style>{`
        .voice-dot-pulse { animation: vdp 1.2s ease-in-out infinite; }
        .voice-ring-pulse { animation: vrp 1.5s ease-in-out infinite; }
        @keyframes vdp { 0%,100%{opacity:.55;transform:scale(1)} 50%{opacity:1;transform:scale(1.08)} }
        @keyframes vrp { 0%,100%{transform:scale(.95);opacity:.4} 50%{transform:scale(1.08);opacity:.7} }
      `}</style>
    </div>
  );
}

// ── STYLES ──

const page: React.CSSProperties = { minHeight: "100vh", background: "radial-gradient(circle at 18% 20%,rgba(63,103,255,.14),transparent 24%),radial-gradient(circle at 82% 18%,rgba(76,115,255,.08),transparent 22%),radial-gradient(circle at 50% 80%,rgba(31,48,124,.10),transparent 34%),#05070f", color: "white" };
const main: React.CSSProperties = { padding: "18px 26px 40px", maxWidth: "1580px", margin: "0 auto" };
const layout: React.CSSProperties = { display: "grid", gridTemplateColumns: "300px minmax(0,1fr) 300px", gap: "18px", alignItems: "start", minHeight: "calc(100vh - 140px)" };
const sidePanel: React.CSSProperties = { display: "grid", gap: "14px", position: "sticky", top: "90px" };
const panelCard: React.CSSProperties = { borderRadius: "22px", padding: "20px", border: "1px solid rgba(255,255,255,.07)", background: "linear-gradient(180deg,rgba(255,255,255,.042),rgba(255,255,255,.018))", boxShadow: "0 16px 60px rgba(0,0,0,.24),inset 0 1px 0 rgba(255,255,255,.04)" };
const panelEyebrow: React.CSSProperties = { color: "rgba(154,182,255,.85)", fontSize: "10px", letterSpacing: ".10em", fontWeight: 700, marginBottom: "6px" };
const panelTitle: React.CSSProperties = { fontSize: "18px", fontWeight: 700, marginBottom: "12px" };
const panelSection: React.CSSProperties = { marginTop: "10px" };
const sectionLabel: React.CSSProperties = { color: "rgba(255,255,255,.40)", fontSize: "10px", letterSpacing: ".08em", marginBottom: "6px" };
const metaText: React.CSSProperties = { color: "rgba(255,255,255,.42)", fontSize: "13px", lineHeight: 1.5 };
const chipRow: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "6px" };
const chip: React.CSSProperties = { padding: "5px 10px", borderRadius: "999px", border: "1px solid rgba(255,255,255,.07)", background: "rgba(255,255,255,.035)", fontSize: "12px", color: "rgba(255,255,255,.78)" };
const chipMuted: React.CSSProperties = { ...chip, color: "rgba(255,255,255,.45)", border: "1px solid rgba(255,255,255,.05)" };
const progressWrap: React.CSSProperties = { marginBottom: "12px" };
const progressTrack: React.CSSProperties = { height: "6px", width: "100%", borderRadius: "999px", background: "rgba(255,255,255,.07)", overflow: "hidden", marginBottom: "6px" };
const progressFill: React.CSSProperties = { height: "100%", borderRadius: "999px", background: "linear-gradient(90deg,#6e93ff,#a8c1ff)", transition: "width .6s ease-out" };
const progressLabel: React.CSSProperties = { color: "rgba(255,255,255,.45)", fontSize: "12px" };
const jobItem: React.CSSProperties = { padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,.05)" };
const jobTitle: React.CSSProperties = { fontSize: "14px", fontWeight: 700, color: "rgba(255,255,255,.88)", marginBottom: "2px" };
const jobMeta: React.CSSProperties = { fontSize: "12px", color: "rgba(255,255,255,.45)" };
const appGrid: React.CSSProperties = { display: "grid", gap: "8px" };
const appItem: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: "12px", border: "1px solid rgba(255,255,255,.06)", background: "rgba(255,255,255,.025)" };
const appLabel: React.CSSProperties = { fontSize: "11px", letterSpacing: ".06em", color: "rgba(160,188,255,.75)", fontWeight: 700 };
const appStatus: React.CSSProperties = { fontSize: "12px", color: "rgba(255,255,255,.50)" };

const centerCol: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "24px", minHeight: "600px", padding: "40px 0" };
const coreWrap: React.CSSProperties = { position: "relative", width: "160px", height: "160px", display: "grid", placeItems: "center" };
const coreGlow: React.CSSProperties = { position: "absolute", width: "240px", height: "240px", borderRadius: "50%", background: "radial-gradient(circle,rgba(84,122,255,.20),transparent 68%)", filter: "blur(14px)" };
const coreRingA: React.CSSProperties = { position: "absolute", width: "160px", height: "160px", borderRadius: "50%", border: "1px solid rgba(146,178,255,.14)" };
const coreRingB: React.CSSProperties = { position: "absolute", width: "112px", height: "112px", borderRadius: "50%", border: "1px solid rgba(146,178,255,.10)" };
const coreDot: React.CSSProperties = { position: "relative", zIndex: 2, width: "44px", height: "44px", borderRadius: "50%", background: "radial-gradient(circle at 30% 30%,#fff,#d6e5ff 34%,#88adff 68%,#4b72ff 100%)", boxShadow: "0 0 40px rgba(111,156,255,.58),0 0 90px rgba(111,156,255,.18)" };
const stateTag: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: "8px", padding: "9px 18px", borderRadius: "999px", border: "1px solid rgba(128,154,255,.14)", background: "rgba(20,30,60,.5)", color: "rgba(200,218,255,.88)", fontSize: "14px", fontWeight: 600 };
const stateDot: React.CSSProperties = { width: "8px", height: "8px", borderRadius: "50%", background: "#88adff", boxShadow: "0 0 10px rgba(136,173,255,.6)" };
const cognitionLine: React.CSSProperties = { textAlign: "center", color: "rgba(255,255,255,.55)", fontSize: "15px", lineHeight: 1.6, maxWidth: "480px", padding: "0 12px" };
const controlBar: React.CSSProperties = { display: "flex", gap: "12px", alignItems: "center" };
const primaryBtn: React.CSSProperties = { border: "1px solid rgba(128,154,255,.22)", borderRadius: "20px", padding: "16px 36px", background: "linear-gradient(135deg,rgba(145,176,255,.98),rgba(76,112,245,.9))", color: "white", cursor: "pointer", fontSize: "16px", fontWeight: 700, boxShadow: "0 14px 34px rgba(60,94,220,.22)" };
const ghostBtn: React.CSSProperties = { border: "1px solid rgba(255,255,255,.10)", borderRadius: "20px", padding: "16px 36px", background: "rgba(255,255,255,.06)", color: "rgba(255,255,255,.8)", cursor: "pointer", fontSize: "16px", fontWeight: 700 };
const errorWrap: React.CSSProperties = { color: "rgba(255,200,180,.8)", fontSize: "14px", textAlign: "center", display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" };
const linkBtn: React.CSSProperties = { border: "none", background: "none", color: "rgba(160,188,255,.9)", cursor: "pointer", fontSize: "14px", fontWeight: 600, textDecoration: "underline", padding: 0 };
const switchBtn: React.CSSProperties = { border: "1px solid rgba(255,255,255,.08)", borderRadius: "14px", padding: "12px 22px", background: "rgba(255,255,255,.04)", color: "rgba(255,255,255,.50)", cursor: "pointer", fontSize: "13px", fontWeight: 600 };
