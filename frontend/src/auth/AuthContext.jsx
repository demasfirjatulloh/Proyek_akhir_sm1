import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import api from "../api/client";

const AuthContext = createContext(null);

function decodeJwt(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function readSession() {
  try {
    const token = localStorage.getItem("smart_canteen_token");
    if (!token) return null;

    const claims = decodeJwt(token);
    if (!claims) {
      localStorage.removeItem("smart_canteen_token");
      return null;
    }

    if (claims.exp && claims.exp * 1000 < Date.now()) {
      localStorage.removeItem("smart_canteen_token");
      return null;
    }

    return {
      token,
      email: claims.sub || "",
      role: claims.role || "",
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const user = session ? { email: session.email, role: session.role } : null;

  // Apply the role design token to the document root. The role always comes
  // from the authenticated session (JWT claim), never from the URL.
  useEffect(() => {
    const root = document.documentElement;
    if (user?.role) {
      root.dataset.role = user.role.toLowerCase();
    } else {
      delete root.dataset.role;
    }
  }, [user?.role]);

  const value = useMemo(() => {
    async function login(email, password) {
      const { data } = await api.post("/v1/auth/login", { email, password });
      const claims = decodeJwt(data.access_token);

      if (!claims?.role) {
        throw new Error("Respons login tidak valid.");
      }

      const nextSession = {
        token: data.access_token,
        email: claims.sub || email,
        role: claims.role,
      };

      localStorage.setItem("smart_canteen_token", nextSession.token);
      setSession(nextSession);
      return nextSession;
    }

    function logout() {
      localStorage.removeItem("smart_canteen_token");
      setSession(null);
    }

    return { user, session, login, logout };
  }, [session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  }
  return context;
}