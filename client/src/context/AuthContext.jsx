import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("eventsphere_user")); } catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("eventsphere_token")));

  useEffect(() => {
    if (!localStorage.getItem("eventsphere_token")) return;
    api("/auth/me")
      .then(({ user: nextUser }) => {
        setUser(nextUser);
        localStorage.setItem("eventsphere_user", JSON.stringify(nextUser));
      })
      .catch(() => {
        localStorage.removeItem("eventsphere_token");
        localStorage.removeItem("eventsphere_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const saveSession = ({ token, user: nextUser }) => {
    localStorage.setItem("eventsphere_token", token);
    localStorage.setItem("eventsphere_user", JSON.stringify(nextUser));
    setUser(nextUser);
  };

  const value = useMemo(() => ({
    user,
    loading,
    login: async (credentials) => {
      const session = await api("/auth/login", { method: "POST", body: credentials });
      saveSession(session);
      return session.user;
    },
    register: async (details) => {
      const session = await api("/auth/register", { method: "POST", body: details });
      saveSession(session);
      return session.user;
    },
    logout: () => {
      localStorage.removeItem("eventsphere_token");
      localStorage.removeItem("eventsphere_user");
      setUser(null);
    }
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
