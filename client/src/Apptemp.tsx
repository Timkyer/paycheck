import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NinaProvider } from "./context/NinaContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import ComposeOverlay from "./components/compose/ComposeOverlay";
import { useNina } from "./context/NinaContext";

function GlobalComposeOverlay() {
  const { composeOpen, closeCompose, activeJob } = useNina();
  if (!composeOpen) return null;
  return <ComposeOverlay onClose={closeCompose} jobTitle={activeJob?.title} jobCompany={activeJob?.company} recipientEmail={activeJob?.url || ""} />;
}

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import PremiumPage from "./pages/PremiumPage";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/ProfileTemp";
import NovaHubPage from "./pages/NovaHubPage";
import ChatPage from "./pages/ChatPage";
import ApplicationHubPage from "./pages/ApplicationHubPage";
import JobDetailPage from "./pages/JobDetailPage";
import HelpPage from "./pages/HelpPage";
import PrivacyPage from "./pages/PrivacyPage";
// Voice/speaking mode lives inside NinaHub (focusMode state)

export default function App() {
  return (
    <AuthProvider>
      <NinaProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/premium" element={<PremiumPage />} />

          {/* Main Flow erstmal offen lassen */}
          <Route path="/nina" element={<NovaHubPage />} />
          <Route path="/chat" element={<ChatPage />} />
          {/* Voice/speaking mode is focusMode inside NinaHub */}
          <Route path="/application-hub" element={<ApplicationHubPage />} />
          <Route path="/job-detail" element={<JobDetailPage />} />

          {/* Info pages */}
          <Route path="/help" element={<HelpPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />

          {/* Helper Redirects */}
          <Route path="/app" element={<Navigate to="/chat" replace />} />
          <Route path="/nina-hub" element={<Navigate to="/nina" replace />} />

          {/* Protected only where really needed */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/landing" replace />} />
        </Routes>
      </BrowserRouter>
      <GlobalComposeOverlay />
      </NinaProvider>
    </AuthProvider>
  );
}