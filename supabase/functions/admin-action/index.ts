// Playoff-/Play-in-Spiele erfassen, bearbeiten, löschen -- und verschobene Spiele
// korrigieren. Kein eigenes Rollenmodell: jede Schreibaktion verlangt zusätzlich zum
// device_token nochmals den gemeinsamen Zugangscode (gleiche Prüfung wie register-device).
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';

interface AdminActionBody {
  deviceToken?: string;
  adminCode?: string;
  action?: 'create' | 'update' | 'delete';
  gameId?: string;
  opponent?: string;
  startsAt?: string;
  isPlayoff?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as AdminActionBody;
    await requireDevice(body.deviceToken);

    const expectedCode = Deno.env.get('ACCESS_CODE');
    if (!expectedCode || body.adminCode !== expectedCode) {
      return jsonResponse({ error: 'Falscher Zugangscode.' }, 401);
    }

    const supabase = supabaseAdmin();

    if (body.action === 'create') {
      if (typeof body.opponent !== 'string' || typeof body.startsAt !== 'string') {
        return jsonResponse({ error: 'opponent und startsAt sind erforderlich.' }, 400);
      }
      const { data, error } = await supabase
        .from('games')
        .insert({ opponent: body.opponent, starts_at: body.startsAt, is_playoff: body.isPlayoff ?? true })
        .select()
        .single();
      if (error) throw error;
      return jsonResponse({ game: data });
    }

    if (body.action === 'update') {
      if (typeof body.gameId !== 'string') {
        return jsonResponse({ error: 'gameId ist erforderlich.' }, 400);
      }
      const updates: Record<string, unknown> = {};
      if (typeof body.opponent === 'string') updates.opponent = body.opponent;
      if (typeof body.startsAt === 'string') updates.starts_at = body.startsAt;
      if (typeof body.isPlayoff === 'boolean') updates.is_playoff = body.isPlayoff;

      const { data, error } = await supabase.from('games').update(updates).eq('id', body.gameId).select().single();
      if (error) throw error;
      return jsonResponse({ game: data });
    }

    if (body.action === 'delete') {
      if (typeof body.gameId !== 'string') {
        return jsonResponse({ error: 'gameId ist erforderlich.' }, 400);
      }
      const { error } = await supabase.from('games').delete().eq('id', body.gameId);
      if (error) throw error;
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Unbekannte Aktion.' }, 400);
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
