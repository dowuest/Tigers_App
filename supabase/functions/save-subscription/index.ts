// Speichert/aktualisiert die Push-Subscription eines Geräts. Wird beim Onboarding, bei
// jedem App-Start (stille Erneuerung) und beim manuellen Aktivieren in den Einstellungen
// aufgerufen. Upsert auf endpoint macht das idempotent.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';

interface SaveSubscriptionBody {
  deviceToken?: string;
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as SaveSubscriptionBody;
    const { deviceRowId } = await requireDevice(body.deviceToken);

    if (typeof body.endpoint !== 'string' || !body.keys?.p256dh || !body.keys?.auth) {
      return jsonResponse({ error: 'Ungültige Push-Subscription.' }, 400);
    }

    const supabase = supabaseAdmin();
    const { error } = await supabase.from('subscriptions').upsert(
      {
        device_id: deviceRowId,
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
      },
      { onConflict: 'endpoint' },
    );

    if (error) throw error;

    return jsonResponse({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
