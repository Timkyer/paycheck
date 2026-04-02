import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";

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

export default function App() {
  return (
    <AuthProvider>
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
          <Route path="/application-hub" element={<ApplicationHubPage />} />
          <Route path="/job-detail" element={<JobDetailPage />} />

          {/* Helper Redirects */}
          <Route path="/app" element={<Navigate to="/chat" replace />} />
          <Route path="/nina-hub" element={<Navigate to="/chat" replace />} />
          <Route path="/nina" element={<ChatPage />} />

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
    </AuthProvider>
  );
}