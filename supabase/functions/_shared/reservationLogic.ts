// Reine JS-Spiegelung der Semantik aus supabase/migrations/0002_reservation_functions.sql
// (reserve_game/release_game). Die echte Atomarität kommt aus Postgres' Zeilen-Lock bei der
// UPDATE...WHERE-Klausel und lässt sich nicht sinnvoll in einem Single-Thread-Test simulieren --
// dieses Modul testet stattdessen den Vertrag: welcher Aufruf gewinnt, welcher nicht, in welcher
// Reihenfolge. Wird von tests/reservationLogic.test.ts geprüft, nicht von den Edge Functions
// selbst verwendet (die rufen echt die SQL-Funktion per RPC auf).
export interface GameState {
  holderUserId: string | null;
}

export function tryReserve(game: GameState, userId: string): boolean {
  if (game.holderUserId !== null) return false;
  game.holderUserId = userId;
  return true;
}

export function tryRelease(game: GameState, userId: string): boolean {
  if (game.holderUserId !== userId) return false;
  game.holderUserId = null;
  return true;
}
