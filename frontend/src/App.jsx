
import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import {
  AdminRoute,
  ProtectedRoute,
  PublicOnly,
} from "./routes/guards";

import AppLayout from "./layouts/AppLayout";
import AuthPage from "./pages/AuthPage";
import Chat from "./pages/Chat";

import { Splash } from "./components/ui";

// Lazy-loaded security dashboards
const InputGuard = lazy(() => import("./pages/InputGuard"));
const OutputScanner = lazy(() => import("./pages/OutputScanner"));
const RedTeamDashboard = lazy(() => import("./pages/RedTeamDashboard"));

export default function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route element={<PublicOnly />}>
        <Route
          path="/login"
          element={<AuthPage mode="login" />}
        />

        <Route
          path="/signup"
          element={<AuthPage mode="signup" />}
        />
      </Route>

      {/* Protected routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route
            path="/chat/:id?"
            element={<Chat />}
          />

          {/* Admin routes */}
          <Route element={<AdminRoute />}>
            <Route
              path="/security/input"
              element={
                <Suspense fallback={<Splash />}>
                  <InputGuard />
                </Suspense>
              }
            />

            <Route
              path="/security/output"
              element={
                <Suspense fallback={<Splash />}>
                  <OutputScanner />
                </Suspense>
              }
            />

            <Route
              path="/security/redteam"
              element={
                <Suspense fallback={<Splash />}>
                  <RedTeamDashboard />
                </Suspense>
              }
            />
          </Route>
        </Route>
      </Route>

      {/* Fallback */}
      <Route
        path="*"
        element={<Navigate to="/chat" replace />}
      />
    </Routes>
  );
}
