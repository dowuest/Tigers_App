import { describe, expect, it } from 'vitest';
import { isWithinReminderWindow, reminderWindowBounds, tryClaimReminder } from '../supabase/functions/_shared/reminderLogic';

describe('isWithinReminderWindow', () => {
  const now = Date.parse('2026-10-17T00:00:00Z');

  it('ist ausserhalb des Fensters bei 3 Stunden Vorlauf', () => {
    const startsAt = new Date(now + 180 * 60_000).toISOString();
    expect(isWithinReminderWindow(now, startsAt)).toBe(false);
  });

  it('ist innerhalb des Fensters bei 2 Stunden Vorlauf', () => {
    const startsAt = new Date(now + 120 * 60_000).toISOString();
    expect(isWithinReminderWindow(now, startsAt)).toBe(true);
  });

  it('greift an den exakten Fenstergrenzen (110/130 Min.)', () => {
    expect(isWithinReminderWindow(now, new Date(now + 110 * 60_000).toISOString())).toBe(true);
    expect(isWithinReminderWindow(now, new Date(now + 130 * 60_000).toISOString())).toBe(true);
    expect(isWithinReminderWindow(now, new Date(now + 109 * 60_000).toISOString())).toBe(false);
    expect(isWithinReminderWindow(now, new Date(now + 131 * 60_000).toISOString())).toBe(false);
  });

  it('ist nach Spielbeginn nicht mehr fällig', () => {
    const startsAt = new Date(now - 10 * 60_000).toISOString();
    expect(isWithinReminderWindow(now, startsAt)).toBe(false);
  });
});

describe('reminderWindowBounds', () => {
  it('liefert Start/Ende passend zu den Minuten-Konstanten', () => {
    const now = Date.parse('2026-10-17T00:00:00Z');
    const { start, end } = reminderWindowBounds(now);
    expect(start).toBe(new Date(now + 110 * 60_000).toISOString());
    expect(end).toBe(new Date(now + 130 * 60_000).toISOString());
  });
});

describe('tryClaimReminder (Idempotenz)', () => {
  it('der erste Aufruf (pg_cron ODER GitHub-Actions-Fallback) claimt und sendet', () => {
    const game = { reminderSent: false };
    expect(tryClaimReminder(game)).toBe(true);
    expect(game.reminderSent).toBe(true);
  });

  it('ein zweiter Aufruf für dasselbe Spiel sendet nicht nochmal', () => {
    const game = { reminderSent: false };
    tryClaimReminder(game); // z.B. pg_cron zuerst
    expect(tryClaimReminder(game)).toBe(false); // GitHub-Actions-Fallback 5 Min. später
  });
});
