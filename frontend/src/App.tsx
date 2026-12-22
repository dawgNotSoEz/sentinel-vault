import { useAccess } from "./hooks/useUsers";
import React from "react";
import { HashRouter, BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { useAuth } from "./contexts/useAuth";
import { LoginPage } from "./pages/auth/LoginPage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

import { AppLayout } from "./components/layout/AppLayout";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
const KeyManagementPage = React.lazy(() => import("./pages/keys/KeyManagementPage").then(m => ({ default: m.KeyManagementPage })));
const AuditLogsPage = React.lazy(() => import("./pages/audit/AuditLogsPage").then(m => ({ default: m.AuditLogsPage })));
const SettingsPage = React.lazy(() => import("./pages/settings/SettingsPage").then(m => ({ default: m.SettingsPage })));
const UserManagementPage = React.lazy(() => import("./pages/users/UserManagementPage").then(m => ({ default: m.UserManagementPage })));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-cyan-500">Loading workspace...</div>;
  }
  
  if (demo && !isAuthenticated) {
    return <p role="alert" className="p-6">Sample workspace unavailable. <button onClick={() => location.reload()}>Reload demo</button></p>;
  }
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

function Permission({ name, children }: { name: string; children: React.ReactNode }) {
  const access = useAccess();
  if (access.isPending) return <p>Checking access...</p>;
  if (access.isError) return <p role="alert">Unable to check access. <button onClick={() => access.refetch()}>Retry</button></p>;
  return access.data.permissions.includes(name) ? children : <Navigate to="/settings" replace />;
}

const demo = import.meta.env.VITE_DEMO === "true";
const Router = demo ? HashRouter : BrowserRouter;

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <React.Suspense fallback={<p role="status">Loading page...</p>}>
          <Routes>
            <Route path="/login" element={demo ? <Navigate to="/" replace /> : <LoginPage />} />
            <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route index element={<DashboardPage />} />
              <Route path="keys" element={<Permission name="keys:read"><KeyManagementPage /></Permission>} />
              <Route path="audit" element={<AuditLogsPage />} />
              <Route path="users" element={<Permission name="users:read"><UserManagementPage /></Permission>} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </React.Suspense>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
