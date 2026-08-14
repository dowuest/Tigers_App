// Ferienmodus: Zeitraum anlegen/bearbeiten/löschen. Analog zu admin-action's
// Discriminated-Body-Pattern, aber ohne adminCode-Zweitcheck -- jede Person verwaltet nur
// die eigene Abwesenheit, requireDevice(deviceToken) reicht.
//
// releaseGameIds kommt vom Client: er kennt games/holder_user_id bereits aus dem geladenen
// Spielplan-State und lässt den User selbst auswählen, welche eigenen Reservationen im
// Zeitraum zusätzlich freigegeben werden sollen. Serverseitig wird NIE automatisch etwas
// freigegeben -- nur genau die bestätigten IDs.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { AuthError, requireDevice } from '../_shared/auth.ts';
import { notifyOthers, notifyOthersWithPref } from '../_shared/push.ts';
import { checkAndNotifyFreeLane } from '../_shared/freeLane.ts';
import { formatDateOnly, formatGameDateTime } from '../_shared/format.ts';

interface AbsencePeriodBody {
  deviceToken?: string;
  action?: 'create' | 'update' | 'delete';
  absenceId?: string;
  fromDate?: string;
  toDate?: string;
  reason?: string;
  releaseGameIds?: string[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_REASON_LENGTH = 40;

async function releaseConfirmedGames(supabase: any, userId: string, gameIds: string[]): Promise<void> {
  for (const gameId of gameIds) {
    const { data: game } = await supabase
      .rpc('release_game', { p_game_id: gameId, p_user_id: userId })
      .maybeSingle();
    if (!game) continue;

    const { data: actor } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
    await notifyOthers(supabase, userId, {
      title: '🎟️ Spiel wieder frei',
      body: `${actor?.name ?? 'Jemand'} hat das Spiel gegen ${game.opponent} (${formatGameDateTime(
        game.starts_at,
      )}) freigegeben — jetzt schnappen!`,
      url: `/Tigers_App/?game=${game.id}`,
    });
    await checkAndNotifyFreeLane(supabase, gameId);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = (await req.json()) as AbsencePeriodBody;
    const { userId } = await requireDevice(body.deviceToken);
    const supabase = supabaseAdmin();

    if (body.action === 'delete') {
      if (typeof body.absenceId !== 'string') {
        return jsonResponse({ error: 'absenceId ist erforderlich.' }, 400);
      }
      const { data: absence } = await supabase
        .from('absences')
        .select('id, user_id')
        .eq('id', body.absenceId)
        .maybeSingle();
      if (!absence || absence.user_id !== userId) {
        return jsonResponse({ error: 'Zeitraum nicht gefunden.' }, 404);
      }

      const { data: affected } = await supabase
        .from('game_availability')
        .select('game_id')
        .eq('absence_id', body.absenceId)
        .eq('source', 'absence');

      const { error: deleteError } = await supabase.rpc('delete_absence_period', { p_absence_id: body.absenceId });
      if (deleteError) throw deleteError;

      for (const row of (affected ?? []) as { game_id: string }[]) {
        await checkAndNotifyFreeLane(supabase, row.game_id);
      }

      return jsonResponse({ ok: true });
    }

    if (body.action === 'create' || body.action === 'update') {
      if (typeof body.fromDate !== 'string' || !DATE_RE.test(body.fromDate)) {
        return jsonResponse({ error: 'fromDate (YYYY-MM-DD) ist erforderlich.' }, 400);
      }
      if (typeof body.toDate !== 'string' || !DATE_RE.test(body.toDate)) {
        return jsonResponse({ error: 'toDate (YYYY-MM-DD) ist erforderlich.' }, 400);
      }
      if (body.toDate < body.fromDate) {
        return jsonResponse({ error: 'toDate darf nicht vor fromDate liegen.' }, 400);
      }
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, MAX_REASON_LENGTH) : null;

      let absenceId: string;
      const isCreate = body.action === 'create';

      if (isCreate) {
        const { data: absence, error: insertError } = await supabase
          .from('absences')
          .insert({ user_id: userId, from_date: body.fromDate, to_date: body.toDate, reason })
          .select('id')
          .single();
        if (insertError) {
          if ((insertError as { code?: string }).code === '23P01') {
            return jsonResponse(
              { error: 'Für diesen Zeitraum besteht bereits ein Eintrag -- bitte den bestehenden bearbeiten.' },
              409,
            );
          }
          throw insertError;
        }
        absenceId = absence.id;
      } else {
        if (typeof body.absenceId !== 'string') {
          return jsonResponse({ error: 'absenceId ist erforderlich.' }, 400);
        }
        const { data: existing } = await supabase
          .from('absences')
          .select('id, user_id')
          .eq('id', body.absenceId)
          .maybeSingle();
        if (!existing || existing.user_id !== userId) {
          return jsonResponse({ error: 'Zeitraum nicht gefunden.' }, 404);
        }
        const { error: updateError } = await supabase
          .from('absences')
          .update({ from_date: body.fromDate, to_date: body.toDate, reason })
          .eq('id', body.absenceId);
        if (updateError) {
          if ((updateError as { code?: string }).code === '23P01') {
            return jsonResponse(
              { error: 'Dieser Zeitraum überschneidet sich mit einem anderen bestehenden Eintrag.' },
              409,
            );
          }
          throw updateError;
        }
        absenceId = body.absenceId;
      }

      const { error: syncError } = await supabase.rpc('sync_absence_period', {
        p_absence_id: absenceId,
        p_user_id: userId,
        p_from_date: body.fromDate,
        p_to_date: body.toDate,
        p_reason: reason,
      });
      if (syncError) throw syncError;

      const releaseGameIds = Array.isArray(body.releaseGameIds)
        ? body.releaseGameIds.filter((id): id is string => typeof id === 'string')
        : [];
      if (releaseGameIds.length > 0) {
        await releaseConfirmedGames(supabase, userId, releaseGameIds);
      }

      const { data: affectedRows } = await supabase
        .from('game_availability')
        .select('game_id')
        .eq('absence_id', absenceId)
        .eq('source', 'absence');
      const affectedGameIds = ((affectedRows ?? []) as { game_id: string }[]).map((r) => r.game_id);

      for (const gameId of affectedGameIds) {
        await checkAndNotifyFreeLane(supabase, gameId);
      }

      // Gebündelter Push nur beim Anlegen und nur, wenn mehrere Spiele betroffen sind --
      // bei einem einzelnen Spiel entfällt er komplett (das sieht man in der App).
      if (isCreate && affectedGameIds.length > 1) {
        const { data: actor } = await supabase.from('users').select('name').eq('id', userId).maybeSingle();
        await notifyOthersWithPref(supabase, userId, 'notify_absence_bundle', {
          title: '🏖️ Abwesenheit eingetragen',
          body: `${actor?.name ?? 'Jemand'} ist vom ${formatDateOnly(body.fromDate)}–${formatDateOnly(
            body.toDate,
          )} abwesend (${affectedGameIds.length} Heimspiele frei).`,
          url: '/Tigers_App/',
        });
      }

      return jsonResponse({ absenceId, affectedGames: affectedGameIds.length });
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
