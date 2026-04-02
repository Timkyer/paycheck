import React from "react";

export default function VoiceEntryButton({
onClick,
}: {
onClick: () => void;
}) {
return (
<button
type="button"
onClick={onClick}
style={{
display: "inline-flex",
alignItems: "center",
gap: "10px",
padding: "14px 18px",
borderRadius: "999px",
border: "1px solid rgba(143,176,255,0.16)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.02))",
color: "rgba(255,255,255,0.94)",
fontSize: "15px",
fontWeight: 700,
cursor: "pointer",
boxShadow: "0 10px 24px rgba(0,0,0,0.14)",
whiteSpace: "nowrap",
}}
>
<span
style={{
width: "10px",
height: "10px",
borderRadius: "50%",
background: "#dbe8ff",
boxShadow: "0 0 14px rgba(219,232,255,0.9)",
}}
/>
Mit Nova sprechen
</button>
);
}
