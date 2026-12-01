import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorState, Splash } from "../components/ui";

export function ProtectedRoute() {
  const { status, error, retry } = useAuth();
  const location = useLocation();

  if (status === "loading") return <Splash />;
  if (status === "error") {
    return (
      <div className="center-screen">
        <ErrorState title="Backend unreachable" message={error} onRetry={retry} />
      </div>
    );
  }
  if (status === "anon") return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function PublicOnly() {
  const { status, error, retry } = useAuth();
  const location = useLocation();

  if (status === "loading") return <Splash />;
  if (status === "authed") return <Navigate to={location.state?.from?.pathname || "/chat"} replace />;
  // On "error" the login form still renders; its submit will show the network error.
  void error; void retry;
  return <Outlet />;
}

export function AdminRoute() {
  const { isAdmin } = useAuth();
  if (!isAdmin) {
    return (
      <div className="page">
        <ErrorState
          title="Admin access required"
          message="The security dashboards are only available to admin accounts. Promote an account with node scripts/makeAdmin.js your-email, then sign in again."
        />
      </div>
    );
  }
  return <Outlet />;
}
