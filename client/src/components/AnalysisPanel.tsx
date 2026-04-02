function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        borderRadius: "20px",
        padding: "16px",
      }}
    >
      <div
        style={{
          fontSize: "14px",
          fontWeight: 600,
          color: "white",
          marginBottom: "12px",
        }}
      >
        {title}
      </div>
      <div style={{ fontSize: "14px", color: "rgba(255,255,255,0.72)" }}>
        {children}
      </div>
    </div>
  );
}

function Tag({ text }: { text: string }) {
  return (
    <span
      style={{
        padding: "8px 12px",
        borderRadius: "999px",
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(255,255,255,0.04)",
        fontSize: "12px",
        color: "rgba(255,255,255,0.85)",
      }}
    >
      {text}
    </span>
  );
}

export default function AnalysisPanel() {
  return (
    <aside
      style={{
        width: "360px",
        borderLeft: "1px solid rgba(255,255,255,0.08)",
        background: "#0c1016",
        padding: "20px",
        overflowY: "auto",
      }}
    >
      <div style={{ marginBottom: "18px" }}>
        <div
          style={{
            fontSize: "12px",
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: "#ff8a3d",
            marginBottom: "6px",
          }}
        >
          Live Analyse
        </div>
        <h2 style={{ margin: 0, color: "white", fontSize: "20px" }}>
          Kandidatenprofil
        </h2>
      </div>

      <div style={{ display: "grid", gap: "14px" }}>
        <Card title="Berufsziel">
          <div>Noch nicht erkannt</div>
          <div style={{ marginTop: "8px", color: "rgba(255,255,255,0.45)" }}>
            Branche: offen
          </div>
        </Card>

        <Card title="Skills">
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <Tag text="Kommunikation" />
            <Tag text="Vertrieb" />
            <Tag text="CRM" />
          </div>
        </Card>

        <Card title="Erfahrung">
          <div>Jahre: offen</div>
          <div style={{ marginTop: "8px" }}>Aktuell: offen</div>
        </Card>

        <Card title="Stärken">
          <div style={{ display: "grid", gap: "8px" }}>
            <div>• Lernbereit</div>
            <div>• Motiviert</div>
            <div>• Zielorientiert</div>
          </div>
        </Card>

        <Card title="Nächste beste Fragen">
          <div style={{ display: "grid", gap: "10px" }}>
            <div
              style={{
                borderRadius: "14px",
                background: "rgba(255,255,255,0.04)",
                padding: "12px",
              }}
            >
              Was ist dein Zieljob?
            </div>
            <div
              style={{
                borderRadius: "14px",
                background: "rgba(255,255,255,0.04)",
                padding: "12px",
              }}
            >
              Hast du schon Berufserfahrung?
            </div>
          </div>
        </Card>
      </div>
    </aside>
  );
}