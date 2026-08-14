import type { AuthedUser } from './device';
import type { Availability, Game } from './types';

export function getEffectiveStatus(
  gameId: string,
  userId: string,
  rows: Availability[],
): 'available' | 'unavailable' {
  return rows.find((r) => r.game_id === gameId && r.user_id === userId)?.status ?? 'available';
}

export function getReason(gameId: string, userId: string, rows: Availability[]): string | null {
  return rows.find((r) => r.game_id === gameId && r.user_id === userId)?.reason ?? null;
}

export interface GameAvailabilitySummary {
  unavailableUsers: AuthedUser[];
  availableCount: number;
  // Frei + genau eine Person verfügbar + diese Person ist gerade die/der Betrachtende.
  freeLane: boolean;
  // Frei + niemand verfügbar -- die Karte "verfällt", falls niemand kurzfristig doch kann.
  nobodyCan: boolean;
  imAvailable: boolean;
}

// Spiegelt _shared/availabilityLogic.ts:isGameInZurichDateRange (bzw. das Postgres-Äquivalent
// in sync_absence_period) fürs Frontend -- fürs Überschneidungs-Checklisting beim Anlegen eines
// Ferienzeitraums, ohne dafür einen Server-Roundtrip zu brauchen (games ist schon geladen).
export function isGameInZurichDateRange(startsAtIso: string, fromDate: string, toDate: string): boolean {
  const zurichDateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(
    new Date(startsAtIso),
  );
  return zurichDateKey >= fromDate && zurichDateKey <= toDate;
}

export function summarizeGameAvailability(
  game: Game,
  users: AuthedUser[],
  rows: Availability[],
  currentUserId: string,
): GameAvailabilitySummary {
  const isFree = game.holder_user_id === null;
  const statusByUser = new Map(users.map((u) => [u.id, getEffectiveStatus(game.id, u.id, rows)]));
  const unavailableUsers = users.filter((u) => statusByUser.get(u.id) === 'unavailable');
  const availableCount = users.length - unavailableUsers.length;
  const iAmAvailable = statusByUser.get(currentUserId) !== 'unavailable';

  return {
    unavailableUsers,
    availableCount,
    freeLane: isFree && availableCount === 1 && iAmAvailable,
    nobodyCan: isFree && availableCount === 0,
    imAvailable: iAmAvailable,
  };
}
