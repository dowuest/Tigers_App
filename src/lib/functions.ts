import { supabase } from './supabaseClient';
import { loadDeviceAuth } from './device';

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

// Ruft eine Edge Function auf und hängt automatisch das device_token des aktuellen
// Geräts an -- alle Write-Endpunkte (ausser register-device) verlangen es serverseitig.
export async function callFunction<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const auth = loadDeviceAuth();
  const payload = auth ? { deviceToken: auth.deviceToken, ...body } : body;

  const { data, error } = await supabase.functions.invoke<T>(name, { body: payload });

  if (error) {
    const serverMessage = await extractServerError(error);
    throw new Error(serverMessage ?? error.message ?? 'Anfrage fehlgeschlagen.');
  }

  return data as T;
}
