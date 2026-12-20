import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import apiService from "../services/api";

const SESSION_KEY = "solvera_auth_session_v1";
const AuthContext = createContext(null);

async function readStoredSession() {
  if (Platform.OS === "web") {
    return typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(SESSION_KEY);
  }
  return SecureStore.getItemAsync(SESSION_KEY);
}

async function writeStoredSession(value) {
  if (Platform.OS === "web") {
    if (typeof sessionStorage === "undefined") throw new Error("Browser session storage is unavailable.");
    sessionStorage.setItem(SESSION_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, value);
}

async function removeStoredSession() {
  if (Platform.OS === "web") {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(SESSION_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

function normalizeSession(payload, fallback = {}) {
  const user = payload?.user ?? fallback.user ?? null;
  const token = payload?.token ?? fallback.token ?? null;
  const role = payload?.role ?? user?.role ?? fallback.role ?? null;
  if (!user || !token || !role) return null;
  return { token, role, user: { ...user, role } };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);

  const saveSession = useCallback(async (next) => {
    await writeStoredSession(JSON.stringify(next));
    setSession(next);
  }, []);

  const clearSession = useCallback(async () => {
    await removeStoredSession().catch(() => {});
    setSession(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      let saved = null;
      try {
        const raw = await readStoredSession();
        saved = raw ? normalizeSession(JSON.parse(raw)) : null;
        if (!saved) return;
        if (mounted) setSession(saved);
        try {
          const user = await apiService.getUser(saved.token);
          const refreshed = normalizeSession({ ...saved, user, role: user?.role ?? saved.role });
          if (refreshed) {
            await writeStoredSession(JSON.stringify(refreshed));
            if (mounted) setSession(refreshed);
          }
        } catch (error) {
          if (error.status === 401 || error.status === 403) {
            await removeStoredSession().catch(() => {});
            if (mounted) setSession(null);
          }
          // A network failure keeps the encrypted session available for offline startup.
        }
      } catch {
        await removeStoredSession().catch(() => {});
      } finally {
        if (mounted) setBooting(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const finishAuth = useCallback(async (payload) => {
    const next = normalizeSession(payload);
    if (!next) throw new Error("The server response did not include the expected login session.");
    await saveSession(next);
    return { success: true, role: next.role, accountCode: next.user.account_code ?? null };
  }, [saveSession]);

  const login = useCallback(async (email, password) => {
    try {
      return await finishAuth(await apiService.login(email, password));
    } catch (error) {
      return { success: false, error: error.message, errors: error.errors };
    }
  }, [finishAuth]);

  const register = useCallback(async ({ owner_name, shop_name, email, password }) => {
    try {
      return await finishAuth(await apiService.shopOwnerRegister(owner_name, shop_name, email, password));
    } catch (error) {
      return { success: false, error: error.message, errors: error.errors };
    }
  }, [finishAuth]);

  const refreshUser = useCallback(async () => {
    if (!session?.token) return;
    try {
      const user = await apiService.getUser(session.token);
      if (!user) return;
      const role = session.role ?? user.role ?? null;
      const next = { ...session, user: { ...user, role }, role };
      await writeStoredSession(JSON.stringify(next));
      setSession(next);
    } catch { /* keep the existing session on failure */ }
  }, [session]);

  const logout = useCallback(async () => {
    if (session?.token) {
      try { await apiService.logout(session.token); } catch { /* always clear the local session */ }
    }
    await clearSession();
  }, [session?.token, clearSession]);

  const value = useMemo(() => ({
    token: session?.token ?? null,
    user: session?.user ?? null,
    role: session?.role ?? null,
    accountCode: session?.user?.account_code ?? null,
    booting,
    isAuthenticated: Boolean(session?.token),
    login,
    register,
    refreshUser,
    logout,
  }), [session, booting, login, register, refreshUser, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
