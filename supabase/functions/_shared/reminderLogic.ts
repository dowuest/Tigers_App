// Reine Logik ohne Deno-/DB-Abhängigkeiten -- direkt mit Vitest testbar (siehe tests/).
export const REMINDER_WINDOW_START_MINUTES = 110;
export const REMINDER_WINDOW_END_MINUTES = 130;

export function reminderWindowBounds(
  nowMs: number,
  windowStartMinutes = REMINDER_WINDOW_START_MINUTES,
  windowEndMinutes = REMINDER_WINDOW_END_MINUTES,
): { start: string; end: string } {
  return {
    start: new Date(nowMs + windowStartMinutes * 60_000).toISOString(),
    end: new Date(nowMs + windowEndMinutes * 60_000).toISOString(),
  };
}

export function isWithinReminderWindow(
  nowMs: number,
  startsAtIso: string,
  windowStartMinutes = REMINDER_WINDOW_START_MINUTES,
  windowEndMinutes = REMINDER_WINDOW_END_MINUTES,
): boolean {
  const minutesUntilStart = (new Date(startsAtIso).getTime() - nowMs) / 60_000;
  return minutesUntilStart >= windowStartMinutes && minutesUntilStart <= windowEndMinutes;
}

// Modelliert exakt die Semantik von "UPDATE games SET reminder_sent = true
// WHERE id = $1 AND reminder_sent = false" -- der zweite Aufruf (egal ob von pg_cron
// oder dem GitHub-Actions-Fallback) findet das Flag bereits gesetzt vor und claimt nicht.
export function tryClaimReminder(game: { reminderSent: boolean }): boolean {
  if (game.reminderSent) return false;
  game.reminderSent = true;
  return true;
}
