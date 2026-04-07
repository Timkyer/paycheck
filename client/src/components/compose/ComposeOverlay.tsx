import React, { useState, useEffect, useRef } from "react";
import { useNina } from "../../context/NinaContext";
import { useAuth } from "../../context/AuthContext";
import { sendEmail, rewriteEmail, parseDocument } from "../../api/api";
import { createSpeechRecognition, isSpeechRecognitionSupported } from "../../services/voice";

type AttachmentItem = { id: string; label: string; filename: string; mimeType?: string };
type Props = {
  onClose: () => void;
  jobTitle?: string;
  jobCompany?: string;
  recipientEmail?: string;
  uploadedAttachments?: AttachmentItem[];
};
type SendState = "draft" | "sending" | "sent" | "failed";

export default function ComposeOverlay({ onClose, jobTitle, jobCompany, recipientEmail, uploadedAttachments }: Props) {
  const nina = useNina();
  const { user } = useAuth();
  const [rv, setRv] = useState(0);
  const [to, setTo] = useState(recipientEmail || "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [ss, setSs] = useState<SendState>("draft");
  const [dl, setDl] = useState<string | null>(null);

  // Nina rewrite state
  const [ninaInput, setNinaInput] = useState("");
  const [rewriting, setRewriting] = useState(false);
  const [rewriteHint, setRewriteHint] = useState<string | null>(null);
  const ninaRef = useRef<HTMLInputElement>(null);

  // Certificate uploads with plausibility check
  type CertStatus = "uploading" | "readable" | "plausible" | "warning" | "unreadable";
  type CertFile = {
    id: string;
    label: string;
    filename: string;
    mimeType: string;
    base64: string;
    status: CertStatus;
    statusDetail?: string;
    extractedText?: string;
  };
  const [certFiles, setCertFiles] = useState<CertFile[]>([]);
  const certInputRef = useRef<HTMLInputElement>(null);

  async function handleCertUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (e.target) e.target.value = "";

    const reader = new FileReader();
    const base64Promise = new Promise<string>((resolve) => {
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.includes(",") ? result.split(",")[1] : result);
      };
      reader.readAsDataURL(file);
    });
    const base64 = await base64Promise;
    const label = file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const id = `cert_${Date.now()}`;

    // Add immediately with "uploading" status
    setCertFiles((prev) => [...prev, {
      id, label, filename: file.name,
      mimeType: file.type || "application/octet-stream",
      base64, status: "uploading",
    }]);

    // Step 1: Parse / extract text
    let extractedText = "";
    try {
      const parsed = await parseDocument(base64, file.type, file.name);
      if (parsed.success && parsed.text) {
        extractedText = parsed.text;
      }
    } catch { /* silent */ }

    if (!extractedText || extractedText.length < 20) {
      setCertFiles((prev) => prev.map((c) => c.id === id
        ? { ...c, status: "unreadable", statusDetail: "Text konnte nicht gelesen werden" }
        : c
      ));
      return;
    }

    // Mark as readable
    setCertFiles((prev) => prev.map((c) => c.id === id
      ? { ...c, status: "readable", extractedText }
      : c
    ));

    // Step 2: Plausibility check via GPT
    try {
      const checkInstruction =
        `Pr\u00FCfe dieses Dokument auf formale Plausibilit\u00E4t. Es ist KEIN Echtheitscheck \u2014 nur eine formale Pr\u00FCfung.

Pr\u00FCfe:
1. Ist ein Ausstellername/Institution erkennbar?
2. Ist ein Datum vorhanden?
3. Ist ein Name des Inhabers erkennbar?
4. Passt der Name zum Bewerber "${nm}"?
5. Ist das Dokument vollst\u00E4ndig (nicht abgeschnitten)?
6. Passt der Zeitraum grob zum Lebenslauf?

Antworte mit EXAKT einer Zeile:
- "PLAUSIBEL" wenn alles formal in Ordnung ist
- "WARNUNG: [kurzer Grund]" wenn etwas auff\u00E4llt (z.B. Name passt nicht, Datum fehlt, Dokument unvollst\u00E4ndig)

Nur eine Zeile. Keine Erkl\u00E4rung.`;

      const result = await rewriteEmail(extractedText.slice(0, 1500), checkInstruction, `Bewerbername: ${nm}`);
      const line = (result || "").trim().split("\n")[0].trim();

      if (line.startsWith("PLAUSIBEL")) {
        setCertFiles((prev) => prev.map((c) => c.id === id
          ? { ...c, status: "plausible", statusDetail: "Formal plausibel" }
          : c
        ));
      } else if (line.startsWith("WARNUNG")) {
        const reason = line.replace(/^WARNUNG:?\s*/i, "").trim();
        setCertFiles((prev) => prev.map((c) => c.id === id
          ? { ...c, status: "warning", statusDetail: reason || "Formal auff\u00E4llig" }
          : c
        ));
      } else {
        // Ambiguous response — keep as readable, not verified
        setCertFiles((prev) => prev.map((c) => c.id === id
          ? { ...c, status: "readable", statusDetail: "Nicht verifiziert" }
          : c
        ));
      }
    } catch {
      // Check failed — leave as readable
      setCertFiles((prev) => prev.map((c) => c.id === id
        ? { ...c, status: "readable", statusDetail: "Nicht verifiziert" }
        : c
      ));
    }
  }

  // Voice mode state — stable, only toggled by explicit user action
  const [voiceModeActive, setVoiceModeActive] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ start: () => void; stop: () => void; abort: () => void } | null>(null);

  const nm = user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.firstName || nina.profile.name || "Bewerber";
  const role = jobTitle || nina.activeJob?.title || "";
  const co = jobCompany || nina.activeJob?.company || "";
  const loc = user?.city || nina.profile.location || "";

  useEffect(() => {
    setSubject(role ? `Bewerbung als ${role}${co ? ` — ${nm}` : ""}` : `Bewerbung — ${nm}`);
    setBody(nina.drafts.coverLetter || `Sehr geehrte Damen und Herren,\n\nmit großem Interesse habe ich die ausgeschriebene Position${role ? ` als ${role}` : ""}${co ? ` bei ${co}` : ""} gelesen und bin überzeugt, dass meine Stärken und meine Motivation sehr gut zu den Anforderungen dieser Rolle passen.\n\nIch bringe ein starkes Interesse an strategischem Denken, strukturiertem Arbeiten und der kontinuierlichen Weiterentwicklung mit. Besonders reizt mich die Möglichkeit, aktiv an der Entwicklung und Umsetzung mitzuwirken und dabei Verantwortung zu übernehmen.\n\nDurch meine bisherigen Erfahrungen und meine schnelle Auffassungsgabe bin ich in der Lage, mich zügig in neue Themen einzuarbeiten und einen echten Mehrwert zu leisten. Ich arbeite zielorientiert, zuverlässig und mit einem hohen Anspruch an Qualität.\n\nIch bin davon überzeugt, dass ich sowohl fachlich als auch persönlich gut in Ihr Team passe und freue mich darauf, mich weiter einzubringen und gemeinsam Erfolge zu erzielen.\n\nMit freundlichen Grüßen\n${nm}${loc ? `\n${loc}` : ""}`);
    [80, 280, 480, 680, 880, 1080, 1280].forEach((d, i) => setTimeout(() => setRv(i + 1), d));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup recognition on unmount
  useEffect(() => {
    return () => { recognitionRef.current?.abort(); };
  }, []);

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

  async function handleNinaRewrite() {
    const instruction = ninaInput.trim();
    if (!instruction || !body.trim() || rewriting) return;
    setRewriting(true);
    setRewriteHint(null);
    try {
      const ctx = `Rolle: ${role || "nicht angegeben"}, Unternehmen: ${co || "nicht angegeben"}, Bewerber: ${nm}`;
      const newText = await rewriteEmail(body, instruction, ctx);
      setBody(newText);
      setNinaInput("");
      setRewriteHint("Text angepasst");
      setTimeout(() => setRewriteHint(null), 3000);
    } catch {
      setRewriteHint("Fehler — erneut versuchen");
      setTimeout(() => setRewriteHint(null), 4000);
    }
    setRewriting(false);
  }

  function startRecognition() {
    if (!isSpeechRecognitionSupported()) return;
    const rec = createSpeechRecognition({
      lang: "de-DE",
      onResult: (transcript) => {
        setNinaInput((prev) => prev ? `${prev} ${transcript}` : transcript);
        setListening(false);
      },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    });
    if (!rec) return;
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  // Enter voice mode — stays active until user explicitly closes it
  function enterVoiceMode() {
    if (voiceModeActive) return;
    setVoiceModeActive(true);
    startRecognition();
  }

  // Exit voice mode — only triggered by X button
  function exitVoiceMode() {
    recognitionRef.current?.abort();
    setListening(false);
    setVoiceModeActive(false);
  }

  const ok = to.trim().length > 0 && body.trim().length > 0;
  const vis = (min: number): React.CSSProperties => rv >= min ? { opacity: 1, transform: "translateY(0)", transition: "opacity 0.6s cubic-bezier(0.22,1,0.36,1), transform 0.6s cubic-bezier(0.22,1,0.36,1)" } : { opacity: 0, transform: "translateY(8px)", transition: "opacity 0.6s cubic-bezier(0.22,1,0.36,1), transform 0.6s cubic-bezier(0.22,1,0.36,1)" };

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

        {/* HEADER */}
        <div style={{ padding: "28px 36px 18px", borderBottom: "1px solid rgba(70,100,180,0.14)", ...vis(2) }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: "21px", fontWeight: 700, color: "rgba(240,245,255,0.96)", letterSpacing: "-0.02em" }}>Bewerbung senden</div>
              <div style={{ fontSize: "11px", color: "rgba(120,155,230,0.58)", marginTop: "4px", letterSpacing: "0.06em", fontWeight: 600 }}>VON NINA VORBEREITET</div>
            </div>
            <button type="button" onClick={onClose} style={{ border: "none", background: "none", color: "rgba(255,255,255,0.25)", cursor: "pointer", fontSize: "20px", padding: "4px 8px", lineHeight: 1 }}>&#10005;</button>
          </div>
          {role && (
            <div style={{ marginTop: "12px", display: "flex", gap: "10px", alignItems: "center" }}>
              <div style={{ padding: "5px 12px", borderRadius: "8px", border: "1px solid rgba(80,110,200,0.14)", background: "rgba(50,70,140,0.10)", fontSize: "12px", color: "rgba(150,180,240,0.82)", fontWeight: 600 }}>{role}</div>
              {co && <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.38)" }}>{co}</div>}
            </div>
          )}
          <div style={{ marginTop: "14px", fontSize: "13px", color: "rgba(255,255,255,0.38)", lineHeight: 1.55 }}>
            Nina hat deine Bewerbung vollständig vorbereitet. Passe sie an und versende sie direkt.
          </div>
        </div>

        {/* MAIN BODY — 2 columns */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", flex: 1, minHeight: "0" }}>

          {/* LEFT: Fields + Body */}
          <div style={{ display: "flex", flexDirection: "column", borderRight: "1px solid rgba(70,100,180,0.12)", overflow: "hidden" }}>

            {/* To + Subject fields */}
            <div style={{ padding: "16px 36px 0", display: "grid", gap: "6px", ...vis(3) }}>
              <div style={fR}><span style={fL}>An</span><input value={to} onChange={(e) => setTo(e.target.value)} placeholder="bewerbung@unternehmen.de" style={fI} /></div>
              <div style={fR}><span style={fL}>Betreff</span><input value={subject} onChange={(e) => setSubject(e.target.value)} style={fI} /></div>
            </div>

            {/* Email body */}
            <div style={{ flex: 1, padding: "0 36px", display: "flex", flexDirection: "column", minHeight: 0, ...vis(4) }}>
              <div style={{ padding: "14px 0 4px", fontSize: "10px", color: "rgba(120,155,230,0.45)", letterSpacing: "0.08em", fontWeight: 700 }}>BEWERBUNGSTEXT</div>
              <textarea className="nina-scroll" value={body} onChange={(e) => setBody(e.target.value)} style={bA} />
            </div>
          </div>

          {/* RIGHT: Documents */}
          <div className="nina-scroll" style={{ padding: "20px 26px", overflowY: "auto", scrollBehavior: "smooth", overscrollBehavior: "contain", ...vis(5) }}>
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.32)", letterSpacing: "0.08em", fontWeight: 700, marginBottom: "10px" }}>DOKUMENTE</div>
            <div style={{ fontSize: "12px", color: "rgba(140,220,170,0.60)", marginBottom: "16px" }}>{readyCount} Dokumente bereit</div>
            <div style={{ display: "grid", gap: "8px" }}>
              {allDocs.map((doc, i) => (
                <div key={doc.id} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", borderRadius: "11px", border: `1px solid ${doc.ready ? "rgba(70,100,180,0.12)" : "rgba(255,255,255,0.04)"}`, background: doc.ready ? "rgba(18,26,48,0.55)" : "rgba(255,255,255,0.015)", opacity: rv >= 5 ? 1 : 0, transition: "opacity 0.4s ease-out", transitionDelay: `${i * 60}ms` }}>
                  <div style={{ fontSize: "8px", fontWeight: 800, letterSpacing: "0.04em", color: doc.ready ? "rgba(120,155,230,0.85)" : "rgba(255,255,255,0.20)", padding: "5px 8px", borderRadius: "6px", background: doc.ready ? "rgba(50,70,140,0.16)" : "rgba(255,255,255,0.03)", border: `1px solid ${doc.ready ? "rgba(70,100,180,0.14)" : "rgba(255,255,255,0.04)"}` }}>PDF</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 600, color: doc.ready ? "rgba(240,245,255,0.85)" : "rgba(255,255,255,0.25)" }}>{doc.label}</div>
                  </div>
                  <div style={{ fontSize: "10px", fontWeight: 600, color: doc.ready ? "rgba(140,220,170,0.70)" : "rgba(255,255,255,0.20)" }}>{doc.ready ? "Bereit" : "\u2014"}</div>
                  {doc.ready && (
                    <button type="button" onClick={() => handleDl(doc.id)} style={{ border: "1px solid rgba(70,100,180,0.10)", borderRadius: "6px", padding: "5px 8px", background: "rgba(255,255,255,0.02)", color: "rgba(150,180,240,0.60)", cursor: "pointer", fontSize: "12px", display: "grid", placeItems: "center" }}>
                      {dl === doc.id ? "\u2026" : <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M8 2v8M8 10L5 7M8 10l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {/* Zeugnisse / Certificates — upload area inside email preview */}
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.32)", letterSpacing: "0.08em", fontWeight: 700, marginTop: "18px", marginBottom: "8px" }}>ZEUGNISSE & ANLAGEN</div>
            {certFiles.length > 0 && (
              <div style={{ display: "grid", gap: "6px", marginBottom: "8px" }}>
                {certFiles.map((cf) => {
                  const statusColor: Record<CertStatus, string> = {
                    uploading: "rgba(255,255,255,0.35)",
                    readable: "rgba(180,200,240,0.65)",
                    plausible: "rgba(140,220,170,0.75)",
                    warning: "rgba(255,190,120,0.80)",
                    unreadable: "rgba(255,140,130,0.70)",
                  };
                  const statusLabel: Record<CertStatus, string> = {
                    uploading: "Wird gepr\u00FCft\u2026",
                    readable: "Lesbar",
                    plausible: "Formal plausibel",
                    warning: "Hinweis",
                    unreadable: "Nicht lesbar",
                  };
                  const borderColor = cf.status === "warning"
                    ? "rgba(255,190,120,0.20)"
                    : cf.status === "unreadable"
                    ? "rgba(255,140,130,0.18)"
                    : "rgba(70,140,100,0.16)";
                  return (
                    <div key={cf.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 12px", borderRadius: "10px", border: `1px solid ${borderColor}`, background: "rgba(18,40,30,0.25)" }}>
                      <div style={{ fontSize: "8px", fontWeight: 800, color: "rgba(120,155,230,0.70)", padding: "4px 6px", borderRadius: "5px", background: "rgba(50,70,140,0.12)", border: "1px solid rgba(70,100,180,0.10)", flexShrink: 0 }}>
                        {cf.mimeType.includes("pdf") ? "PDF" : cf.mimeType.includes("image") ? "IMG" : "DOC"}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "12px", fontWeight: 600, color: "rgba(240,245,255,0.82)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cf.label}</div>
                        <div style={{ fontSize: "10px", fontWeight: 600, color: statusColor[cf.status], marginTop: "2px" }} title={cf.statusDetail || ""}>
                          {statusLabel[cf.status]}{cf.status === "warning" && cf.statusDetail ? `: ${cf.statusDetail}` : ""}
                        </div>
                      </div>
                      <button type="button" onClick={() => setCertFiles((p) => p.filter((c) => c.id !== cf.id))} style={{ border: "none", background: "none", color: "rgba(255,255,255,0.25)", cursor: "pointer", fontSize: "11px", padding: "2px", flexShrink: 0 }}>{"\u2715"}</button>
                    </div>
                  );
                })}
              </div>
            )}
            <button type="button" onClick={() => certInputRef.current?.click()} style={{ width: "100%", padding: "9px 0", borderRadius: "9px", border: "1px dashed rgba(255,255,255,0.10)", background: "none", color: "rgba(255,255,255,0.38)", cursor: "pointer", fontSize: "11.5px", fontWeight: 600 }}>
              + Zeugnis / Nachweis hochladen
            </button>
            <input ref={certInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,application/pdf,image/*" onChange={handleCertUpload} style={{ display: "none" }} />
          </div>
        </div>

        {/* FOOTER — uses same 2-column grid so input aligns with left column */}
        <div style={{ borderTop: "1px solid rgba(70,100,180,0.14)", display: "grid", gridTemplateColumns: "1fr 320px", ...vis(6) }}>

          {/* LEFT — wave icon + input, aligned to left content column */}
          <div style={{ padding: "22px 36px 26px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>

              {/* Animated wave icon */}
              <button type="button" onClick={enterVoiceMode} title="Spracheingabe" style={{
                width: "46px", height: "46px", borderRadius: "50%", flexShrink: 0,
                border: "none", background: "none", cursor: "pointer",
                display: "grid", placeItems: "center",
                color: voiceModeActive ? "rgba(255,255,255,0.92)" : "rgba(180,200,255,0.50)",
                transition: "color 0.3s ease",
              }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" style={{ overflow: "visible" }}>
                  <line x1="4" y1="8" x2="4" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: "4px 12px", animation: voiceModeActive ? "waveBar1 1.3s ease-in-out infinite" : "waveIdle1 3.6s ease-in-out infinite" }} />
                  <line x1="9" y1="5" x2="9" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: "9px 12px", animation: voiceModeActive ? "waveBar2 1.3s ease-in-out infinite 0.22s" : "waveIdle2 3.6s ease-in-out infinite 0.6s" }} />
                  <line x1="14" y1="7" x2="14" y2="17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: "14px 12px", animation: voiceModeActive ? "waveBar3 1.3s ease-in-out infinite 0.44s" : "waveIdle3 3.6s ease-in-out infinite 1.2s" }} />
                  <line x1="19" y1="9" x2="19" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: "19px 12px", animation: voiceModeActive ? "waveBar1 1.3s ease-in-out infinite 0.66s" : "waveIdle1 3.6s ease-in-out infinite 1.8s" }} />
                </svg>
              </button>

              {/* Nina input — smoothly shrinks in voice mode via max-width */}
              <div style={{
                flex: 1,
                maxWidth: voiceModeActive ? "405px" : "100%",
                display: "flex", alignItems: "center", gap: "8px",
                padding: "14px 20px", borderRadius: "14px",
                border: "1px solid rgba(255,255,255,0.07)",
                background: "rgba(255,255,255,0.025)",
                transition: "max-width 1.05s cubic-bezier(0.76,0,0.24,1)",
                willChange: "max-width",
              }}>
                <input
                  ref={ninaRef}
                  value={ninaInput}
                  onChange={(e) => setNinaInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleNinaRewrite(); }}
                  placeholder={voiceModeActive ? "Sag Nina, was du \u00E4ndern m\u00F6chtest oder was fehlt" : "Text anpassen"}
                  disabled={rewriting}
                  style={{
                    flex: 1, border: "none", background: "none", outline: "none",
                    color: "rgba(255,255,255,0.82)", fontSize: "14px", fontWeight: 500,
                    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif",
                    minWidth: 0,
                  }}
                />
                {/* Anpassen button — fades based on state, never unmounts during transitions */}
                <button
                  type="button"
                  onClick={handleNinaRewrite}
                  tabIndex={ninaInput.trim() && !rewriting && !voiceModeActive ? 0 : -1}
                  aria-hidden={!(ninaInput.trim() && !rewriting && !voiceModeActive)}
                  style={{
                    border: "1px solid rgba(255,255,255,0.08)", borderRadius: "9px", padding: "6px 14px",
                    background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.55)",
                    cursor: "pointer", fontSize: "12px", fontWeight: 600, flexShrink: 0,
                    opacity: ninaInput.trim() && !rewriting && !voiceModeActive ? 1 : 0,
                    pointerEvents: ninaInput.trim() && !rewriting && !voiceModeActive ? "auto" : "none",
                    width: ninaInput.trim() && !rewriting && !voiceModeActive ? "auto" : 0,
                    paddingLeft: ninaInput.trim() && !rewriting && !voiceModeActive ? "14px" : 0,
                    paddingRight: ninaInput.trim() && !rewriting && !voiceModeActive ? "14px" : 0,
                    marginLeft: ninaInput.trim() && !rewriting && !voiceModeActive ? 0 : "-8px",
                    overflow: "hidden", whiteSpace: "nowrap",
                    transition: "opacity 0.7s cubic-bezier(0.76,0,0.24,1), width 0.9s cubic-bezier(0.76,0,0.24,1), padding 0.9s cubic-bezier(0.76,0,0.24,1), margin 0.9s cubic-bezier(0.76,0,0.24,1)",
                  }}
                >
                  Anpassen
                </button>
                {rewriting && (
                  <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.40)", fontWeight: 600, flexShrink: 0 }}>Nina schreibt&hellip;</div>
                )}
                {rewriteHint && !rewriting && !voiceModeActive && (
                  <div style={{ fontSize: "12px", color: rewriteHint.includes("Fehler") ? "rgba(255,160,140,0.75)" : "rgba(140,220,170,0.65)", fontWeight: 600, flexShrink: 0 }}>{rewriteHint}</div>
                )}
                {/* X button — always rendered, fades in/out smoothly, no mount/unmount */}
                <button
                  type="button"
                  onClick={exitVoiceMode}
                  title="Sprachmodus beenden"
                  tabIndex={voiceModeActive && !rewriting ? 0 : -1}
                  aria-hidden={!(voiceModeActive && !rewriting)}
                  style={{
                    border: "none", background: "none", color: "rgba(255,255,255,0.55)",
                    cursor: "pointer", padding: "2px 4px", borderRadius: "4px",
                    fontSize: "14px", lineHeight: 1, flexShrink: 0,
                    display: "inline-flex", alignItems: "center", justifyContent: "center",
                    opacity: voiceModeActive && !rewriting ? 1 : 0,
                    pointerEvents: voiceModeActive && !rewriting ? "auto" : "none",
                    width: voiceModeActive && !rewriting ? "auto" : 0,
                    marginLeft: voiceModeActive && !rewriting ? 0 : "-8px",
                    transform: voiceModeActive && !rewriting ? "scale(1) translateX(0)" : "scale(0.88) translateX(-4px)",
                    transition: "opacity 0.7s cubic-bezier(0.76,0,0.24,1) 0.35s, transform 0.75s cubic-bezier(0.76,0,0.24,1) 0.35s, width 0.9s cubic-bezier(0.76,0,0.24,1), margin 0.9s cubic-bezier(0.76,0,0.24,1)",
                  }}
                >
                  &#10005;
                </button>
              </div>
            </div>

            {ss === "failed" && (
              <div style={{ fontSize: "12px", color: "rgba(255,160,140,0.70)", paddingLeft: "60px" }}>Fehlgeschlagen. Erneut versuchen.</div>
            )}
          </div>

          {/* RIGHT — Send button, aligned to documents column */}
          <div style={{ padding: "22px 26px 26px", display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
            <button type="button" onClick={handleSend} disabled={!ok || ss === "sending"} style={{
              border: "none", borderRadius: "14px", padding: "14px 0", width: "100%",
              background: ok ? "linear-gradient(135deg, rgba(121,154,255,0.96), rgba(75,109,241,0.82))" : "rgba(255,255,255,0.04)",
              color: ok ? "white" : "rgba(255,255,255,0.22)", cursor: ok ? "pointer" : "default",
              fontSize: "14px", fontWeight: 700, textAlign: "center",
              boxShadow: ok ? "0 10px 28px rgba(60,94,220,0.24), inset 0 1px 0 rgba(255,255,255,0.08)" : "none",
              transition: "all 0.3s ease",
            }}>
              {ss === "sending" ? "Sendet..." : "Bewerbung abschicken"}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

const ov: React.CSSProperties = { position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(2,4,10,0.78)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" };
const card: React.CSSProperties = { width: "1120px", maxHeight: "96vh", minHeight: "800px", borderRadius: "22px", overflow: "hidden", border: "1px solid rgba(65,90,165,0.22)", background: "linear-gradient(180deg, rgba(10,16,32,0.97), rgba(8,12,24,0.98))", boxShadow: "0 50px 150px rgba(0,0,0,0.60), 0 0 80px rgba(40,65,170,0.10), 0 0 1px rgba(70,100,190,0.25), inset 0 1px 0 rgba(255,255,255,0.035)", display: "flex", flexDirection: "column", transition: "opacity 0.45s ease, transform 0.45s cubic-bezier(0.33,1,0.68,1)" };
const cHid: React.CSSProperties = { opacity: 0, transform: "scale(0.94) translateY(24px)" };
const cVis: React.CSSProperties = { opacity: 1, transform: "scale(1) translateY(0)" };
const fR: React.CSSProperties = { display: "grid", gridTemplateColumns: "60px 1fr", alignItems: "center" };
const fL: React.CSSProperties = { fontSize: "12px", color: "rgba(255,255,255,0.35)", fontWeight: 600 };
const fI: React.CSSProperties = { border: "none", borderBottom: "1px solid rgba(70,100,180,0.15)", background: "none", color: "rgba(255,255,255,0.88)", fontSize: "14px", fontWeight: 500, padding: "10px 4px", outline: "none", fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif" };
const bA: React.CSSProperties = { width: "100%", flex: 1, minHeight: "160px", resize: "none", border: "none", background: "none", color: "rgba(255,255,255,0.82)", padding: "8px 0 16px", outline: "none", fontSize: "14px", lineHeight: 1.7, fontWeight: 500, fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif", overflow: "auto", scrollBehavior: "smooth", overscrollBehavior: "contain" };
