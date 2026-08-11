import { describe, expect, it } from 'vitest';
import { tryReserve, tryRelease, type GameState } from '../supabase/functions/_shared/reservationLogic';

describe('tryReserve (Vertrag von reserve_game)', () => {
  it('reserviert ein freies Spiel', () => {
    const game: GameState = { holderUserId: null };
    expect(tryReserve(game, 'johnny')).toBe(true);
    expect(game.holderUserId).toBe('johnny');
  });

  it('verweigert ein bereits vergebenes Spiel -- "Zu langsam"-Fall', () => {
    const game: GameState = { holderUserId: 'domi' };
    expect(tryReserve(game, 'johnny')).toBe(false);
    expect(game.holderUserId).toBe('domi');
  });

  it('nur der erste von zwei gleichzeitigen Versuchen gewinnt', () => {
    const game: GameState = { holderUserId: null };
    const first = tryReserve(game, 'johnny');
    const second = tryReserve(game, 'domi');
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(game.holderUserId).toBe('johnny');
  });
});

describe('tryRelease (Vertrag von release_game)', () => {
  it('gibt ein eigenes Spiel frei', () => {
    const game: GameState = { holderUserId: 'ivana' };
    expect(tryRelease(game, 'ivana')).toBe(true);
    expect(game.holderUserId).toBeNull();
  });

  it('verweigert das Freigeben eines fremden Spiels', () => {
    const game: GameState = { holderUserId: 'ivana' };
    expect(tryRelease(game, 'johnny')).toBe(false);
    expect(game.holderUserId).toBe('ivana');
  });

  it('verweigert das Freigeben eines bereits freien Spiels', () => {
    const game: GameState = { holderUserId: null };
    expect(tryRelease(game, 'johnny')).toBe(false);
  });
});
