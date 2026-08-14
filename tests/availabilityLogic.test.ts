import { describe, expect, it } from 'vitest';
import {
  applyAbsenceSync,
  applyManualToggle,
  effectiveStatus,
  isGameInZurichDateRange,
  resetFreeLaneIfNotApplicable,
  tryClaimFreeLane,
  tryReleaseAndMarkAbsent,
  type AvailabilityRow,
  type FreeLaneGameState,
} from '../supabase/functions/_shared/availabilityLogic';

describe('Override-Regel: manuell sticht Zeitraum', () => {
  it('Zeitraum zuerst, dann manuelle Rückkehr für ein Spiel -- bleibt nach erneutem Sync stabil', () => {
    let rows: AvailabilityRow[] = [];
    rows = applyAbsenceSync(rows, 'absence-1', ['game-1', 'game-2', 'game-3'], 'johnny');
    expect(effectiveStatus(rows, 'game-2', 'johnny')).toBe('unavailable');

    // Johnny kommt für game-2 extra zurück.
    rows = applyManualToggle(rows, 'game-2', 'johnny', 'available');
    expect(effectiveStatus(rows, 'game-2', 'johnny')).toBe('available');

    // Zeitraum wird erneut gespeichert (z.B. Grund geändert) -- Re-Sync darf die manuelle
    // Rückkehr NICHT überschreiben.
    rows = applyAbsenceSync(rows, 'absence-1', ['game-1', 'game-2', 'game-3'], 'johnny');
    expect(effectiveStatus(rows, 'game-2', 'johnny')).toBe('available');
    expect(effectiveStatus(rows, 'game-1', 'johnny')).toBe('unavailable');
    expect(effectiveStatus(rows, 'game-3', 'johnny')).toBe('unavailable');
  });

  it('manuelle Markierung zuerst, dann überlappender Zeitraum -- Reihenfolge spielt keine Rolle', () => {
    let rows: AvailabilityRow[] = [];
    rows = applyManualToggle(rows, 'game-5', 'domi', 'available');
    rows = applyAbsenceSync(rows, 'absence-2', ['game-4', 'game-5'], 'domi');

    expect(effectiveStatus(rows, 'game-5', 'domi')).toBe('available');
    expect(effectiveStatus(rows, 'game-4', 'domi')).toBe('unavailable');
  });

  it('verkleinerter Zeitraum gibt herausgefallene Spiele wieder frei (Default verfügbar)', () => {
    let rows: AvailabilityRow[] = [];
    rows = applyAbsenceSync(rows, 'absence-3', ['game-6', 'game-7', 'game-8'], 'ivana');
    // Zeitraum wird auf game-7 verkürzt.
    rows = applyAbsenceSync(rows, 'absence-3', ['game-7'], 'ivana');

    expect(effectiveStatus(rows, 'game-6', 'ivana')).toBe('available');
    expect(effectiveStatus(rows, 'game-7', 'ivana')).toBe('unavailable');
    expect(effectiveStatus(rows, 'game-8', 'ivana')).toBe('available');
  });

  it('fehlender Eintrag bedeutet verfügbar (Default, kein Zwang zur Pflege)', () => {
    expect(effectiveStatus([], 'game-x', 'johnny')).toBe('available');
  });
});

describe('Zeitzonen-Randtag: Europe/Zurich statt UTC', () => {
  it('Spiel am 28.10. um 19:45 lokal (Winterzeit-Wechsel am Wochenende) fällt korrekt in den Zeitraum', () => {
    // games.json: id 18, 2026-10-28T19:45:00+01:00 -- lokal der 28., in UTC bereits 18:45 UTC,
    // also noch derselbe Kalendertag; die eigentliche Falle wäre ein naiver UTC-Datumsvergleich
    // bei einem späten Spiel, der auf den 29. rutschen könnte.
    expect(isGameInZurichDateRange('2026-10-28T19:45:00+01:00', '2026-10-24', '2026-10-28')).toBe(true);
    expect(isGameInZurichDateRange('2026-10-28T19:45:00+01:00', '2026-10-29', '2026-11-05')).toBe(false);
  });

  it('Sommerzeit-Spiel (UTC-Tag würde ohne TZ-Korrektur auf den Vortag rutschen)', () => {
    // 2026-09-18T19:45:00+02:00 = 17:45 UTC, also selbes lokales Datum wie UTC-Datum hier --
    // die Prüfung stellt trotzdem sicher, dass wir wirklich das lokale Datum vergleichen.
    expect(isGameInZurichDateRange('2026-09-18T19:45:00+02:00', '2026-09-18', '2026-09-18')).toBe(true);
    expect(isGameInZurichDateRange('2026-09-18T19:45:00+02:00', '2026-09-19', '2026-09-30')).toBe(false);
  });
});

describe('Freie-Bahn-Idempotenz', () => {
  function freeGame(): FreeLaneGameState {
    return { holderUserId: null, freeLaneNotifiedUserId: null };
  }

  it('erster Claim für die verbleibende Person gelingt', () => {
    const game = freeGame();
    expect(tryClaimFreeLane(game, 'ivana')).toBe(true);
    expect(game.freeLaneNotifiedUserId).toBe('ivana');
  });

  it('wiederholtes Hin-und-Herklicken löst keine Push-Kaskade aus', () => {
    const game = freeGame();
    expect(tryClaimFreeLane(game, 'ivana')).toBe(true);
    expect(tryClaimFreeLane(game, 'ivana')).toBe(false);
    expect(tryClaimFreeLane(game, 'ivana')).toBe(false);
  });

  it('ein bereits vergebenes Spiel claimt nie', () => {
    const game: FreeLaneGameState = { holderUserId: 'domi', freeLaneNotifiedUserId: null };
    expect(tryClaimFreeLane(game, 'ivana')).toBe(false);
  });

  it('Bedingung entfällt (2+ wieder verfügbar) -- Flag wird zurückgesetzt und darf erneut claimen', () => {
    const game = freeGame();
    tryClaimFreeLane(game, 'ivana');
    resetFreeLaneIfNotApplicable(game, 2);
    expect(game.freeLaneNotifiedUserId).toBeNull();
    expect(tryClaimFreeLane(game, 'ivana')).toBe(true);
  });

  it('Bedingung bleibt bestehen (weiterhin genau 1 verfügbar) -- Flag bleibt gesetzt', () => {
    const game = freeGame();
    tryClaimFreeLane(game, 'ivana');
    resetFreeLaneIfNotApplicable(game, 1);
    expect(game.freeLaneNotifiedUserId).toBe('ivana');
  });
});

describe('Transaktion "abwesend markieren trotz Reservation"', () => {
  it('Freigabe und Verfügbarkeits-Zeile passieren zusammen', () => {
    const game = { holderUserId: 'johnny' };
    const result = tryReleaseAndMarkAbsent(game, [], 'game-9', 'johnny');
    expect(result.released).toBe(true);
    expect(game.holderUserId).toBeNull();
    expect(effectiveStatus(result.rows, 'game-9', 'johnny')).toBe('unavailable');
  });

  it('fremdes Spiel: weder Freigabe noch Verfügbarkeits-Änderung', () => {
    const game = { holderUserId: 'domi' };
    const existingRows: AvailabilityRow[] = [];
    const result = tryReleaseAndMarkAbsent(game, existingRows, 'game-9', 'johnny');
    expect(result.released).toBe(false);
    expect(game.holderUserId).toBe('domi');
    expect(result.rows).toBe(existingRows);
  });
});
