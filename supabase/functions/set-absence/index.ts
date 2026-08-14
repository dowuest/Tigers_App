// Manuelles Einzelspiel-Toggle ("Kann nicht" / zurück auf verfügbar). Schreibt immer über
// set_manual_availability (siehe 0007_absences.sql) -- explizit, nie ein Löschen, damit ein
// späterer Zeitraum-Sync die Markierung nicht zurückholt.
//
// Hält der Aufrufer das Spiel selbst und will sich als "kann nicht" eintragen, verlangen wir
// erst eine Bestätigung (409 HELD) -- erst mit releaseIfHeld: true wird in einer Transaktion
// freigegeben UND als abwesend markiert (release_game_and_mark_absent), inkl. der normalen
// Freigabe-Push an die anderen.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';
import { notifyOthers } from '../_shared/push.ts';
import { checkAndNotifyFreeLane } from '../_shared/freeLane.ts';
import { formatGameDateTime } from '../_shared/format.ts';

interface SetAbsenceBody {
  deviceToken?: string;
  gameId?: string;
  available?: boolean;
  reason?: string;
  releaseIfHeld?: boolean;
}

const MAX_REASON_LENGTH = 40;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as SetAbsenceBody;
    const { userId } = await requireDevice(body.deviceToken);

    if (typeof body.gameId !== 'string') {
      return jsonResponse({ error: 'gameId ist erforderlich.' }, 400);
    }
    if (typeof body.available !== 'boolean') {
      return jsonResponse({ error: 'available (boolean) ist erforderlich.' }, 400);
    }

    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, MAX_REASON_LENGTH) : null;
    const supabase = supabaseAdmin();

    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('id, starts_at, opponent, holder_user_id')
      .eq('id', body.gameId)
      .maybeSingle();

    if (gameError) throw gameError;
    if (!game) {
      return jsonResponse({ error: 'Spiel nicht gefunden.' }, 404);
    }
    if (new Date(game.starts_at).getTime() <= Date.now()) {
      return jsonResponse({ error: 'Vergangene Spiele lassen sich nicht mehr ändern.' }, 409);
    }

    const targetStatus: 'available' | 'unavailable' = body.available ? 'available' : 'unavailable';

    if (targetStatus === 'unavailable' && game.holder_user_id === userId) {
      if (!body.releaseIfHeld) {
        return jsonResponse(
          { error: 'Du hast dieses Spiel reserviert.', code: 'HELD' },
          409,
        );
      }

      const { data: releasedGame, error: releaseError } = await supabase
        .rpc('release_game_and_mark_absent', { p_game_id: body.gameId, p_user_id: userId, p_reason: reason })
        .maybeSingle();

      if (releaseError) throw releaseError;
      if (!releasedGame) {
        return jsonResponse({ error: 'Freigeben nicht möglich (Spiel gehört dir nicht mehr).' }, 409);
      }

      const { data: actor } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
      await notifyOthers(supabase, userId, {
        title: '🎟️ Spiel wieder frei',
        body: `${actor?.name ?? 'Jemand'} hat das Spiel gegen ${game.opponent} (${formatGameDateTime(
          game.starts_at,
        )}) freigegeben — jetzt schnappen!`,
        url: `/Tigers_App/?game=${game.id}`,
      });

      await checkAndNotifyFreeLane(supabase, body.gameId);
      return jsonResponse({ game: releasedGame });
    }

    const { data: row, error: rpcError } = await supabase
      .rpc('set_manual_availability', {
        p_game_id: body.gameId,
        p_user_id: userId,
        p_status: targetStatus,
        p_reason: reason,
      })
      .maybeSingle();

    if (rpcError) throw rpcError;

    await checkAndNotifyFreeLane(supabase, body.gameId);
    return jsonResponse({ availability: row });
  } catch (err) {
    if (err instanceof AuthError) {
      return jsonResponse({ error: err.message }, 401);
    }
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
