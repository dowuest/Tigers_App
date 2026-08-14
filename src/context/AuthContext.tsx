import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabaseClient';
import {
  clearDeviceAuth,
  getOrCreateDeviceId,
  loadDeviceAuth,
  saveDeviceAuth,
  updateStoredPrefs,
  type AuthedUser,
  type DeviceAuth,
  type NotificationPrefs,
} from '../lib/device';

interface RegisterResult {
  deviceToken: string;
  user: AuthedUser;
  prefs: NotificationPrefs;
}

interface AuthContextValue {
  auth: DeviceAuth | null;
  loading: boolean;
  register: (code: string, userId: string) => Promise<void>;
  updatePrefs: (prefs: NotificationPrefs) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function extractServerError(error: unknown): Promise<string | null> {
  const context = (error as { context?: { json?: () => Promise<{ error?: string }> } })?.context;
  if (!context?.json) return null;
  try {
    const parsed = await context.json();
    return parsed?.error ?? null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<DeviceAuth | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuth(loadDeviceAuth());
    setLoading(false);
  }, []);

  const register = useCallback(async (code: string, userId: string) => {
    const deviceId = getOrCreateDeviceId();
    const { data, error } = await supabase.functions.invoke<RegisterResult>('register-device', {
      body: { code, deviceId, userId },
    });

    if (error) {
      const serverMessage = await extractServerError(error);
      throw new Error(serverMessage ?? 'Registrierung fehlgeschlagen.');
    }
    if (!data) {
      throw new Error('Registrierung fehlgeschlagen: keine Antwort vom Server.');
    }

    const next: DeviceAuth = { deviceToken: data.deviceToken, user: data.user, prefs: data.prefs };
    saveDeviceAuth(next);
    setAuth(next);
  }, []);

  const updatePrefs = useCallback((prefs: NotificationPrefs) => {
    updateStoredPrefs(prefs);
    setAuth((current) => (current ? { ...current, prefs } : current));
  }, []);

  const logout = useCallback(() => {
    clearDeviceAuth();
    setAuth(null);
  }, []);

  return (
    <AuthContext.Provider value={{ auth, loading, register, updatePrefs, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
