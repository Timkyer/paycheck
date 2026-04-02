import AnalysisPanel from "./AnalysisPanel";

function MessageBubble({
  text,
  isUser = false,
}: {
  text: string;
  isUser?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: isUser ? "flex-end" : "flex-start",
      }}
    >
      <div
        style={{
          maxWidth: "760px",
          padding: "14px 16px",
          borderRadius: "20px",
          background: isUser ? "#ff8a3d" : "rgba(255,255,255,0.05)",
          color: "white",
          border: isUser ? "none" : "1px solid rgba(255,255,255,0.08)",
          lineHeight: 1.6,
          fontSize: "15px",
        }}
      >
        {text}
      </div>
    </div>
  );
}

function ChatInput() {
  return (
    <div
      style={{
        borderTop: "1px solid rgba(255,255,255,0.08)",
        padding: "18px 22px",
        background: "#0f1319",
      }}
    >
      <div
        style={{
          maxWidth: "900px",
          margin: "0 auto",
          display: "flex",
          gap: "12px",
        }}
      >
        <textarea
          placeholder="Schreib Nova, welchen Job du suchst, was du schon gemacht hast oder was du brauchst..."
          rows={1}
          style={{
            flex: 1,
            minHeight: "58px",
            resize: "none",
            borderRadius: "18px",
            border: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(255,255,255,0.04)",
            color: "white",
            padding: "16px",
            outline: "none",
          }}
        />
        <button
          style={{
            border: "none",
            background: "#ff8a3d",
            color: "white",
            borderRadius: "18px",
            padding: "0 22px",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Senden
        </button>
      </div>
    </div>
  );
}

export default function ChatLayout() {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 360px",
        minHeight: "calc(100vh - 72px)",
        background: "#0a0d12",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        <div
          style={{
            padding: "16px 24px",
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            color: "rgba(255,255,255,0.45)",
            fontSize: "14px",
          }}
        >
          Nova baut dein Profil live aus dem Gespräch auf.
        </div>

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "24px",
          }}
        >
          <div
            style={{
              maxWidth: "900px",
              margin: "0 auto",
              display: "grid",
              gap: "16px",
            }}
          >
            <MessageBubble text="Hi, ich bin Nova. Ich helfe dir jetzt, dein Profil aufzubauen und deinen Traumjob zu finden. Was ist dein Zieljob?" />
            <MessageBubble
              text="Ich suche etwas im Vertrieb oder Business Development, am besten modern und mit Entwicklungsmöglichkeiten."
              isUser
            />
            <MessageBubble text="Stark. Dann schauen wir jetzt als Nächstes auf deine Erfahrung. Hast du schon in Vertrieb, Kundenkontakt oder einem ähnlichen Bereich gearbeitet?" />
          </div>
        </div>

        <ChatInput />
      </div>

      <AnalysisPanel />
    </div>
  );
}