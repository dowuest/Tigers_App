import { useState } from 'react';
import { useGames } from '../hooks/useGames';
import { callFunction } from '../lib/functions';
import { formatDate, formatTime, formatWeekday } from '../lib/time';
import type { Game } from '../lib/types';

function localInputToISO(value: string): string {
  return new Date(value).toISOString();
}

function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Admin() {
  const [code, setCode] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const { games } = useGames();
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [opponent, setOpponent] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [isPlayoff, setIsPlayoff] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function unlock() {
    setUnlockError(null);
    if (code.trim().length === 0) {
      setUnlockError('Bitte Code eingeben.');
      return;
    }
    setUnlocked(true);
  }

  function startCreate() {
    setEditingId('new');
    setOpponent('');
    setStartsAt('');
    setIsPlayoff(true);
    setMessage(null);
  }

  function startEdit(game: Game) {
    setEditingId(game.id);
    setOpponent(game.opponent);
    setStartsAt(isoToLocalInput(game.starts_at));
    setIsPlayoff(game.is_playoff);
    setMessage(null);
  }

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      if (editingId === 'new') {
        await callFunction('admin-action', {
          adminCode: code,
          action: 'create',
          opponent,
          startsAt: localInputToISO(startsAt),
          isPlayoff,
        });
        setMessage('Spiel angelegt.');
      } else if (editingId) {
        await callFunction('admin-action', {
          adminCode: code,
          action: 'update',
          gameId: editingId,
          opponent,
          startsAt: localInputToISO(startsAt),
          isPlayoff,
        });
        setMessage('Spiel aktualisiert.');
      }
      setEditingId(null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(gameId: string, opponentLabel: string) {
    if (!window.confirm(`Spiel gegen ${opponentLabel} wirklich löschen?`)) return;
    setBusy(true);
    setMessage(null);
    try {
      await callFunction('admin-action', { adminCode: code, action: 'delete', gameId });
      setMessage('Spiel gelöscht.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  async function sendTestAll() {
    setBusy(true);
    setMessage(null);
    try {
      await callFunction('send-push', { target: 'all', adminCode: code });
      setMessage('Testbenachrichtigung an alle gesendet.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  if (!unlocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm text-center">
          <h1 className="font-display text-2xl font-bold text-tiger-yellow">Admin</h1>
          <p className="mt-2 text-sm text-white/60">Zugangscode zur Bestätigung eingeben.</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Zugangscode"
            className="mt-4 w-full rounded-2xl border border-white/15 bg-tiger-card px-4 py-3 text-center outline-none focus:border-tiger-yellow"
          />
          {unlockError && <p className="mt-2 text-sm text-red-400">{unlockError}</p>}
          <button
            onClick={unlock}
            className="mt-4 w-full rounded-2xl bg-tiger-yellow py-3 font-bold text-tiger-black active:scale-95"
          >
            Weiter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h1 className="font-display text-2xl font-bold text-tiger-yellow">Admin</h1>
      <p className="mt-1 text-xs text-white/40">Playoff-/Play-in-Spiele erfassen, bearbeiten, löschen.</p>

      {message && <div className="mt-4 rounded-xl bg-tiger-card p-3 text-sm text-tiger-ice">{message}</div>}

      <button
        onClick={sendTestAll}
        disabled={busy}
        className="mt-4 w-full rounded-2xl border border-white/15 py-2.5 text-sm font-medium text-white/80 active:scale-95 disabled:opacity-50"
      >
        Testbenachrichtigung an alle senden
      </button>

      <button
        onClick={startCreate}
        className="mt-4 w-full rounded-2xl bg-tiger-yellow py-3 font-bold text-tiger-black active:scale-95"
      >
        + Neues Spiel erfassen
      </button>

      {editingId && (
        <div className="mt-4 rounded-2xl bg-tiger-card p-4">
          <p className="text-sm font-semibold text-white">
            {editingId === 'new' ? 'Neues Spiel' : 'Spiel bearbeiten'}
          </p>
          <input
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            placeholder="Gegner"
            className="mt-3 w-full rounded-xl border border-white/15 bg-tiger-coal px-3 py-2.5 text-sm outline-none focus:border-tiger-yellow"
          />
          <input
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className="mt-2 w-full rounded-xl border border-white/15 bg-tiger-coal px-3 py-2.5 text-sm outline-none focus:border-tiger-yellow"
          />
          <p className="mt-1 text-[11px] text-white/40">
            Zeit in deiner lokalen Zeitzone -- für Admins in der Schweiz (Europe/Zurich) korrekt.
          </p>
          <label className="mt-2 flex items-center gap-2 text-sm text-white/70">
            <input type="checkbox" checked={isPlayoff} onChange={(e) => setIsPlayoff(e.target.checked)} />
            Playoff-Spiel
          </label>
          <div className="mt-3 flex gap-2">
            <button
              onClick={save}
              disabled={busy || !opponent || !startsAt}
              className="flex-1 rounded-xl bg-tiger-yellow py-2.5 text-sm font-bold text-tiger-black active:scale-95 disabled:opacity-50"
            >
              Speichern
            </button>
            <button
              onClick={() => setEditingId(null)}
              className="flex-1 rounded-xl border border-white/20 py-2.5 text-sm text-white/70 active:scale-95"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-2">
        {games.map((game) => (
          <div key={game.id} className="flex items-center justify-between gap-2 rounded-xl bg-tiger-card p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">
                {game.opponent} {game.is_playoff && <span className="text-tiger-yellow">Playoff</span>}
              </p>
              <p className="text-xs text-white/50">
                {formatWeekday(game.starts_at)} {formatDate(game.starts_at)} · {formatTime(game.starts_at)}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => startEdit(game)}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white/70"
              >
                Bearbeiten
              </button>
              <button
                onClick={() => remove(game.id, game.opponent)}
                className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-300"
              >
                Löschen
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
