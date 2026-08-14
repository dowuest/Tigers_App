// deno-lint-ignore-file no-explicit-any
// Wird nach jeder Aktion aufgerufen, die die Verfügbarkeit für ein Spiel ändern kann
// (set-absence, absence-period, release-game): prüft, ob genau eine Person übrig bleibt,
// die ein freies Spiel noch nehmen könnte ("Freie Bahn"), und pusht ihr das genau einmal.
// Idempotenz über games.free_lane_notified_user_id -- gleiches Claim-Muster wie
// reminder_sent bei den Erinnerungen, nur mit einem User statt einem Boolean als Wert.
import { notifyUserWithPref } from './push.ts';
import { formatGameDateShort } from './format.ts';

const FREE_LANE_MIN_HOURS_AHEAD = 3;

export async function checkAndNotifyFreeLane(supabase: any, gameId: string): Promise<void> {
  const { data: game } = await supabase
    .from('games')
    .select('id, starts_at, opponent, holder_user_id, free_lane_notified_user_id')
    .eq('id', gameId)
    .maybeSingle();

  if (!game || game.holder_user_id !== null) return;

  const { data: users } = await supabase.from('users').select('id, name');
  const { data: availabilityRows } = await supabase
    .from('game_availability')
    .select('user_id, status')
    .eq('game_id', gameId);

  const statusByUser = new Map<string, string>((availabilityRows ?? []).map((r: any) => [r.user_id, r.status]));
  const allUsers = (users ?? []) as { id: string; name: string }[];
  const available = allUsers.filter((u) => (statusByUser.get(u.id) ?? 'available') === 'available');

  if (available.length !== 1) {
    // Bedingung entfällt (0 oder 2+ verfügbar) -- Flag zurücksetzen, damit ein späterer
    // erneuter Freie-Bahn-Zustand wieder pushen darf.
    if (game.free_lane_notified_user_id !== null) {
      await supabase.from('games').update({ free_lane_notified_user_id: null }).eq('id', gameId);
    }
    return;
  }

  const remainingUserId = available[0].id;
  if (game.free_lane_notified_user_id === remainingUserId) return;

  const hoursAhead = (new Date(game.starts_at).getTime() - Date.now()) / 3_600_000;
  if (hoursAhead < FREE_LANE_MIN_HOURS_AHEAD) return;

  // IS DISTINCT FROM per .or() nachgebildet: .neq() würde bei NULL (noch nie geclaimt)
  // wegen SQL-Dreiwertlogik nie zuschlagen.
  const { data: claimed } = await supabase
    .from('games')
    .update({ free_lane_notified_user_id: remainingUserId })
    .eq('id', gameId)
    .or(`free_lane_notified_user_id.is.null,free_lane_notified_user_id.neq.${remainingUserId}`)
    .select('id')
    .maybeSingle();

  if (!claimed) return;

  const otherNames = allUsers.filter((u) => u.id !== remainingUserId).map((u) => u.name);
  const otherNamesText = otherNames.length > 0 ? otherNames.join(' und ') : 'Die anderen beiden';

  await notifyUserWithPref(supabase, remainingUserId, 'notify_free_lane', {
    title: '🎯 Freie Bahn',
    body: `Freie Bahn am ${formatGameDateShort(game.starts_at)} gegen ${game.opponent} — ${otherNamesText} ${
      otherNames.length === 1 ? 'kann' : 'können beide'
    } nicht. Die Karte gehört dir, wenn du willst.`,
    url: `/Tigers_App/?game=${game.id}`,
  });
}
