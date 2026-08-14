// Zugangsschutz: prüft den gemeinsamen Code (Secret ACCESS_CODE) und registriert/aktualisiert
// das Gerät für die gewählte Person. Gibt ein device_token zurück, das alle weiteren
// Schreiboperationen dieses Geräts autorisiert. Einzige Edge Function ohne device_token-Pflicht.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';

interface RegisterBody {
  code?: string;
  deviceId?: string;
  userId?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { code, deviceId, userId } = (await req.json()) as RegisterBody;

    const expectedCode = Deno.env.get('ACCESS_CODE');
    if (!expectedCode) {
      throw new Error('ACCESS_CODE ist auf dem Server nicht konfiguriert.');
    }
    if (typeof code !== 'string' || code !== expectedCode) {
      return jsonResponse({ error: 'Falscher Zugangscode.' }, 401);
    }
    if (typeof deviceId !== 'string' || typeof userId !== 'string') {
      return jsonResponse({ error: 'deviceId und userId sind erforderlich.' }, 400);
    }

    const supabase = supabaseAdmin();

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, name, color, emoji')
      .eq('id', userId)
      .maybeSingle();

    if (userError || !user) {
      return jsonResponse({ error: 'Unbekannte Person.' }, 400);
    }

    const { data: device, error: deviceError } = await supabase
      .from('devices')
      .upsert(
        { device_id: deviceId, user_id: userId, last_seen: new Date().toISOString() },
        { onConflict: 'device_id' },
      )
      .select('device_token, notify_free_lane, notify_absence_bundle')
      .single();

    if (deviceError || !device) {
      throw deviceError ?? new Error('Gerät konnte nicht registriert werden.');
    }

    return jsonResponse({
      deviceToken: device.device_token,
      user,
      prefs: { notifyFreeLane: device.notify_free_lane, notifyAbsenceBundle: device.notify_absence_bundle },
    });
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
    return jsonResponse({ error: message }, 500);
  }
});
