import React from "react";

type VoiceEntryButtonProps = {
  onClick?: () => void;
  label?: string;
};

export default function VoiceEntryButton({
  onClick,
  label = "Mit Nova sprechen",
}: VoiceEntryButtonProps) {
  return (
    <button type="button" onClick={onClick} style={button}>
      <span style={dot} />
      {label}
    </button>
  );
}

const button: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  border: "1px solid rgba(138,168,255,0.18)",
  borderRadius: "999px",
  padding: "12px 16px",
  background: "rgba(255,255,255,0.03)",
  color: "white",
  cursor: "pointer",
  fontSize: "13px",
  fontWeight: 700,
  letterSpacing: "-0.01em",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const dot: React.CSSProperties = {
  width: "8px",
  height: "8px",
  borderRadius: "50%",
  background: "#dce8ff",
  boxShadow: "0 0 10px rgba(220,232,255,0.9)",
};