import Navbar from "../components/layout/Navbar";

export default function PrivacyPage() {
  return (
    <div style={page}>
      <Navbar />
      <main style={main}>
        <div style={card}>
          <div style={eyebrow}>DATENSCHUTZ</div>
          <h1 style={title}>Datenschutzzentrum</h1>
          <p style={text}>
            Hier findest du sp{"ä"}ter alle Informationen zu Datenschutz, Datenverarbeitung und deiner Privatsph{"ä"}re.
          </p>
          <p style={text}>
            Paycheck nimmt den Schutz deiner Daten ernst. Wir arbeiten aktuell an einer vollst{"ä"}ndigen Datenschutzerkl{"ä"}rung und einem transparenten {"Ü"}berblick {"ü"}ber die verwendeten Dienste.
          </p>
        </div>
      </main>
    </div>
  );
}

const page: React.CSSProperties = {
  minHeight: "100vh",
  background: "#050810",
  color: "white",
};

const main: React.CSSProperties = {
  maxWidth: "680px",
  margin: "0 auto",
  padding: "60px 24px",
};

const card: React.CSSProperties = {
  borderRadius: "24px",
  padding: "40px 36px",
  border: "1px solid rgba(255,255,255,0.07)",
  background: "linear-gradient(180deg, rgba(12,18,35,0.45), rgba(8,12,24,0.35))",
  boxShadow: "0 20px 60px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.03)",
};

const eyebrow: React.CSSProperties = {
  fontSize: "10px",
  fontWeight: 700,
  letterSpacing: "0.10em",
  color: "rgba(140,170,240,0.55)",
  marginBottom: "12px",
};

const title: React.CSSProperties = {
  fontSize: "28px",
  fontWeight: 700,
  letterSpacing: "-0.03em",
  color: "rgba(240,245,255,0.96)",
  margin: "0 0 20px",
};

const text: React.CSSProperties = {
  fontSize: "15px",
  lineHeight: 1.7,
  color: "rgba(255,255,255,0.55)",
  margin: "0 0 14px",
};
