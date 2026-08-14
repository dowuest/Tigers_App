// Reine JS-Spiegelung der Semantik aus supabase/migrations/0007_absences.sql
// (sync_absence_period/set_manual_availability/reserve_game-Erweiterung/Freie-Bahn-Claim).
// Wird von tests/availabilityLogic.test.ts geprüft, nicht von den Edge Functions selbst
// verwendet (die rufen echt die SQL-Funktionen per RPC auf) -- siehe reservationLogic.ts
// für dasselbe Muster.

export interface AvailabilityRow {
  gameId: string;
  userId: string;
  status: 'unavailable' | 'available';
  source: 'manual' | 'absence';
  absenceId: string | null;
}

// Mirrors sync_absence_period(): löscht nur die eigenen 'absence'-Zeilen dieses Zeitraums
// und schreibt sie neu -- eine bestehende manuelle Zeile (source = 'manual') wird beim
// Konflikt einfach übersprungen, das ist der Kern der "manuell sticht Zeitraum"-Regel.
export function applyAbsenceSync(
  rows: AvailabilityRow[],
  absenceId: string,
  gameIds: string[],
  userId: string,
): AvailabilityRow[] {
  const next = rows.filter((r) => !(r.absenceId === absenceId && r.source === 'absence'));
  for (const gameId of gameIds) {
    const idx = next.findIndex((r) => r.gameId === gameId && r.userId === userId);
    if (idx === -1) {
      next.push({ gameId, userId, status: 'unavailable', source: 'absence', absenceId });
    } else if (next[idx].source !== 'manual') {
      next[idx] = { ...next[idx], status: 'unavailable', source: 'absence', absenceId };
    }
  }
  return next;
}

// Mirrors set_manual_availability(): schreibt IMMER eine explizite Zeile, auch beim
// Zurücksetzen auf verfügbar -- nur eine explizite manuelle Zeile blockiert einen späteren
// Zeitraum-Sync zuverlässig (applyAbsenceSync prüft source, nicht "Zeile fehlt").
export function applyManualToggle(
  rows: AvailabilityRow[],
  gameId: string,
  userId: string,
  status: 'available' | 'unavailable',
): AvailabilityRow[] {
  const row: AvailabilityRow = { gameId, userId, status, source: 'manual', absenceId: null };
  const idx = rows.findIndex((r) => r.gameId === gameId && r.userId === userId);
  if (idx === -1) return [...rows, row];
  const next = [...rows];
  next[idx] = row;
  return next;
}

export function effectiveStatus(
  rows: AvailabilityRow[],
  gameId: string,
  userId: string,
): 'available' | 'unavailable' {
  return rows.find((r) => r.gameId === gameId && r.userId === userId)?.status ?? 'available';
}

// Mirrors (g.starts_at at time zone 'Europe/Zurich')::date between p_from_date and p_to_date --
// die eigentliche Randtag-Falle ist die Winterzeit-Umstellung Ende Oktober, wo ein Spiel um
// 19:45 lokal je nach Offset auf den "falschen" UTC-Tag fallen kann.
export function isGameInZurichDateRange(startsAtIso: string, fromDate: string, toDate: string): boolean {
  const zurichDateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(
    new Date(startsAtIso),
  );
  return zurichDateKey >= fromDate && zurichDateKey <= toDate;
}

export interface HeldGameState {
  holderUserId: string | null;
}

// Mirrors release_game_and_mark_absent(): Freigabe und Verfügbarkeits-Zeile passieren
// zusammen oder gar nicht -- kein Zwischenzustand, in dem das Spiel frei ist, aber die
// Abwesenheit noch fehlt (oder umgekehrt).
export function tryReleaseAndMarkAbsent(
  game: HeldGameState,
  rows: AvailabilityRow[],
  gameId: string,
  userId: string,
): { released: boolean; rows: AvailabilityRow[] } {
  if (game.holderUserId !== userId) {
    return { released: false, rows };
  }
  game.holderUserId = null;
  return { released: true, rows: applyManualToggle(rows, gameId, userId, 'unavailable') };
}

export interface FreeLaneGameState {
  holderUserId: string | null;
  freeLaneNotifiedUserId: string | null;
}

// Mirrors die atomare UPDATE games SET free_lane_notified_user_id = $user
// WHERE id = $game AND free_lane_notified_user_id IS DISTINCT FROM $user-Klausel:
// derselbe verbleibende User wird für denselben freien Zustand nie zweimal benachrichtigt.
export function tryClaimFreeLane(game: FreeLaneGameState, userId: string): boolean {
  if (game.holderUserId !== null) return false;
  if (game.freeLaneNotifiedUserId === userId) return false;
  game.freeLaneNotifiedUserId = userId;
  return true;
}

// Trifft die Freie-Bahn-Bedingung nicht mehr zu (0 oder 2+ verfügbar), wird das Flag
// zurückgesetzt, damit ein späterer erneuter Freie-Bahn-Zustand wieder pushen darf.
export function resetFreeLaneIfNotApplicable(game: FreeLaneGameState, remainingAvailableCount: number): void {
  if (remainingAvailableCount !== 1 && game.freeLaneNotifiedUserId !== null) {
    game.freeLaneNotifiedUserId = null;
  }
}
