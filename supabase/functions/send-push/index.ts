// Testbenachrichtigung: target "self" schickt an alle eigenen Geräte (Einstellungen-Button),
// target "all" broadcastet an wirklich alle Geräte (Admin-Aktion) und verlangt deshalb
// zusätzlich zum device_token nochmals den Zugangscode.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';
import { notifyAll, notifyUser } from '../_shared/push.ts';

interface SendPushBody {
  deviceToken?: string;
  target?: 'self' | 'all';
  adminCode?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as SendPushBody;
    const { userId } = await requireDevice(body.deviceToken);
    const supabase = supabaseAdmin();

    const payload = {
      title: '🐯 Testbenachrichtigung',
      body: 'Push funktioniert! Du bist bereit für die Saison.',
    };

    if (body.target === 'all') {
      const expectedCode = Deno.env.get('ACCESS_CODE');
      if (!expectedCode || body.adminCode !== expectedCode) {
        return jsonResponse({ error: 'Falscher Zugangscode.' }, 401);
      }
      await notifyAll(supabase, payload);
    } else {
      await notifyUser(supabase, userId, payload);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
