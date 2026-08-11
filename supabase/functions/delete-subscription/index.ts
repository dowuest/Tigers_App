// Entfernt eine Push-Subscription -- genutzt beim "Push aus"-Toggle in den Einstellungen.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';

interface DeleteSubscriptionBody {
  deviceToken?: string;
  endpoint?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as DeleteSubscriptionBody;
    const { deviceRowId } = await requireDevice(body.deviceToken);

    if (typeof body.endpoint !== 'string') {
      return jsonResponse({ error: 'endpoint ist erforderlich.' }, 400);
    }

    const supabase = supabaseAdmin();
    const { error } = await supabase
      .from('subscriptions')
      .delete()
      .eq('endpoint', body.endpoint)
      .eq('device_id', deviceRowId);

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
