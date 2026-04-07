import { useEffect, useState, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
const navigate = useNavigate();
const location = useLocation();
const { user, logout } = useAuth();

// Profile dropdown state
const [profileOpen, setProfileOpen] = useState(false);
const dropdownRef = useRef<HTMLDivElement>(null);

const closeDropdown = useCallback(() => setProfileOpen(false), []);

useEffect(() => {
  if (!profileOpen) return;
  function handleClick(e: MouseEvent) {
    if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) closeDropdown();
  }
  function handleKey(e: KeyboardEvent) {
    if (e.key === "Escape") closeDropdown();
  }
  document.addEventListener("mousedown", handleClick);
  document.addEventListener("keydown", handleKey);
  return () => {
    document.removeEventListener("mousedown", handleClick);
    document.removeEventListener("keydown", handleKey);
  };
}, [profileOpen, closeDropdown]);

const pathname = location.pathname;
const isLoggedIn = !!user;

const isNovaActive =
pathname === "/chat" ||
pathname === "/nova" ||
pathname === "/nova-hub" ||
pathname === "/app";

const isDetailsActive = pathname === "/job-detail";
const isApplicationActive = pathname === "/application-hub";

const hasSeenDetails =
localStorage.getItem("novara_has_seen_details") === "true";

const hasSeenApplication =
localStorage.getItem("novara_has_seen_application") === "true";

useEffect(() => {
if (!isLoggedIn) return;

if (pathname === "/job-detail") {
localStorage.setItem("novara_has_seen_details", "true");
}

if (pathname === "/application-hub") {
localStorage.setItem("novara_has_seen_application", "true");
}
}, [pathname, isLoggedIn]);

return (
<header style={wrap}>
<div style={bar}>
<button
type="button"
onClick={() => navigate("/landing")}
style={brandButton}
>
<div style={brandCoreWrap}>
<div style={brandCoreGlow} />
<div style={brandRingA} />
<div style={brandRingB} />
<div style={brandDot} />
</div>

<div style={brandTextWrap}>
<div style={brandTitle}>Paycheck</div>
<div style={brandSub}>powered by Nina</div>
</div>
</button>

<div style={centerZone}>
<div style={centerNav}>
{isLoggedIn && (
<button
type="button"
onClick={() => navigate("/job-detail")}
style={isDetailsActive ? navItemActive : navItemIdle}
>
Details
</button>
)}

{isLoggedIn && (
<button
type="button"
onClick={() => navigate("/nina")}
style={isNovaActive ? navItemActive : navItemIdle}
>
Nina Hub
</button>
)}

{isLoggedIn && (
<button
type="button"
onClick={() => navigate("/application-hub")}
style={isApplicationActive ? navItemActive : navItemIdle}
>
Application
</button>
)}
</div>
</div>

<div style={rightZone}>
{user?.isPremium ? (
<button type="button" onClick={() => navigate("/premium")} style={premiumPillActive}>
Premium
</button>
) : (
<button
type="button"
onClick={() => navigate("/premium")}
style={premiumPill}
>
Premium
</button>
)}

<div ref={dropdownRef} style={{ position: "relative" }}>
  <button
    type="button"
    onClick={() => setProfileOpen((p) => !p)}
    style={softTopButton}
  >
    Profil
  </button>

  {profileOpen && (
    <div style={dropdownMenu}>
      {/* User identity — full name first, email below */}
      <div style={dropdownIdentity}>
        <div style={dropdownName}>
          {user?.firstName && user?.lastName
            ? `${user.firstName} ${user.lastName}`
            : user?.firstName || user?.email || "Mein Konto"}
        </div>
        {user?.email && (
          <div style={dropdownEmail}>{user.email}</div>
        )}
      </div>
      <div style={dropdownDivider} />
      {([
        { label: "Profil", path: "/profile" },
        { label: "Kontoeinstellungen", path: "/settings" },
        { label: "Hilfe", path: "/help" },
        { label: "Datenschutzzentrum", path: "/privacy" },
      ]).map((item) => (
        <button
          key={item.label}
          type="button"
          style={dropdownItem}
          onClick={() => { closeDropdown(); navigate(item.path); }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "none"; }}
        >
          {item.label}
        </button>
      ))}
      <div style={dropdownDivider} />
      <button
        type="button"
        style={{ ...dropdownItem, color: "rgba(255,140,130,0.80)" }}
        onClick={() => { closeDropdown(); logout(); navigate("/login"); }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "none"; }}
      >
        Abmelden
      </button>
    </div>
  )}
</div>
</div>
</div>
</header>
);
}

const wrap: React.CSSProperties = {
position: "sticky",
top: 0,
zIndex: 50,
padding: "12px 20px 0",
backdropFilter: "blur(14px)",
WebkitBackdropFilter: "blur(14px)",
};

const bar: React.CSSProperties = {
maxWidth: "1580px",
margin: "0 auto",
minHeight: "68px",
display: "grid",
gridTemplateColumns: "1fr auto 1fr",
alignItems: "center",
gap: "14px",
padding: "14px 20px",
borderRadius: "18px",
border: "1px solid rgba(255,255,255,0.07)",
background:
"linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))",
boxShadow:
"0 12px 40px rgba(0,0,0,0.20), inset 0 1px 0 rgba(255,255,255,0.04)",
};

const brandButton: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "10px",
width: "fit-content",
border: "none",
background: "transparent",
color: "white",
cursor: "pointer",
padding: 0,
justifySelf: "start",
};

const brandCoreWrap: React.CSSProperties = {
position: "relative",
width: "34px",
height: "34px",
display: "grid",
placeItems: "center",
flexShrink: 0,
};

const brandCoreGlow: React.CSSProperties = {
position: "absolute",
width: "58px",
height: "58px",
borderRadius: "50%",
background: "radial-gradient(circle, rgba(88,126,255,0.16), transparent 68%)",
filter: "blur(8px)",
};

const brandRingA: React.CSSProperties = {
position: "absolute",
width: "34px",
height: "34px",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.14)",
};

const brandRingB: React.CSSProperties = {
position: "absolute",
width: "22px",
height: "22px",
borderRadius: "50%",
border: "1px solid rgba(145,178,255,0.10)",
};

const brandDot: React.CSSProperties = {
width: "10px",
height: "10px",
borderRadius: "50%",
background:
"radial-gradient(circle at 30% 30%, #ffffff, #d7e6ff 34%, #8cb0ff 68%, #4a70ff 100%)",
boxShadow: "0 0 16px rgba(111,156,255,0.48)",
position: "relative",
zIndex: 2,
};

const brandTextWrap: React.CSSProperties = {
display: "grid",
gap: "1px",
textAlign: "left",
};

const brandTitle: React.CSSProperties = {
fontSize: "16px",
fontWeight: 700,
letterSpacing: "-0.03em",
lineHeight: 1,
};

const brandSub: React.CSSProperties = {
color: "rgba(255,255,255,0.34)",
fontSize: "10px",
letterSpacing: "0.05em",
lineHeight: 1,
textTransform: "none",
};

const centerZone: React.CSSProperties = {
display: "flex",
justifyContent: "center",
alignItems: "center",
};

const centerNav: React.CSSProperties = {
display: "inline-flex",
alignItems: "center",
gap: "8px",
};

const navItemActive: React.CSSProperties = {
border: "1px solid rgba(94,126,220,0.16)",
borderRadius: "999px",
padding: "10px 17px",
background:
"linear-gradient(180deg, rgba(48,68,138,0.16), rgba(16,24,54,0.10))",
color: "rgba(236,242,255,0.96)",
cursor: "pointer",
fontSize: "13px",
fontWeight: 700,
letterSpacing: "-0.01em",
boxShadow:
"0 0 12px rgba(58,88,200,0.08), inset 0 1px 0 rgba(255,255,255,0.04)",
backdropFilter: "blur(10px)",
WebkitBackdropFilter: "blur(10px)",
transform: "scale(1)",
transition: "all 0.28s ease",
};

const navItemIdle: React.CSSProperties = {
border: "1px solid rgba(255,255,255,0.06)",
borderRadius: "999px",
padding: "8px 14px",
background: "rgba(255,255,255,0.025)",
color: "rgba(255,255,255,0.56)",
cursor: "pointer",
fontSize: "12px",
fontWeight: 600,
letterSpacing: "-0.01em",
transform: "scale(0.96)",
transition: "all 0.28s ease",
};

const rightZone: React.CSSProperties = {
display: "flex",
justifyContent: "flex-end",
alignItems: "center",
gap: "10px",
};

const premiumPillActive: React.CSSProperties = {
borderRadius: "999px",
padding: "9px 16px",
background:
"linear-gradient(135deg, rgba(60,82,160,0.18), rgba(40,58,120,0.12))",
border: "1px solid rgba(100,130,220,0.16)",
color: "rgba(180,200,240,0.88)",
fontSize: "12px",
fontWeight: 700,
cursor: "pointer",
letterSpacing: "-0.01em",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
};

const premiumPill: React.CSSProperties = {
border: "1px solid rgba(100,130,220,0.14)",
borderRadius: "999px",
padding: "9px 16px",
background:
"linear-gradient(135deg, rgba(50,72,140,0.16), rgba(35,52,110,0.10))",
color: "rgba(180,200,240,0.88)",
cursor: "pointer",
fontSize: "12px",
fontWeight: 700,
letterSpacing: "-0.01em",
boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
backdropFilter: "blur(10px)",
WebkitBackdropFilter: "blur(10px)",
transition: "all 0.24s ease",
};

const softTopButton: React.CSSProperties = {
border: "1px solid rgba(84,112,188,0.10)",
borderRadius: "999px",
padding: "9px 15px",
background:
"linear-gradient(180deg, rgba(28,40,88,0.14), rgba(10,16,34,0.08))",
color: "rgba(232,238,255,0.84)",
cursor: "pointer",
fontSize: "12px",
fontWeight: 700,
letterSpacing: "-0.01em",
boxShadow:
"0 0 10px rgba(48,72,150,0.04), inset 0 1px 0 rgba(255,255,255,0.03)",
backdropFilter: "blur(10px)",
WebkitBackdropFilter: "blur(10px)",
transition: "all 0.24s ease",
};

const dropdownMenu: React.CSSProperties = {
  position: "absolute",
  top: "calc(100% + 10px)",
  right: 0,
  minWidth: "270px",
  borderRadius: "18px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "linear-gradient(180deg, rgba(14,20,38,0.97), rgba(8,12,22,0.98))",
  boxShadow: "0 24px 70px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.04)",
  backdropFilter: "blur(20px)",
  WebkitBackdropFilter: "blur(20px)",
  padding: "8px 0",
  zIndex: 100,
};

const dropdownIdentity: React.CSSProperties = {
  padding: "14px 20px 12px",
};

const dropdownName: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "rgba(240,245,255,0.94)",
  letterSpacing: "-0.02em",
  marginBottom: "3px",
};

const dropdownEmail: React.CSSProperties = {
  fontSize: "12px",
  fontWeight: 500,
  color: "rgba(255,255,255,0.38)",
  letterSpacing: "0.01em",
};

const dropdownItem: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "11px 20px",
  border: "none",
  background: "none",
  color: "rgba(240,245,255,0.80)",
  cursor: "pointer",
  fontSize: "13.5px",
  fontWeight: 600,
  textAlign: "left",
  borderRadius: 0,
  transition: "background 0.15s ease",
};

const dropdownDivider: React.CSSProperties = {
  height: "1px",
  background: "rgba(255,255,255,0.06)",
  margin: "4px 12px",
};
