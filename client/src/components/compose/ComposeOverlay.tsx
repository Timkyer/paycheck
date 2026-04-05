import React, { useState, useEffect, useRef } from "react";
import { useNina } from "../../context/NinaContext";
import { sendEmail, downloadPDF } from "../../api/api";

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
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // Auto-fill on mount
  useEffect(() => {
    const name = nina.profile.name || "Bewerber";
    const role = jobTitle || nina.activeJob?.title || "";
    const company = jobCompany || nina.activeJob?.company || "";

    setSubject(role ? `Bewerbung als ${role}${company ? ` — ${name}` : ""}` : `Bewerbung — ${name}`);
    setBody(nina.drafts.coverLetter || `Sehr geehrte Damen und Herren,\n\nmit großem Interesse bewerbe ich mich auf die ausgeschriebene Position${role ? ` als ${role}` : ""}${company ? ` bei ${company}` : ""}.\n\nIch bringe relevante Erfahrung und Motivation mit und freue mich auf die Möglichkeit, mich persönlich vorzustellen.\n\nMit freundlichen Grüßen\n${name}`);

    // Staged reveal
    setTimeout(() => setReveal(1), 50);
    setTimeout(() => setReveal(2), 200);
    setTimeout(() => setReveal(3), 400);
    setTimeout(() => setReveal(4), 600);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const attachments = [
    nina.drafts.cv ? { name: `Lebenslauf_${(nina.profile.name || "Bewerber").replace(/\s/g, "_")}.pdf`, type: "cv", ready: true } : null,
    nina.drafts.coverLetter ? { name: `Anschreiben_${(jobTitle || "Bewerbung").replace(/\s/g, "_")}.pdf`, type: "coverLetter", ready: true } : null,
    nina.drafts.interviewPrep ? { name: "Interview_Vorbereitung.pdf", type: "interviewPrep", ready: true } : null,
  ].filter(Boolean) as { name: string; type: string; ready: boolean }[];

  async function handleDownloadPDF(type: string, name: string) {
    setDownloading(type);
    try {
      await nina.downloadDraftPDF(type as any);
    } catch { /* silent */ }
    setDownloading(null);
  }

  async function handleSend() {
    if (!to.trim() || !body.trim()) return;
    setSendState("sending");
    try {
      const result = await sendEmail(to.trim(), subject, body, nina.profile.name || "Bewerber");
      setSendState(result.success ? "sent" : "failed");
    } catch {
      setSendState("failed");
    }
  }

  const isReady = to.trim().length > 0 && body.trim().length > 0;

  if (sendState === "sent") {
    return (
      <div style={overlay}>
        <div style={{ ...composeCard, ...cardVisible }}>
          <div style={successWrap}>
            <div style={successDot} />
            <div style={successTitle}>Bewerbung erfolgreich gesendet</div>
            <div style={successSub}>Nina hat diese Bewerbung protokolliert.</div>
            <button type="button" onClick={onClose} style={closeBtn}>Schließen</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={overlay} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ ...composeCard, ...(reveal >= 1 ? cardVisible : cardHidden) }}>

        {/* Header */}
        <div style={{ ...headerBar, opacity: reveal >= 2 ? 1 : 0, transition: "opacity 0.4s ease" }}>
          <div>
            <div style={headerTitle}>Bewerbung senden</div>
            <div style={headerSub}>Prepared by Nina</div>
          </div>
          <button type="button" onClick={onClose} style={headerClose}>✕</button>
        </div>

        {/* Fields */}
        <div style={{ ...fieldsWrap, opacity: reveal >= 3 ? 1 : 0, transition: "opacity 0.4s ease" }}>
          <div style={fieldRow}>
            <label style={fieldLabel}>An</label>
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="bewerbung@unternehmen.de" style={fieldInput} />
          </div>
          <div style={fieldRow}>
            <label style={fieldLabel}>Betreff</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} style={fieldInput} />
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, opacity: reveal >= 3 ? 1 : 0, transition: "opacity 0.5s ease 0.1s" }}>
          <div style={bodyLabel}>Von Nina vorbereitet</div>
          <textarea ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} style={bodyArea} />
        </div>

        {/* Attachments */}
        <div style={{ ...attachWrap, opacity: reveal >= 4 ? 1 : 0, transition: "opacity 0.4s ease" }}>
          <div style={attachTitle}>Anhänge</div>
          <div style={attachGrid}>
            {attachments.length > 0 ? attachments.map((att, i) => (
              <div key={i} style={{ ...attachCard, animationDelay: `${i * 80}ms` }}>
                <div style={attachIcon}>PDF</div>
                <div style={attachInfo}>
                  <div style={attachName}>{att.name}</div>
                  <div style={attachStatus}>Bereit</div>
                </div>
                <button type="button" onClick={() => handleDownloadPDF(att.type, att.name)} style={attachAction}>
                  {downloading === att.type ? "..." : "↓"}
                </button>
              </div>
            )) : (
              <div style={{ color: "rgba(255,255,255,0.35)", fontSize: "13px" }}>Keine Dokumente generiert. Erstelle zuerst Unterlagen im Application Hub.</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{ ...footerBar, opacity: reveal >= 4 ? 1 : 0, transition: "opacity 0.4s ease 0.1s" }}>
          <div style={footerStatus}>
            {sendState === "sending" ? "Wird gesendet..." : sendState === "failed" ? "Senden fehlgeschlagen. Erneut versuchen." : isReady ? "Bereit zum Senden" : "Empfänger eingeben"}
          </div>
          <button type="button" onClick={handleSend} disabled={!isReady || sendState === "sending"} style={{ ...sendBtn, opacity: isReady ? 1 : 0.4 }}>
            {sendState === "sending" ? "Sendet..." : "Bewerbung senden"}
          </button>
        </div>

      </div>
    </div>
  );
}

// ── STYLES ──

const overlay: React.CSSProperties = {
  position: "fixed", inset: 0, zIndex: 200,
  display: "flex", alignItems: "center", justifyContent: "center",
  background: "rgba(3,5,12,0.75)",
  backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)",
};

const composeCard: React.CSSProperties = {
  width: "680px", maxHeight: "88vh",
  borderRadius: "24px", overflow: "hidden",
  border: "1px solid rgba(100,130,220,0.14)",
  background: "linear-gradient(180deg, rgba(14,20,38,0.97), rgba(8,12,24,0.98))",
  boxShadow: "0 40px 120px rgba(0,0,0,0.55), 0 0 40px rgba(60,100,220,0.06)",
  display: "flex", flexDirection: "column",
  padding: "0",
  transition: "opacity 0.4s ease, transform 0.4s ease",
};

const cardHidden: React.CSSProperties = { opacity: 0, transform: "scale(0.96) translateY(16px)" };
const cardVisible: React.CSSProperties = { opacity: 1, transform: "scale(1) translateY(0)" };

const headerBar: React.CSSProperties = {
  display: "flex", justifyContent: "space-between", alignItems: "center",
  padding: "20px 24px 14px", borderBottom: "1px solid rgba(255,255,255,0.06)",
};

const headerTitle: React.CSSProperties = { fontSize: "18px", fontWeight: 700, color: "rgba(240,245,255,0.94)" };
const headerSub: React.CSSProperties = { fontSize: "12px", color: "rgba(140,172,255,0.65)", marginTop: "2px" };
const headerClose: React.CSSProperties = { border: "none", background: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer", fontSize: "18px", padding: "8px" };

const fieldsWrap: React.CSSProperties = { padding: "14px 24px 0", display: "grid", gap: "10px" };
const fieldRow: React.CSSProperties = { display: "grid", gridTemplateColumns: "60px 1fr", alignItems: "center", gap: "8px" };
const fieldLabel: React.CSSProperties = { fontSize: "13px", color: "rgba(255,255,255,0.45)", fontWeight: 600 };
const fieldInput: React.CSSProperties = {
  border: "none", borderBottom: "1px solid rgba(255,255,255,0.08)", background: "none",
  color: "white", fontSize: "14px", fontWeight: 500, padding: "8px 4px", outline: "none",
  fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif",
};

const bodyLabel: React.CSSProperties = { padding: "12px 24px 4px", fontSize: "11px", color: "rgba(140,172,255,0.55)", letterSpacing: "0.06em", fontWeight: 700 };
const bodyArea: React.CSSProperties = {
  width: "100%", minHeight: "200px", maxHeight: "300px", resize: "none",
  border: "none", background: "none", color: "rgba(255,255,255,0.88)",
  padding: "8px 24px 16px", outline: "none", fontSize: "14px", lineHeight: 1.65, fontWeight: 500,
  fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif",
  overflow: "auto",
};

const attachWrap: React.CSSProperties = { padding: "0 24px 14px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "14px" };
const attachTitle: React.CSSProperties = { fontSize: "11px", color: "rgba(255,255,255,0.40)", letterSpacing: "0.08em", fontWeight: 700, marginBottom: "10px" };
const attachGrid: React.CSSProperties = { display: "grid", gap: "8px" };
const attachCard: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: "12px",
  padding: "10px 14px", borderRadius: "12px",
  border: "1px solid rgba(255,255,255,0.07)", background: "rgba(255,255,255,0.025)",
};
const attachIcon: React.CSSProperties = {
  fontSize: "10px", fontWeight: 800, color: "rgba(140,172,255,0.85)",
  padding: "6px 8px", borderRadius: "6px", background: "rgba(80,110,200,0.12)", border: "1px solid rgba(100,130,220,0.14)",
};
const attachInfo: React.CSSProperties = { flex: 1 };
const attachName: React.CSSProperties = { fontSize: "13px", fontWeight: 600, color: "rgba(255,255,255,0.82)" };
const attachStatus: React.CSSProperties = { fontSize: "11px", color: "rgba(140,220,170,0.70)" };
const attachAction: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px", padding: "6px 10px",
  background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.55)", cursor: "pointer", fontSize: "14px",
};

const footerBar: React.CSSProperties = {
  display: "flex", justifyContent: "space-between", alignItems: "center",
  padding: "14px 24px 18px", borderTop: "1px solid rgba(255,255,255,0.06)",
};
const footerStatus: React.CSSProperties = { fontSize: "13px", color: "rgba(255,255,255,0.40)" };
const sendBtn: React.CSSProperties = {
  border: "none", borderRadius: "14px", padding: "12px 24px",
  background: "linear-gradient(135deg, rgba(100,140,255,0.95), rgba(65,100,240,0.85))",
  color: "white", cursor: "pointer", fontSize: "14px", fontWeight: 700,
  boxShadow: "0 8px 24px rgba(60,100,220,0.25)",
  transition: "opacity 0.3s ease",
};

const successWrap: React.CSSProperties = {
  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
  padding: "60px 40px", textAlign: "center", gap: "14px",
};
const successDot: React.CSSProperties = {
  width: "14px", height: "14px", borderRadius: "50%",
  background: "radial-gradient(circle, rgba(120,220,160,0.9), rgba(80,180,120,0.7))",
  boxShadow: "0 0 20px rgba(120,220,160,0.4)",
};
const successTitle: React.CSSProperties = { fontSize: "20px", fontWeight: 700, color: "rgba(240,245,255,0.94)" };
const successSub: React.CSSProperties = { fontSize: "14px", color: "rgba(255,255,255,0.50)" };
const closeBtn: React.CSSProperties = {
  marginTop: "10px", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "14px",
  padding: "12px 24px", background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.65)",
  cursor: "pointer", fontSize: "14px", fontWeight: 600,
};
