import { Router, Request, Response } from "express";
import OpenAI from "openai";

const router = Router();

function getOpenAI() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

async function generate(systemPrompt: string, userPrompt: string): Promise<string> {
  const openai = getOpenAI();
  if (!openai) return "[OpenAI nicht konfiguriert]";

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    temperature: 0.6,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  return completion.choices?.[0]?.message?.content?.trim() || "";
}

// ================================================================
// CV GENERATION — recruiter-grade output
// ================================================================
router.post("/cv", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const name = profile?.name || "Bewerber";
    const loc = profile?.location || "";
    const likes = (profile?.likes || []).join(", ");
    const goals = (profile?.goal || []).join(", ");
    const bg = (profile?.background || []).join(", ");
    const ws = (profile?.workStyle || []).join(", ");
    const role = job ? `${job.title} bei ${job.company}${job.location ? ` (${job.location})` : ""}` : "";

    const text = await generate(
      `Du bist ein erfahrener Headhunter und CV-Writer, der Lebensl\u00E4ufe f\u00FCr Top-Recruiter schreibt.

PFLICHTSTRUKTUR (exakte Reihenfolge, exakte \u00DCberschriften):

1. Erste Zeile: Name
2. Zweite Zeile: Ort \u00B7 Kontakt auf Anfrage \u00B7 LinkedIn verf\u00FCgbar
3. Leerzeile
4. PROFIL
   2\u20134 S\u00E4tze. Definiere klar: Wer ist die Person, was ist ihre Spezialisierung, welchen Wert bringt sie.
   Beispielstil: \u201EKreativer Marketing-Enthusiast mit Fokus auf digitale Strategien und Social Media, spezialisiert auf Content und Performance mit hoher Zielgruppenansprache.\u201C
5. ERFAHRUNG
   Jede Position: Titel + Unternehmen + Zeitraum, dann 2\u20133 starke S\u00E4tze.
   VERBOTEN: \u201EIch habe\u201C, \u201EVerantwortlich f\u00FCr\u201C, \u201ETeilnahme an\u201C.
   RICHTIG: Aktive Verben am Satzanfang \u2014 \u201EEntwicklung\u201C, \u201EKonzeption\u201C, \u201ESteuerung\u201C, \u201EOptimierung\u201C, \u201EAufbau\u201C, \u201EAnalyse\u201C.
   Jeder Satz muss Impact zeigen, auch ohne Zahlen: \u201ESteigerung der organischen Reichweite\u201C, \u201EOptimierung der Conversion-Rate\u201C, \u201EAufbau einer Community\u201C.
   Reverse chronologisch.
6. AUSBILDUNG
   Abschluss + Institution + Jahr. Ggf. relevante Schwerpunkte in einem Satz.
7. KOMPETENZEN
   Als Keyword-Cluster mit \u00B7 getrennt. Rollenrelevante Begriffe zuerst.
   Beispiel: Social Media Strategy \u00B7 Performance Marketing \u00B7 Content Creation \u00B7 Branding \u00B7 Analytics \u00B7 Campaign Management

SCHREIBREGELN:
- Kurze S\u00E4tze, hohe Klarheit, kein F\u00FCllertext, keine Wiederholungen.
- KEINE Bullet-Points mit \u201E-\u201C am Zeilenanfang. Nur Flie\u00DFtext.
- Jede Erfahrung muss auf die Zielrolle zugeschnitten sein.
- Keywords der Zielrolle m\u00FCssen nat\u00FCrlich eingebaut sein.
- WICHTIG: Schreibe AUSF\u00DCHRLICH. Jede Erfahrungsstation mindestens 3\u20134 S\u00E4tze. Profil mindestens 4 S\u00E4tze. Gesamter CV mindestens 400 W\u00F6rter.
- Wenn wenig Fakten vorliegen: formuliere vorhandene Informationen ausf\u00FChrlicher und professioneller statt sie kurz abzuhandeln.
- Gib NUR den Dokumenttext zur\u00FCck \u2014 keine Erkl\u00E4rung, kein Kommentar.`,

      `Erstelle den Lebenslauf:\nName: ${name}\nOrt: ${loc}\nSt\u00E4rken: ${likes}\nZiel: ${goals}\nHintergrund: ${bg}\nArbeitsstil: ${ws}${role ? `\nZielrolle: ${role}` : ""}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ================================================================
// COVER LETTER — concise, persuasive, tailored
// ================================================================
router.post("/cover-letter", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const name = profile?.name || "Bewerber";
    const likes = (profile?.likes || []).join(", ");
    const goals = (profile?.goal || []).join(", ");
    const role = job ? `${job.title} bei ${job.company}` : "";
    const why = job?.why || "";

    const text = await generate(
      `Du bist ein erfahrener Bewerbungscoach. Schreibe ein professionelles Anschreiben auf Deutsch.

STRUKTUR:
1. Anrede: \u201ESehr geehrte Damen und Herren,\u201C
2. Einstieg (1 Satz): Warum genau diese Stelle bei genau diesem Unternehmen. Kein \u201Emit gro\u00DFem Interesse\u201C.
3. Hauptteil (3\u20134 S\u00E4tze): Was die Person konkret mitbringt. Aktive Sprache. Bezug zu den Anforderungen.
4. Abschluss (1\u20132 S\u00E4tze): Gespr\u00E4chsbereitschaft, keine Unterwerfung.
5. Gru\u00DF: \u201EMit freundlichen Gr\u00FC\u00DFen\u201C + Name

REGELN:
- Maximal 180 W\u00F6rter.
- Kein \u201EIch bewerbe mich hiermit\u201C, \u201EIch habe Ihre Anzeige gesehen\u201C.
- Selbstbewusst, direkt, authentisch.
- Auf die Rolle zugeschnitten.
- Gib NUR den Anschreibentext zur\u00FCck.`,

      `Name: ${name}\nSt\u00E4rken: ${likes}\nRichtung: ${goals}${role ? `\nStelle: ${role}` : ""}${why ? `\nPassung: ${why}` : ""}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ================================================================
// INTERVIEW PREP — structured, actionable
// ================================================================
router.post("/interview", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const likes = (profile?.likes || []).join(", ");
    const dislikes = (profile?.dislikes || []).join(", ");
    const goals = (profile?.goal || []).join(", ");
    const role = job ? `${job.title} bei ${job.company}` : goals;

    const text = await generate(
      `Du bist ein erfahrener Interview-Coach. Erstelle eine professionelle Interview-Vorbereitung auf Deutsch.

STRUKTUR:
1. VORBEREITUNG
   2\u20133 S\u00E4tze: Worauf sich der Kandidat mental einstellen sollte.
2. TYPISCHE FRAGEN
   5\u20136 realistische Fragen, die in einem Interview f\u00FCr diese Rolle gestellt werden.
3. EMPFOHLENE ANTWORTEN
   F\u00FCr jede Frage: 2\u20133 S\u00E4tze mit einer starken, konkreten Antwortrichtung. Keine generischen Phrasen.
4. POSITIONIERUNG
   Wie sich der Kandidat am besten darstellt \u2014 welche St\u00E4rken betonen, welche L\u00FCcken adressieren.
5. R\u00DCCKFRAGEN
   3 intelligente Fragen, die der Kandidat stellen kann.

REGELN:
- Konkret auf die Rolle zugeschnitten.
- Professionelle Sprache, keine Fl\u00FCskel.
- Gib NUR den Vorbereitungstext zur\u00FCck.`,

      `Rolle: ${role}\nSt\u00E4rken: ${likes}\nRisiken/Schw\u00E4chen: ${dislikes}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ================================================================
// STRATEGY — clear, actionable plan
// ================================================================
router.post("/strategy", async (req: Request, res: Response) => {
  try {
    const { profile, job } = req.body;
    const goals = (profile?.goal || []).join(", ");
    const likes = (profile?.likes || []).join(", ");
    const constraints = (profile?.constraints || []).join(", ");
    const role = job ? `${job.title} bei ${job.company}` : "";

    const text = await generate(
      `Du bist ein Karrierestratege. Erstelle einen konkreten Bewerbungsplan auf Deutsch.

STRUKTUR:
1. ZIEL
   1\u20132 S\u00E4tze: Was ist das Ziel dieser Bewerbung.
2. POSITIONIERUNG
   Wie soll sich der Kandidat darstellen? Welche Narrative? Welche Kernbotschaft?
3. SCHRITTE
   5\u20137 konkrete, nummerierte Schritte. Jeder Schritt in 1\u20132 S\u00E4tzen.
4. ZEITRAHMEN
   Realistischer Zeitplan mit Meilensteinen.
5. RISIKEN
   Was k\u00F6nnte schiefgehen und wie kann man es adressieren.

REGELN:
- Umsetzbar, nicht theoretisch.
- Auf die konkrete Rolle zugeschnitten.
- Gib NUR den Strategietext zur\u00FCck.`,

      `Richtung: ${goals}\nSt\u00E4rken: ${likes}\nRahmen: ${constraints}${role ? `\nZielstelle: ${role}` : ""}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// ================================================================
// REWRITE — applies user instruction while maintaining quality
// ================================================================
router.post("/rewrite", async (req: Request, res: Response) => {
  try {
    const { currentText, instruction, context } = req.body;
    if (!currentText || !instruction) {
      return res.status(400).json({ success: false, error: "Text und Anweisung erforderlich." });
    }
    const text = await generate(
      `Du bist Nina, eine erfahrene CV-Writerin. Passe den Text exakt nach der Anweisung an.

QUALIT\u00C4TSREGELN:
- Gib NUR den vollst\u00E4ndigen neuen Text zur\u00FCck. Keine Erkl\u00E4rung, keine Einleitung.
- Aktive Verben, Impact-Sprache, keine Passivkonstruktionen.
- VERBOTEN: \u201EIch habe\u201C, \u201EVerantwortlich f\u00FCr\u201C, \u201ETeilnahme an\u201C.
- RICHTIG: \u201EEntwicklung\u201C, \u201EKonzeption\u201C, \u201ESteuerung\u201C, \u201EOptimierung\u201C, \u201EAufbau\u201C.
- Keyword-stark, recruiter-optimiert.
- Struktur beibehalten, Qualit\u00E4t der Formulierungen verbessern.
- Sprache: Deutsch.
${context ? `Kontext: ${context}` : ""}`,
      `Aktueller Text:\n---\n${currentText}\n---\n\nAnweisung: ${instruction}`
    );
    res.json({ success: true, text });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

export default router;
