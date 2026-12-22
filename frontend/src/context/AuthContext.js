import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";

const API = process.env.REACT_APP_API_URL || "http://localhost:3000";
const AuthContext = createContext(null);

function announceSessionChange() {
  if (!window.BroadcastChannel) return;
  const channel = new window.BroadcastChannel("api-observer-session");
  channel.postMessage("refresh");
  channel.close();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState("");

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API}/api/auth/me`);
      setUser(data.user);
      setStatusError("");
    } catch (error) {
      if (error.response?.status === 401) {
        setUser(null);
        setStatusError("");
      } else {
        setStatusError(error.response?.data?.error || "Unable to connect to the authentication service.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const channel = window.BroadcastChannel && new window.BroadcastChannel("api-observer-session");
    const clearWorkspace = () => {
      setUser(null);
      refreshUser();
    };
    if (channel) channel.onmessage = clearWorkspace;
    const onRestore = (event) => {
      if (event.persisted) clearWorkspace();
    };
    window.addEventListener("pageshow", onRestore);
    const interceptor = axios.interceptors.response.use(undefined, (error) => {
      const url = error.config?.url || "";
      if (error.response?.status === 401 && url.startsWith(API + "/api/") && !url.startsWith(API + "/api/auth/")) {
        setUser(null);
      }
      return Promise.reject(error);
    });
    return () => {
      channel?.close();
      window.removeEventListener("pageshow", onRestore);
      axios.interceptors.response.eject(interceptor);
    };
  }, [refreshUser]);

  const authenticate = useCallback(async (endpoint, credentials) => {
    const { data } = await axios.post(`${API}/api/auth/${endpoint}`, credentials);
    setUser(data.user);
    setStatusError("");
    announceSessionChange();
    return data.user;
  }, []);

  const login = useCallback((credentials) => authenticate("login", credentials), [authenticate]);
  const register = useCallback((details) => authenticate("register", details), [authenticate]);

  const logout = useCallback(async () => {
    await axios.post(`${API}/api/auth/logout`);
    announceSessionChange();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    statusError,
    login,
    register,
    logout,
  }), [user, loading, statusError, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
