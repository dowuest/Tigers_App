import { supabaseAdmin } from './supabaseAdmin.ts';

export class AuthError extends Error {}

export interface AuthedDevice {
  deviceRowId: string;
  userId: string;
}

// Jede schreibende Edge Function (ausser register-device) verlangt ein gültiges
// device_token im Request-Body. Der anon-Key allein genügt nicht -- er wird von
// supabase-js zwar mitgeschickt, ist aber laut RLS nur zum Lesen berechtigt.
export async function requireDevice(deviceToken: unknown): Promise<AuthedDevice> {
  if (typeof deviceToken !== 'string' || deviceToken.length === 0) {
    throw new AuthError('deviceToken fehlt. Bitte die App neu laden.');
  }

  const supabase = supabaseAdmin();
  const { data, error } = await supabase
    .from('devices')
    .select('id, user_id')
    .eq('device_token', deviceToken)
    .maybeSingle();

  if (error || !data) {
    throw new AuthError('Ungültiges Gerät. Bitte in den Einstellungen neu registrieren.');
  }

  await supabase.from('devices').update({ last_seen: new Date().toISOString() }).eq('id', data.id);

  return { deviceRowId: data.id, userId: data.user_id };
}
