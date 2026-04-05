import React, { useState, useEffect } from "react";
import { useNina } from "../../context/NinaContext";
import { sendEmail } from "../../api/api";

type Props = { onClose: () => void; jobTitle?: string; jobCompany?: string; recipientEmail?: string };
type SendState = "draft" | "sending" | "sent" | "failed";

export default function ComposeOverlay({ onClose, jobTitle, jobCompany, recipientEmail }: Props) {
  const nina = useNina();
  const [rv, setRv] = useState(0);
  const [to, setTo] = useState(recipientEmail || "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [ss, setSs] = useState<SendState>("draft");
  const [dl, setDl] = useState<string | null>(null);

  const nm = nina.profile.name || "Bewerber";
  const role = jobTitle || nina.activeJob?.title || "";
  const co = jobCompany || nina.activeJob?.company || "";

  useEffect(() => {
    setSubject(role ? `Bewerbung als ${role}${co ? ` — ${nm}` : ""}` : `Bewerbung — ${nm}`);
    setBody(nina.drafts.coverLetter || `Sehr geehrte Damen und Herren,\n\nmit großem Interesse habe ich die ausgeschriebene Position${role ? ` als ${role}` : ""}${co ? ` bei ${co}` : ""} gelesen und bin überzeugt, dass meine Stärken und meine Motivation sehr gut zu den Anforderungen dieser Rolle passen.\n\nIch bringe ein starkes Interesse an strategischem Denken, strukturiertem Arbeiten und der kontinuierlichen Weiterentwicklung mit. Besonders reizt mich die Möglichkeit, aktiv an der Entwicklung und Umsetzung mitzuwirken und dabei Verantwortung zu übernehmen.\n\nDurch meine bisherigen Erfahrungen und meine schnelle Auffassungsgabe bin ich in der Lage, mich zügig in neue Themen einzuarbeiten und einen echten Mehrwert zu leisten. Ich arbeite zielorientiert, zuverlässig und mit einem hohen Anspruch an Qualität.\n\nIch bin davon überzeugt, dass ich sowohl fachlich als auch persönlich gut in Ihr Team passe und freue mich darauf, mich weiter einzubringen und gemeinsam Erfolge zu erzielen.\n\nMit freundlichen Grüßen\n${nm}${nina.profile.location ? `\n${nina.profile.location}` : ""}`);
    [80, 280, 480, 680, 880, 1080, 1280].forEach((d, i) => setTimeout(() => setRv(i + 1), d));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // All possible documents
  const allDocs = [
    { id: "cv", label: "Lebenslauf", ready: !!nina.drafts.cv },
    { id: "coverLetter", label: "Anschreiben", ready: !!nina.drafts.coverLetter },
    { id: "interviewPrep", label: "Interview Vorbereitung", ready: !!nina.drafts.interviewPrep },
    { id: "strategy", label: "Bewerbungsstrategie", ready: !!nina.drafts.strategy },
    { id: "motivation", label: "Motivationsschreiben", ready: !!nina.drafts.coverLetter },
    { id: "summary", label: "Bewerbungsübersicht", ready: !!nina.drafts.cv },
    { id: "strengths", label: "Stärken-Profil", ready: (nina.profile.likes?.length || 0) > 0 },
    { id: "notes", label: "Interview Notizen", ready: !!nina.drafts.interviewPrep },
  ];
  const readyDocs = allDocs.filter((d) => d.ready);
  const readyCount = readyDocs.length;

  async function handleDl(type: string) { setDl(type); try { await nina.downloadDraftPDF(type as any); } catch {} setDl(null); }
  async function handleSend() { if (!to.trim() || !body.trim()) return; setSs("sending"); try { const r = await sendEmail(to.trim(), subject, body, nm); setSs(r.success ? "sent" : "failed"); } catch { setSs("failed"); } }

  const ok = to.trim().length > 0 && body.trim().length > 0;
  const vis = (min: number): React.CSSProperties => rv >= min ? { opacity: 1, transform: "translateY(0)", transition: "opacity 0.5s ease-out, transform 0.5s ease-out" } : { opacity: 0, transform: "translateY(8px)", transition: "opacity 0.5s ease-out, transform 0.5s ease-out" };

  if (ss === "sent") return (
    <div style={ov}><div style={{ ...card, ...cVis }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "80px 40px", textAlign: "center", gap: "18px" }}>
        <div style={{ width: "16px", height: "16px", borderRadius: "50%", background: "radial-gradient(circle, rgba(120,220,160,0.95), rgba(70,180,110,0.7))", boxShadow: "0 0 28px rgba(120,220,160,0.4)" }} />
        <div style={{ fontSize: "22px", fontWeight: 700, color: "rgba(240,245,255,0.95)" }}>Bewerbung erfolgreich gesendet</div>
        <div style={{ fontSize: "14px", color: "rgba(255,255,255,0.42)", maxWidth: "340px", lineHeight: 1.6 }}>Nina hat diese Bewerbung protokolliert. Du kannst den Status später im Application Hub einsehen.</div>
        <button type="button" onClick={onClose} style={{ marginTop: "10px", border: "1px solid rgba(80,110,200,0.14)", borderRadius: "14px", padding: "13px 30px", background: "rgba(12,18,34,0.6)", color: "rgba(255,255,255,0.60)", cursor: "pointer", fontSize: "14px", fontWeight: 600 }}>Schließen</button>
      </div>
    </div></div>
  );

  return (
    <div style={ov} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ ...card, ...(rv >= 1 ? cVis : cHid) }}>

        {/* TOP SPACING + HEADER */}
        <div style={{ padding: "28px 32px 16px", borderBottom: "1px solid rgba(70,100,180,0.10)", ...vis(2) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: "20px", fontWeight: 700, color: "rgba(240,245,255,0.96)", letterSpacing: "-0.02em" }}>Bewerbung senden</div>
              <div style={{ fontSize: "11px", color: "rgba(120,155,230,0.58)", marginTop: "4px", letterSpacing: "0.06em", fontWeight: 600 }}>VON NINA VORBEREITET</div>
            </div>
            <button type="button" onClick={onClose} style={{ border: "none", background: "none", color: "rgba(255,255,255,0.25)", cursor: "pointer", fontSize: "20px", padding: "4px 8px", lineHeight: 1 }}>✕</button>
          </div>
          {role && (
            <div style={{ marginTop: "12px", display: "flex", gap: "10px", alignItems: "center" }}>
              <div style={{ padding: "5px 12px", borderRadius: "8px", border: "1px solid rgba(80,110,200,0.14)", background: "rgba(50,70,140,0.10)", fontSize: "12px", color: "rgba(150,180,240,0.82)", fontWeight: 600 }}>{role}</div>
              {co && <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.38)" }}>{co}</div>}
            </div>
          )}
          <div style={{ marginTop: "14px", fontSize: "13px", color: "rgba(255,255,255,0.38)", lineHeight: 1.55 }}>
            Nina hat deine Bewerbung vollständig vorbereitet. Überprüfe Empfänger, Nachricht und angehängte Dokumente vor dem Versenden.
          </div>
        </div>

        {/* MAIN BODY — 2 columns */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 240px", flex: 1, minHeight: "0" }}>

          {/* LEFT: Fields + Body */}
          <div style={{ display: "flex", flexDirection: "column", borderRight: "1px solid rgba(70,100,180,0.08)", overflow: "hidden" }}>
            <div style={{ padding: "16px 32px 0", display: "grid", gap: "6px", ...vis(3) }}>
              <div style={fR}><span style={fL}>An</span><input value={to} onChange={(e) => setTo(e.target.value)} placeholder="bewerbung@unternehmen.de" style={fI} /></div>
              <div style={fR}><span style={fL}>Betreff</span><input value={subject} onChange={(e) => setSubject(e.target.value)} style={fI} /></div>
            </div>
            <div style={{ flex: 1, padding: "0 32px", display: "flex", flexDirection: "column", ...vis(4) }}>
              <div style={{ padding: "14px 0 4px", fontSize: "10px", color: "rgba(120,155,230,0.45)", letterSpacing: "0.08em", fontWeight: 700 }}>VON NINA VORBEREITET</div>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} style={bA} />
            </div>
          </div>

          {/* RIGHT: Documents */}
          <div style={{ padding: "18px 20px", overflowY: "auto", ...vis(5) }}>
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.32)", letterSpacing: "0.08em", fontWeight: 700, marginBottom: "8px" }}>DOKUMENTE</div>
            <div style={{ fontSize: "12px", color: "rgba(140,220,170,0.60)", marginBottom: "14px" }}>{readyCount} Dokumente bereit</div>
            <div style={{ display: "grid", gap: "6px" }}>
              {allDocs.map((doc, i) => (
                <div key={doc.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "9px 12px", borderRadius: "10px", border: `1px solid ${doc.ready ? "rgba(70,100,180,0.12)" : "rgba(255,255,255,0.04)"}`, background: doc.ready ? "rgba(14,20,38,0.50)" : "rgba(255,255,255,0.015)", opacity: rv >= 5 ? 1 : 0, transition: "opacity 0.4s ease-out", transitionDelay: `${i * 60}ms` }}>
                  <div style={{ fontSize: "8px", fontWeight: 800, letterSpacing: "0.04em", color: doc.ready ? "rgba(120,155,230,0.85)" : "rgba(255,255,255,0.20)", padding: "5px 7px", borderRadius: "6px", background: doc.ready ? "rgba(50,70,140,0.16)" : "rgba(255,255,255,0.03)", border: `1px solid ${doc.ready ? "rgba(70,100,180,0.14)" : "rgba(255,255,255,0.04)"}` }}>PDF</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "12px", fontWeight: 600, color: doc.ready ? "rgba(240,245,255,0.85)" : "rgba(255,255,255,0.25)" }}>{doc.label}</div>
                  </div>
                  <div style={{ fontSize: "10px", fontWeight: 600, color: doc.ready ? "rgba(140,220,170,0.70)" : "rgba(255,255,255,0.20)" }}>{doc.ready ? "Bereit" : "—"}</div>
                  {doc.ready && (
                    <button type="button" onClick={() => handleDl(doc.id)} style={{ border: "1px solid rgba(70,100,180,0.10)", borderRadius: "6px", padding: "4px 7px", background: "rgba(255,255,255,0.02)", color: "rgba(150,180,240,0.60)", cursor: "pointer", fontSize: "12px", display: "grid", placeItems: "center" }}>
                      {dl === doc.id ? "…" : <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 2v8M8 10L5 7M8 10l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 32px 24px", borderTop: "1px solid rgba(70,100,180,0.10)", ...vis(6) }}>
          <div style={{ fontSize: "12px", color: ss === "failed" ? "rgba(255,160,140,0.75)" : "rgba(255,255,255,0.32)" }}>
            {ss === "sending" ? "Wird gesendet..." : ss === "failed" ? "Fehlgeschlagen. Erneut versuchen." : ok ? `${readyCount} Dokumente angehängt · Bereit zum Versenden` : "Empfänger eingeben"}
          </div>
          <button type="button" onClick={handleSend} disabled={!ok || ss === "sending"} style={{
            border: "none", borderRadius: "16px", padding: "14px 32px",
            background: ok ? "linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))" : "rgba(255,255,255,0.05)",
            color: ok ? "white" : "rgba(255,255,255,0.25)", cursor: ok ? "pointer" : "default",
            fontSize: "15px", fontWeight: 700,
            boxShadow: ok ? "0 12px 32px rgba(60,94,220,0.28), inset 0 1px 0 rgba(255,255,255,0.08)" : "none",
            transition: "all 0.3s ease",
          }}>
            {ss === "sending" ? "Sendet..." : "Bewerbung senden"}
          </button>
        </div>

      </div>
    </div>
  );
}

const ov: React.CSSProperties = { position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(2,4,10,0.82)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" };
const card: React.CSSProperties = { width: "860px", maxHeight: "92vh", minHeight: "620px", borderRadius: "22px", overflow: "hidden", border: "1px solid rgba(55,80,150,0.18)", background: "linear-gradient(180deg, rgba(6,10,22,0.98), rgba(4,6,14,0.99))", boxShadow: "0 50px 150px rgba(0,0,0,0.70), 0 0 80px rgba(35,60,160,0.08), 0 0 1px rgba(60,90,180,0.20), inset 0 1px 0 rgba(255,255,255,0.02)", display: "flex", flexDirection: "column", transition: "opacity 0.45s ease, transform 0.45s cubic-bezier(0.33,1,0.68,1)" };
const cHid: React.CSSProperties = { opacity: 0, transform: "scale(0.94) translateY(24px)" };
const cVis: React.CSSProperties = { opacity: 1, transform: "scale(1) translateY(0)" };
const fR: React.CSSProperties = { display: "grid", gridTemplateColumns: "56px 1fr", alignItems: "center" };
const fL: React.CSSProperties = { fontSize: "12px", color: "rgba(255,255,255,0.35)", fontWeight: 600 };
const fI: React.CSSProperties = { border: "none", borderBottom: "1px solid rgba(70,100,180,0.12)", background: "none", color: "rgba(255,255,255,0.85)", fontSize: "14px", fontWeight: 500, padding: "10px 4px", outline: "none", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif" };
const bA: React.CSSProperties = { width: "100%", flex: 1, minHeight: "160px", resize: "none", border: "none", background: "none", color: "rgba(255,255,255,0.80)", padding: "8px 0 16px", outline: "none", fontSize: "14px", lineHeight: 1.7, fontWeight: 500, fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif", overflow: "auto" };
