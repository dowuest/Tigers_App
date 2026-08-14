import { supabase } from './supabaseClient';
import { loadDeviceAuth } from './device';

// Trägt zusätzlich den serverseitigen `code` (z.B. "HELD", "TAKEN"), damit Aufrufer wie
// Schedule.tsx auf bestimmte Konflikte reagieren können (Bestätigungsdialog etc.), ohne
// Fehlertexte zu parsen. Bleibt eine normale Error-Instanz für bestehende `e.message`-Checks.
export class FunctionCallError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

async function extractServerError(error: unknown): Promise<{ message: string | null; code?: string }> {
  const context = (error as { context?: { json?: () => Promise<{ error?: string; code?: string }> } })?.context;
  if (!context?.json) return { message: null };
  try {
    const parsed = await context.json();
    return { message: parsed?.error ?? null, code: parsed?.code };
  } catch {
    return { message: null };
  }
}

// Ruft eine Edge Function auf und hängt automatisch das device_token des aktuellen
// Geräts an -- alle Write-Endpunkte (ausser register-device) verlangen es serverseitig.
export async function callFunction<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const auth = loadDeviceAuth();
  const payload = auth ? { deviceToken: auth.deviceToken, ...body } : body;

  const { data, error } = await supabase.functions.invoke<T>(name, { body: payload });

  if (error) {
    const { message, code } = await extractServerError(error);
    throw new FunctionCallError(message ?? error.message ?? 'Anfrage fehlgeschlagen.', code);
  }

  return data as T;
}
