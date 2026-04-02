export default function CoreHeader() {
  return (
    <header
      style={{
        height: "72px",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 24px",
        background: "rgba(10,13,18,0.85)",
        backdropFilter: "blur(10px)",
        position: "sticky",
        top: 0,
        zIndex: 20,
      }}
    >
      <div>
        <div
          style={{
            fontSize: "12px",
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: "#ff8a3d",
            marginBottom: "4px",
          }}
        >
          Novara Core
        </div>
        <div style={{ fontSize: "22px", fontWeight: 700, color: "white" }}>
          Nova Career Intelligence
        </div>
      </div>

      <div style={{ minWidth: "220px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "13px",
            color: "rgba(255,255,255,0.75)",
            marginBottom: "8px",
          }}
        >
          <span>Bewerbungsbereit</span>
          <span>18%</span>
        </div>

        <div
          style={{
            height: "8px",
            width: "100%",
            background: "rgba(255,255,255,0.08)",
            borderRadius: "999px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: "18%",
              height: "100%",
              background: "#ff8a3d",
              borderRadius: "999px",
            }}
          />
        </div>
      </div>
    </header>
  );
}