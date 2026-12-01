import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi } from "../services/authApi";
import { adminApi } from "../services/adminApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [status, setStatus] = useState("loading"); // loading | authed | anon | error
  const [error, setError] = useState("");

  // /auth/me does not return the role, so ask an admin-only endpoint instead:
  // 200 means admin, 403 means a regular user.
  const detectAdmin = useCallback(async () => {
    try {
      await adminApi.summary();
      setIsAdmin(true);
    } catch {
      setIsAdmin(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const data = await authApi.me();
      setUser(data.user);
      await detectAdmin();
      setStatus("authed");
    } catch (err) {
      if (err.code === "NETWORK") {
        setError(err.message);
        setStatus("error");
      } else {
        // The backend answers 404/401/500 when the cookie is missing or invalid.
        setUser(null);
        setIsAdmin(false);
        setStatus("anon");
      }
    }
  }, [detectAdmin]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = async (email, password) => {
    const data = await authApi.login(email, password);
    setUser(data.user);
    await detectAdmin();
    setStatus("authed");
  };

  const signup = async (name, email, password) => {
    await authApi.signup(name, email, password);
    await login(email, password);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      /* clear local state regardless */
    }
    setUser(null);
    setIsAdmin(false);
    setStatus("anon");
  };

  return (
    <AuthContext.Provider value={{ user, isAdmin, status, error, login, signup, logout, retry: bootstrap }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
