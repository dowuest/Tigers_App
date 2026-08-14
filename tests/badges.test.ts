import { describe, expect, it } from 'vitest';
import { computeBadges, currentStreak } from '../src/lib/badges';
import type { Game } from '../src/lib/types';

const U1 = 'user-1';
const U2 = 'user-2';

function game(id: string, opponent: string, startsAt: string, holder: string | null, isPlayoff = false): Game {
  return {
    id,
    game_no: 1,
    starts_at: startsAt,
    opponent,
    is_playoff: isPlayoff,
    holder_user_id: holder,
    holder_since: null,
    reminder_sent: false,
    holder: null,
  };
}

describe('computeBadges', () => {
  const games: Game[] = [
    game('g1', 'SC Bern', '2026-10-17T19:45:00+02:00', U1),
    game('g2', 'HC Davos', '2026-12-05T19:45:00+01:00', U1), // Samstag
    game('g3', 'EV Zug', '2026-12-06T15:45:00+01:00', U1), // Sonntag danach -> Doppelpack
    game('g4', 'ZSC Lions', '2026-11-14T19:45:00+01:00', U1),
    game('g5', 'HC Lugano', '2026-11-20T19:45:00+01:00', U2),
    game('g6', 'HC Ajoie', '2027-04-01T19:45:00+02:00', U1, true),
  ];

  const events = [
    { id: 'e1', game_id: 'g1', user_id: U1, type: 'reserve' as const, created_at: '2026-08-01T00:00:00Z' },
    { id: 'e2', game_id: 'g2', user_id: U1, type: 'reserve' as const, created_at: '2026-12-01T00:00:00Z' },
    { id: 'e3', game_id: 'g3', user_id: U1, type: 'reserve' as const, created_at: '2026-12-01T00:00:00Z' },
    { id: 'e4', game_id: 'g4', user_id: U1, type: 'reserve' as const, created_at: '2026-11-10T00:00:00Z' },
    { id: 'e5', game_id: 'g5', user_id: U2, type: 'reserve' as const, created_at: '2026-11-15T00:00:00Z' },
    { id: 'e6', game_id: 'g6', user_id: U1, type: 'reserve' as const, created_at: '2026-08-01T00:00:00Z' },
    { id: 'e7', game_id: 'g1', user_id: U2, type: 'release' as const, created_at: '2026-08-02T00:00:00Z' },
  ];

  const badgeById = (id: string) => computeBadges(games, events, U1).find((b) => b.id === id);

  it('Derby-Held: Spiel gegen SC Bern reserviert', () => {
    expect(badgeById('derby-held')?.earned).toBe(true);
  });

  it('Wintersoldat: Spiel im Dezember reserviert', () => {
    expect(badgeById('wintersoldat')?.earned).toBe(true);
  });

  it('Frühbucher: mehr als 30 Tage im Voraus reserviert (g6, 8 Monate vorher)', () => {
    expect(badgeById('fruehbucher')?.earned).toBe(true);
  });

  it('Selbstlos: U1 hat nichts freigegeben, nur U2', () => {
    expect(badgeById('selbstlos')?.earned).toBe(false);
  });

  it('Doppelpack: g2 (Sa) + g3 (So) direkt hintereinander', () => {
    expect(badgeById('doppelpack')?.earned).toBe(true);
  });

  it('Playoff-Ready: g6 ist ein Playoff-Spiel', () => {
    expect(badgeById('playoff-ready')?.earned).toBe(true);
  });

  it('leere Daten ergeben keine verdienten Badges', () => {
    const empty = computeBadges([], [], U1);
    expect(empty.every((b) => !b.earned)).toBe(true);
  });
});

describe('computeBadges: Abwesenheit', () => {
  const games: Game[] = [game('g1', 'SC Bern', '2026-10-17T19:45:00+02:00', U1)];

  it('Vorausdenker: Abwesenheit mehr als 14 Tage vor dem Spiel eingetragen', () => {
    const availability = [
      {
        id: 'a1',
        game_id: 'g1',
        user_id: U1,
        status: 'unavailable' as const,
        source: 'manual' as const,
        reason: null,
        absence_id: null,
        created_at: '2026-09-01T00:00:00Z', // 46 Tage vorher
        updated_at: '2026-09-01T00:00:00Z',
      },
    ];
    const badge = computeBadges(games, [], U1, availability).find((b) => b.id === 'vorausdenker');
    expect(badge?.earned).toBe(true);
  });

  it('Vorausdenker: nicht verdient bei kurzfristiger Markierung (<14 Tage)', () => {
    const availability = [
      {
        id: 'a1',
        game_id: 'g1',
        user_id: U1,
        status: 'unavailable' as const,
        source: 'manual' as const,
        reason: null,
        absence_id: null,
        created_at: '2026-10-10T00:00:00Z', // 7 Tage vorher
        updated_at: '2026-10-10T00:00:00Z',
      },
    ];
    const badge = computeBadges(games, [], U1, availability).find((b) => b.id === 'vorausdenker');
    expect(badge?.earned).toBe(false);
  });

  it('Freie Bahn: Badge nur, wenn via_free_lane beim eigenen reserve-Event gesetzt ist', () => {
    const events = [
      { id: 'e1', game_id: 'g1', user_id: U1, type: 'reserve' as const, created_at: '2026-08-01T00:00:00Z', via_free_lane: true },
    ];
    expect(computeBadges(games, events, U1).find((b) => b.id === 'freie-bahn')?.earned).toBe(true);
  });

  it('Freie Bahn: nicht verdient bei normaler Reservation', () => {
    const events = [
      { id: 'e1', game_id: 'g1', user_id: U1, type: 'reserve' as const, created_at: '2026-08-01T00:00:00Z', via_free_lane: false },
    ];
    expect(computeBadges(games, events, U1).find((b) => b.id === 'freie-bahn')?.earned).toBe(false);
  });
});

describe('currentStreak', () => {
  it('zählt aufeinanderfolgende gehaltene Spiele in Spielplan-Reihenfolge', () => {
    const games: Game[] = [
      game('a', 'X', '2026-01-01T19:00:00Z', U1),
      game('b', 'X', '2026-01-05T19:00:00Z', U1),
      game('c', 'X', '2026-01-10T19:00:00Z', U2), // unterbricht die Serie
      game('d', 'X', '2026-01-15T19:00:00Z', U1),
      game('e', 'X', '2026-01-20T19:00:00Z', U1),
      game('f', 'X', '2026-01-25T19:00:00Z', U1),
    ];
    expect(currentStreak(games, U1)).toBe(3);
  });

  it('ist 0 ohne gehaltene Spiele', () => {
    expect(currentStreak([], U1)).toBe(0);
  });
});
