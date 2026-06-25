import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import DashboardPage from "@/pages/Dashboard/DashboardPage";
import HistoryPage from "@/pages/History/HistoryPage";
import HomePage from "@/pages/Home/HomePage";
import AuthCallbackPage from "@/pages/Login/AuthCallbackPage";
import ExtensionBridgePage from "@/pages/Login/ExtensionBridgePage";
import LoginPage from "@/pages/Login/LoginPage";
import SettingsPage from "@/pages/Settings/SettingsPage";

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/auth/extension" element={<ExtensionBridgePage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
