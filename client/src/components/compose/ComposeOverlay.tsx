import React, { useState, useEffect, useRef } from "react";
import { useNina } from "../../context/NinaContext";
import { sendEmail } from "../../api/api";

type ComposeProps = {
  onClose: () => void;
  jobTitle?: string;
  jobCompany?: string;
  recipientEmail?: string;
};

type SendState = "draft" | "ready" | "sending" | "sent" | "failed";

export default function ComposeOverlay({ onClose, jobTitle, jobCompany, recipientEmail }: ComposeProps) {
  const nina = useNina();
  const [reveal, setReveal] = useState(0);
  const [to, setTo] = useState(recipientEmail || "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sendState, setSendState] = useState<SendState>("draft");
  const [downloading, setDownloading] = useState<string | null>(null);

  const name = nina.profile.name || "Bewerber";
  const role = jobTitle || nina.activeJob?.title || "";
  const company = jobCompany || nina.activeJob?.company || "";

  useEffect(() => {
    setSubject(role ? `Bewerbung als ${role}${company ? ` — ${name}` : ""}` : `Bewerbung — ${name}`);
    setBody(nina.drafts.coverLetter || `Sehr geehrte Damen und Herren,\n\nmit großem Interesse bewerbe ich mich auf die Position${role ? ` als ${role}` : ""}${company ? ` bei ${company}` : ""}.\n\nMit freundlichen Grüßen\n${name}`);
    setTimeout(() => setReveal(1), 60);
    setTimeout(() => setReveal(2), 250);
    setTimeout(() => setReveal(3), 450);
    setTimeout(() => setReveal(4), 650);
    setTimeout(() => setReveal(5), 850);
    setTimeout(() => setReveal(6), 1050);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const attachments = [
    nina.drafts.cv ? { name: `Lebenslauf_${name.replace(/\s/g, "_")}.pdf`, type: "cv" as const, size: "~24 KB" } : null,
    nina.drafts.coverLetter ? { name: `Anschreiben_${(role || "Bewerbung").replace(/\s/g, "_")}.pdf`, type: "coverLetter" as const, size: "~18 KB" } : null,
    nina.drafts.interviewPrep ? { name: "Interview_Prep.pdf", type: "interviewPrep" as const, size: "~12 KB" } : null,
  ].filter(Boolean) as { name: string; type: "cv" | "coverLetter" | "interviewPrep" | "strategy"; size: string }[];

  async function handleDownload(type: "cv" | "coverLetter" | "interviewPrep" | "strategy") {
    setDownloading(type);
    try { await nina.downloadDraftPDF(type); } catch {}
    setDownloading(null);
  }

  async function handleSend() {
    if (!to.trim() || !body.trim()) return;
    setSendState("sending");
    try {
      const result = await sendEmail(to.trim(), subject, body, name);
      setSendState(result.success ? "sent" : "failed");
    } catch { setSendState("failed"); }
  }

  const isReady = to.trim().length > 0 && body.trim().length > 0;
  const docCount = attachments.length;
  const s = (min: number): React.CSSProperties => reveal >= min ? { opacity: 1, transform: "translateY(0)", transition: "opacity 0.5s ease-out, transform 0.5s ease-out" } : { opacity: 0, transform: "translateY(8px)", transition: "opacity 0.5s ease-out, transform 0.5s ease-out" };

  // ── SUCCESS STATE ──
  if (sendState === "sent") {
    return (
      <div style={ov}>
        <div style={{ ...card, ...cardVis }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "70px 40px", textAlign: "center", gap: "16px" }}>
            <div style={{ width: "16px", height: "16px", borderRadius: "50%", background: "radial-gradient(circle, rgba(120,220,160,0.95), rgba(70,180,110,0.7))", boxShadow: "0 0 24px rgba(120,220,160,0.4)" }} />
            <div style={{ fontSize: "22px", fontWeight: 700, color: "rgba(240,245,255,0.95)" }}>Bewerbung erfolgreich gesendet</div>
            <div style={{ fontSize: "14px", color: "rgba(255,255,255,0.45)" }}>Nina hat diese Bewerbung protokolliert.</div>
            <button type="button" onClick={onClose} style={{ marginTop: "12px", border: "1px solid rgba(100,130,220,0.14)", borderRadius: "14px", padding: "12px 28px", background: "rgba(14,20,38,0.6)", color: "rgba(255,255,255,0.65)", cursor: "pointer", fontSize: "14px", fontWeight: 600 }}>Schließen</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={ov} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ ...card, ...(reveal >= 1 ? cardVis : cardHid) }}>

        {/* ── HEADER ── */}
        <div style={{ ...hdr, ...s(2) }}>
          <div>
            <div style={{ fontSize: "19px", fontWeight: 700, color: "rgba(240,245,255,0.95)", letterSpacing: "-0.02em" }}>Bewerbung senden</div>
            <div style={{ fontSize: "11px", color: "rgba(130,165,240,0.60)", marginTop: "3px", letterSpacing: "0.04em" }}>PREPARED BY NINA</div>
          </div>
          <button type="button" onClick={onClose} style={{ border: "none", background: "none", color: "rgba(255,255,255,0.30)", cursor: "pointer", fontSize: "20px", padding: "8px", lineHeight: 1 }}>✕</button>
        </div>

        {/* ── JOB SNAPSHOT ── */}
        {role && (
          <div style={{ ...s(2), padding: "0 28px 12px", display: "flex", gap: "12px", alignItems: "center" }}>
            <div style={{ padding: "6px 12px", borderRadius: "10px", border: "1px solid rgba(100,130,220,0.12)", background: "rgba(60,90,180,0.08)", fontSize: "12px", color: "rgba(160,188,255,0.80)", fontWeight: 600 }}>{role}</div>
            {company && <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.40)" }}>{company}</div>}
          </div>
        )}

        {/* ── FIELDS ── */}
        <div style={{ ...s(3), padding: "0 28px", display: "grid", gap: "8px" }}>
          <div style={fRow}><span style={fLbl}>An</span><input value={to} onChange={(e) => setTo(e.target.value)} placeholder="bewerbung@unternehmen.de" style={fInp} /></div>
          <div style={fRow}><span style={fLbl}>Betreff</span><input value={subject} onChange={(e) => setSubject(e.target.value)} style={fInp} /></div>
        </div>

        {/* ── BODY ── */}
        <div style={{ ...s(4), flex: 1, padding: "0 28px", display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0 6px" }}>
            <div style={{ fontSize: "10px", color: "rgba(130,165,240,0.50)", letterSpacing: "0.08em", fontWeight: 700 }}>VON NINA VORBEREITET</div>
            <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.30)" }}>Editierbar</div>
          </div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} style={bArea} />
        </div>

        {/* ── ATTACHMENTS ── */}
        <div style={{ ...s(5), padding: "14px 28px", borderTop: "1px solid rgba(100,130,220,0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", letterSpacing: "0.08em", fontWeight: 700 }}>APPLICATION PACKAGE</div>
            <div style={{ fontSize: "11px", color: "rgba(140,220,170,0.65)" }}>{docCount} Dokument{docCount !== 1 ? "e" : ""} bereit</div>
          </div>
          <div style={{ display: "grid", gap: "8px" }}>
            {attachments.length > 0 ? attachments.map((att, i) => (
              <div key={i} style={attCard}>
                <div style={attBadge}>PDF</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: "13px", fontWeight: 600, color: "rgba(240,245,255,0.88)" }}>{att.name}</div>
                  <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", marginTop: "1px" }}>{att.size} · Bereit</div>
                </div>
                <button type="button" onClick={() => handleDownload(att.type)} style={dlBtn}>
                  {downloading === att.type ? "..." : (
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M8 2v8M8 10L5 7M8 10l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  )}
                </button>
              </div>
            )) : (
              <div style={{ color: "rgba(255,255,255,0.30)", fontSize: "13px", padding: "8px 0" }}>Erstelle zuerst Unterlagen im Application Hub.</div>
            )}
          </div>
        </div>

        {/* ── FOOTER ── */}
        <div style={{ ...s(6), display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 28px 20px", borderTop: "1px solid rgba(100,130,220,0.08)" }}>
          <div style={{ fontSize: "12px", color: sendState === "failed" ? "rgba(255,160,140,0.75)" : "rgba(255,255,255,0.35)" }}>
            {sendState === "sending" ? "Wird gesendet..." : sendState === "failed" ? "Fehlgeschlagen. Erneut versuchen." : isReady ? "Ready for final review" : "Empfänger eingeben"}
          </div>
          <button type="button" onClick={handleSend} disabled={!isReady || sendState === "sending"} style={{ border: "none", borderRadius: "14px", padding: "12px 28px", background: isReady ? "linear-gradient(135deg, rgba(90,130,255,0.95), rgba(60,100,240,0.85))" : "rgba(255,255,255,0.06)", color: isReady ? "white" : "rgba(255,255,255,0.3)", cursor: isReady ? "pointer" : "default", fontSize: "14px", fontWeight: 700, boxShadow: isReady ? "0 8px 28px rgba(60,100,220,0.25)" : "none", transition: "all 0.3s ease" }}>
            {sendState === "sending" ? "Sendet..." : "Bewerbung senden"}
          </button>
        </div>

      </div>
    </div>
  );
}

// ── STYLES ──
const ov: React.CSSProperties = { position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(2,4,10,0.80)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" };
const card: React.CSSProperties = { width: "700px", maxHeight: "90vh", borderRadius: "22px", overflow: "hidden", border: "1px solid rgba(80,110,200,0.12)", background: "linear-gradient(180deg, rgba(10,16,32,0.96), rgba(6,10,20,0.98))", boxShadow: "0 50px 140px rgba(0,0,0,0.60), 0 0 50px rgba(50,80,200,0.05), inset 0 1px 0 rgba(255,255,255,0.03)", display: "flex", flexDirection: "column", transition: "opacity 0.45s ease, transform 0.45s cubic-bezier(0.33,1,0.68,1)" };
const cardHid: React.CSSProperties = { opacity: 0, transform: "scale(0.95) translateY(20px)" };
const cardVis: React.CSSProperties = { opacity: 1, transform: "scale(1) translateY(0)" };
const hdr: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "22px 28px 14px", borderBottom: "1px solid rgba(80,110,200,0.08)" };
const fRow: React.CSSProperties = { display: "grid", gridTemplateColumns: "56px 1fr", alignItems: "center" };
const fLbl: React.CSSProperties = { fontSize: "12px", color: "rgba(255,255,255,0.38)", fontWeight: 600 };
const fInp: React.CSSProperties = { border: "none", borderBottom: "1px solid rgba(80,110,200,0.10)", background: "none", color: "rgba(255,255,255,0.88)", fontSize: "14px", fontWeight: 500, padding: "9px 4px", outline: "none", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif", transition: "border-color 0.2s ease" };
const bArea: React.CSSProperties = { width: "100%", flex: 1, minHeight: "180px", resize: "none", border: "none", background: "none", color: "rgba(255,255,255,0.82)", padding: "8px 0 16px", outline: "none", fontSize: "14px", lineHeight: 1.7, fontWeight: 500, fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif", overflow: "auto" };
const attCard: React.CSSProperties = { display: "flex", alignItems: "center", gap: "12px", padding: "11px 14px", borderRadius: "12px", border: "1px solid rgba(80,110,200,0.10)", background: "rgba(14,20,38,0.50)", backdropFilter: "blur(6px)" };
const attBadge: React.CSSProperties = { fontSize: "9px", fontWeight: 800, letterSpacing: "0.06em", color: "rgba(130,165,240,0.90)", padding: "7px 9px", borderRadius: "8px", background: "rgba(50,75,160,0.14)", border: "1px solid rgba(80,110,200,0.14)" };
const dlBtn: React.CSSProperties = { border: "1px solid rgba(80,110,200,0.12)", borderRadius: "8px", padding: "7px 9px", background: "rgba(255,255,255,0.025)", color: "rgba(160,188,255,0.65)", cursor: "pointer", display: "grid", placeItems: "center", transition: "background 0.2s ease" };
