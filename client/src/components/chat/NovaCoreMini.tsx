import React from "react";

export default function NovaCoreMini() {
  return (
    <div style={wrap}>
      <div style={glow} />
      <div style={ringA} />
      <div style={ringB} />
      <div style={ringC} />
      <div style={arcA} />
      <div style={arcB} />
      <div style={core} />
    </div>
  );
}

const wrap: React.CSSProperties = {
  position: "relative",
  width: "100%",
  height: "100%",
  display: "grid",
  placeItems: "center",
};

const glow: React.CSSProperties = {
  position: "absolute",
  width: "140%",
  height: "140%",
  borderRadius: "50%",
  background:
    "radial-gradient(circle, rgba(88,126,255,0.22), rgba(88,126,255,0.07) 42%, transparent 72%)",
  filter: "blur(8px)",
  animation: "novaGlowPulse 4.8s ease-in-out infinite",
};

const ringA: React.CSSProperties = {
  position: "absolute",
  width: "100%",
  height: "100%",
  borderRadius: "50%",
  border: "1px solid rgba(145,178,255,0.16)",
  animation: "novaRingPulse 4.8s ease-in-out infinite",
};

const ringB: React.CSSProperties = {
  position: "absolute",
  width: "74%",
  height: "74%",
  borderRadius: "50%",
  border: "1px solid rgba(145,178,255,0.11)",
  animation: "novaRingPulse 4.8s ease-in-out infinite",
  animationDelay: "0.45s",
};

const ringC: React.CSSProperties = {
  position: "absolute",
  width: "50%",
  height: "50%",
  borderRadius: "50%",
  border: "1px solid rgba(145,178,255,0.09)",
  animation: "novaRingPulse 4.8s ease-in-out infinite",
  animationDelay: "0.9s",
};

const arcA: React.CSSProperties = {
  position: "absolute",
  width: "112%",
  height: "112%",
  borderRadius: "50%",
  borderTop: "1px solid rgba(124,164,255,0.18)",
  borderLeft: "1px solid rgba(124,164,255,0.04)",
  borderRight: "1px solid transparent",
  borderBottom: "1px solid transparent",
  transform: "rotate(18deg)",
  animation: "orbitSpin 14s linear infinite",
};

const arcB: React.CSSProperties = {
  position: "absolute",
  width: "82%",
  height: "82%",
  borderRadius: "50%",
  borderRight: "1px solid rgba(175,206,255,0.16)",
  borderBottom: "1px solid rgba(175,206,255,0.05)",
  borderTop: "1px solid transparent",
  borderLeft: "1px solid transparent",
  transform: "rotate(-28deg)",
  animation: "orbitSpinReverse 10s linear infinite",
};

const core: React.CSSProperties = {
  position: "relative",
  zIndex: 2,
  width: "22%",
  height: "22%",
  minWidth: "10px",
  minHeight: "10px",
  borderRadius: "50%",
  background:
    "radial-gradient(circle at 30% 30%, #ffffff, #d7e6ff 34%, #8cb0ff 68%, #4a70ff 100%)",
  boxShadow:
    "0 0 24px rgba(111,156,255,0.62), 0 0 44px rgba(111,156,255,0.22)",
  animation: "novaCoreFloat 5s ease-in-out infinite",
};