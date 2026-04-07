import Navbar from "../components/layout/Navbar";

export default function HelpPage() {
  return (
    <div style={page}>
      <Navbar />
      <main style={main}>
        <div style={card}>
          <div style={eyebrow}>SUPPORT</div>
          <h1 style={title}>Hilfe</h1>
          <p style={text}>
            Hier findest du sp{"ä"}ter Unterst{"ü"}tzung, Antworten auf h{"ä"}ufige Fragen und Kontaktm{"ö"}glichkeiten.
          </p>
          <p style={text}>
            Falls du jetzt Hilfe brauchst, schreib uns an{" "}
            <span style={link}>support@paycheck.ai</span>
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

const link: React.CSSProperties = {
  color: "rgba(140,170,240,0.85)",
};
