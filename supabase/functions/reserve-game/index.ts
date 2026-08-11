// Reserviert ein freies Spiel für die Person hinter dem device_token. Die eigentliche
// Atomarität steckt in der SQL-Funktion reserve_game (UPDATE ... WHERE holder_user_id IS NULL).
// Verliert der Aufruf das Rennen, ermitteln wir den Grund (schon vergeben / vergangen) für
// eine freundliche Fehlermeldung statt eines generischen Fehlers.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';
import { notifyOthers } from '../_shared/push.ts';
import { formatGameDateShort } from '../_shared/format.ts';

interface ReserveBody {
  deviceToken?: string;
  gameId?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as ReserveBody;
    const { userId } = await requireDevice(body.deviceToken);

    if (typeof body.gameId !== 'string') {
      return jsonResponse({ error: 'gameId ist erforderlich.' }, 400);
    }

    const supabase = supabaseAdmin();
    const { data: game, error } = await supabase
      .rpc('reserve_game', { p_game_id: body.gameId, p_user_id: userId })
      .maybeSingle();

    if (error) throw error;

    if (!game) {
      const { data: current } = await supabase
        .from('games')
        .select('starts_at, holder_user_id, holder:holder_user_id (name)')
        .eq('id', body.gameId)
        .maybeSingle();

      if (current?.holder_user_id) {
        const holderName = (current.holder as { name?: string } | null)?.name ?? 'jemand';
        return jsonResponse({ error: `Zu langsam — ${holderName} war schneller!`, code: 'TAKEN' }, 409);
      }
      if (current && new Date(current.starts_at).getTime() <= Date.now()) {
        return jsonResponse({ error: 'Dieses Spiel liegt in der Vergangenheit.', code: 'PAST' }, 409);
      }
      return jsonResponse({ error: 'Reservieren nicht möglich.', code: 'UNKNOWN' }, 409);
    }

    const { data: actor } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
    await notifyOthers(supabase, userId, {
      title: '🔒 Spiel reserviert',
      body: `${actor?.name ?? 'Jemand'} hat sich das Spiel gegen ${game.opponent} (${formatGameDateShort(
        game.starts_at,
      )}) geschnappt.`,
      url: `/Tigers_App/?game=${game.id}`,
    });

    return jsonResponse({ game });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
