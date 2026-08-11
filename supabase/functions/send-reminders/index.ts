// Wird per pg_cron+pg_net (alle 10 Min.) UND per GitHub-Actions-Fallback (alle 15 Min.)
// aufgerufen -- beide dürfen das, weil die Idempotenz hier drin steckt, nicht beim Aufrufer:
// jedes fällige Spiel wird atomar per UPDATE...WHERE reminder_sent = false geclaimt, bevor
// gepusht wird. Wer zuerst committet, gewinnt; der andere Trigger findet nichts mehr zu tun.
//
// Kein device_token (kein Gerät ruft das auf) -- stattdessen ein gemeinsames Secret im Header,
// geprüft gegen CRON_SECRET. Diese Function muss darum mit --no-verify-jwt deployed werden
// (siehe SETUP.md), sonst blockt Supabase den Aufruf schon vor unserem eigenen Check.
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { notifyUser } from '../_shared/push.ts';
import { formatTimeOnly } from '../_shared/format.ts';
import { isWithinReminderWindow, reminderWindowBounds } from '../_shared/reminderLogic.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const expectedSecret = Deno.env.get('CRON_SECRET');
  const providedSecret = req.headers.get('x-cron-secret');
  if (!expectedSecret || providedSecret !== expectedSecret) {
    return jsonResponse({ error: 'Nicht autorisiert.' }, 401);
  }

  try {
    const supabase = supabaseAdmin();
    const now = Date.now();
    const { start: windowStart, end: windowEnd } = reminderWindowBounds(now);

    const { data: dueGames, error } = await supabase
      .from('games')
      .select('id, starts_at, opponent, holder_user_id')
      .not('holder_user_id', 'is', null)
      .eq('reminder_sent', false)
      .gte('starts_at', windowStart)
      .lte('starts_at', windowEnd);

    if (error) throw error;

    let sent = 0;
    for (const game of dueGames ?? []) {
      // Defensive Doppelprüfung gegen die SQL-Range (Uhrzeit-Drift zwischen Cron-Tick und
      // Query-Ausführung) -- billig und verhindert Pushs hauchdünn ausserhalb des Fensters.
      if (!isWithinReminderWindow(now, game.starts_at)) continue;

      const { data: claimed } = await supabase
        .from('games')
        .update({ reminder_sent: true })
        .eq('id', game.id)
        .eq('reminder_sent', false)
        .select('id')
        .maybeSingle();

      if (!claimed) continue;

      await notifyUser(supabase, game.holder_user_id as string, {
        title: '🐯 Heute ist dein Spiel!',
        body: `Heute Abend gehörst du der Ilfishalle! SCL Tigers – ${game.opponent}, ${formatTimeOnly(
          game.starts_at,
        )}. Los geht's.`,
        url: `/Tigers_App/?game=${game.id}`,
      });
      sent += 1;
    }

    return jsonResponse({ checked: dueGames?.length ?? 0, sent });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unbekannter Fehler' }, 500);
  }
});
