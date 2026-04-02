import React from "react";

export default function ModernFitRing({ value }: { value: number }) {
const safeValue = Math.max(0, Math.min(100, value));
const angle = safeValue * 3.6;

return (
<div
style={{
width: "132px",
height: "132px",
borderRadius: "50%",
display: "grid",
placeItems: "center",
background: `conic-gradient(
rgba(201,227,255,0.98) 0deg,
rgba(129,174,255,0.98) ${Math.max(angle - 12, 0)}deg,
rgba(95,138,255,0.98) ${angle}deg,
rgba(255,255,255,0.07) ${angle}deg,
rgba(255,255,255,0.04) 360deg
)`,
boxShadow:
"0 0 34px rgba(88,126,255,0.22), inset 0 0 20px rgba(255,255,255,0.02)",
position: "relative",
}}
>
<div
style={{
position: "absolute",
width: "150px",
height: "150px",
borderRadius: "50%",
background:
"radial-gradient(circle, rgba(83,126,255,0.16), transparent 70%)",
filter: "blur(14px)",
pointerEvents: "none",
}}
/>

<div
style={{
width: "94px",
height: "94px",
borderRadius: "50%",
background:
"linear-gradient(180deg, rgba(8,12,24,0.96), rgba(5,8,16,0.98))",
border: "1px solid rgba(255,255,255,0.06)",
display: "flex",
flexDirection: "column",
alignItems: "center",
justifyContent: "center",
boxShadow:
"inset 0 1px 0 rgba(255,255,255,0.04), 0 0 24px rgba(0,0,0,0.22)",
position: "relative",
zIndex: 2,
}}
>
<div
style={{
color: "white",
fontSize: "30px",
fontWeight: 700,
letterSpacing: "-0.04em",
lineHeight: 1,
}}
>
{safeValue}%
</div>

<div
style={{
marginTop: "6px",
color: "rgba(255,255,255,0.5)",
fontSize: "12px",
letterSpacing: "0.08em",
textTransform: "uppercase",
}}
>
Fit
</div>
</div>
</div>
);
}
