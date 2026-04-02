import React from "react";

type ModernFitRingProps = {
  value: number;
};

export default function ModernFitRing({ value }: ModernFitRingProps) {
  const safeValue = Math.max(0, Math.min(100, value));
  const angle = safeValue * 3.6;

  return (
    <div style={wrap}>
      <div
        style={{
          ...outer,
          background: `conic-gradient(
            rgba(168,208,255,0.98) 0deg,
            rgba(126,167,255,0.95) ${angle}deg,
            rgba(255,255,255,0.07) ${angle}deg,
            rgba(255,255,255,0.07) 360deg
          )`,
        }}
      >
        <div style={innerGlow} />
        <div style={inner}>
          <div style={valueStyle}>{safeValue}%</div>
          <div style={label}>Fit</div>
        </div>
      </div>
    </div>
  );
}

const wrap: React.CSSProperties = {
  display: "grid",
  placeItems: "center",
  width: "132px",
  height: "132px",
};

const outer: React.CSSProperties = {
  position: "relative",
  width: "132px",
  height: "132px",
  borderRadius: "50%",
  display: "grid",
  placeItems: "center",
  boxShadow:
    "0 0 26px rgba(96,140,255,0.18), inset 0 0 0 1px rgba(255,255,255,0.06)",
};

const innerGlow: React.CSSProperties = {
  position: "absolute",
  width: "100px",
  height: "100px",
  borderRadius: "50%",
  background:
    "radial-gradient(circle, rgba(98,138,255,0.18), rgba(98,138,255,0.05) 58%, transparent 76%)",
  filter: "blur(8px)",
};

const inner: React.CSSProperties = {
  position: "relative",
  zIndex: 2,
  width: "94px",
  height: "94px",
  borderRadius: "50%",
  background:
    "radial-gradient(circle at 50% 35%, rgba(15,20,35,0.98), rgba(7,10,18,1))",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)",
};

const valueStyle: React.CSSProperties = {
  color: "white",
  fontSize: "28px",
  fontWeight: 800,
  letterSpacing: "-0.04em",
  lineHeight: 1,
};

const label: React.CSSProperties = {
  marginTop: "6px",
  color: "rgba(255,255,255,0.46)",
  fontSize: "11px",
  letterSpacing: "0.10em",
  textTransform: "uppercase",
};