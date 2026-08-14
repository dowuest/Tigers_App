// Patched die beiden neuen, einzeln togglebaren Push-Präferenzen auf dem aufrufenden Gerät.
// Es gibt keine settings-Tabelle -- devices ist der bestehende geräte-persistente Ort.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';

interface UpdatePrefsBody {
  deviceToken?: string;
  notifyFreeLane?: boolean;
  notifyAbsenceBundle?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as UpdatePrefsBody;
    const { deviceRowId } = await requireDevice(body.deviceToken);

    const updates: Record<string, boolean> = {};
    if (typeof body.notifyFreeLane === 'boolean') updates.notify_free_lane = body.notifyFreeLane;
    if (typeof body.notifyAbsenceBundle === 'boolean') updates.notify_absence_bundle = body.notifyAbsenceBundle;

    if (Object.keys(updates).length === 0) {
      return jsonResponse({ error: 'Keine Änderungen übergeben.' }, 400);
    }

    const supabase = supabaseAdmin();
    const { data, error } = await supabase
      .from('devices')
      .update(updates)
      .eq('id', deviceRowId)
      .select('notify_free_lane, notify_absence_bundle')
      .single();

    if (error) throw error;

    return jsonResponse({ prefs: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
