import { useMemo, useState } from 'react';
import { callFunction } from '../lib/functions';
import { isGameInZurichDateRange } from '../lib/availability';
import { formatDate, formatWeekday, isPast } from '../lib/time';
import type { Absence, Game } from '../lib/types';

interface AbsenceFormProps {
  games: Game[];
  currentUserId: string;
  existing?: Absence;
  onDone: () => void;
  onCancel: () => void;
}

export default function AbsenceForm({ games, currentUserId, existing, onDone, onCancel }: AbsenceFormProps) {
  const [fromDate, setFromDate] = useState(existing?.from_date ?? '');
  const [toDate, setToDate] = useState(existing?.to_date ?? '');
  const [reason, setReason] = useState(existing?.reason ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const overlappingHeld = useMemo(() => {
    if (!fromDate || !toDate || toDate < fromDate) return [];
    return games.filter(
      (g) => !isPast(g.starts_at) && g.holder_user_id === currentUserId && isGameInZurichDateRange(g.starts_at, fromDate, toDate),
    );
  }, [games, currentUserId, fromDate, toDate]);

  function toggleSelected(gameId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  }

  async function save() {
    setError(null);
    if (!fromDate || !toDate) {
      setError('Von und Bis sind erforderlich.');
      return;
    }
    if (toDate < fromDate) {
      setError('Bis darf nicht vor Von liegen.');
      return;
    }
    setBusy(true);
    try {
      await callFunction('absence-period', {
        action: existing ? 'update' : 'create',
        absenceId: existing?.id,
        fromDate,
        toDate,
        reason: reason.trim() || undefined,
        releaseGameIds: [...selected],
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-tiger-card p-4">
      <p className="text-sm font-semibold text-white">{existing ? 'Abwesenheit bearbeiten' : 'Abwesenheit eintragen'}</p>

      <div className="mt-3 flex gap-2">
        <div className="flex-1">
          <label className="text-[11px] text-white/40">Von</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-tiger-coal px-3 py-2.5 text-sm text-white outline-none focus:border-tiger-yellow"
          />
        </div>
        <div className="flex-1">
          <label className="text-[11px] text-white/40">Bis</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-tiger-coal px-3 py-2.5 text-sm text-white outline-none focus:border-tiger-yellow"
          />
        </div>
      </div>

      <input
        value={reason}
        onChange={(e) => setReason(e.target.value.slice(0, 40))}
        placeholder="Grund (optional, max. 40 Zeichen)"
        maxLength={40}
        className="mt-2 w-full rounded-xl border border-white/15 bg-tiger-coal px-3 py-2.5 text-sm outline-none focus:border-tiger-yellow"
      />

      {overlappingHeld.length > 0 && (
        <div className="mt-3 rounded-xl border border-tiger-yellow/30 bg-tiger-yellow/5 p-3">
          <p className="text-xs text-white/70">
            Du bist für {overlappingHeld.length} {overlappingHeld.length === 1 ? 'Spiel' : 'Spiele'} in diesem
            Zeitraum eingetragen — auch freigeben?
          </p>
          <div className="mt-2 flex flex-col gap-1.5">
            {overlappingHeld.map((g) => (
              <label key={g.id} className="flex items-center gap-2 text-xs text-white/80">
                <input type="checkbox" checked={selected.has(g.id)} onChange={() => toggleSelected(g.id)} />
                {g.opponent} · {formatWeekday(g.starts_at)} {formatDate(g.starts_at)}
              </label>
            ))}
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}

      <div className="mt-3 flex gap-2">
        <button
          onClick={save}
          disabled={busy || !fromDate || !toDate}
          className="flex-1 rounded-xl bg-tiger-yellow py-2.5 text-sm font-bold text-tiger-black active:scale-95 disabled:opacity-50"
        >
          {busy ? '...' : 'Speichern'}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 rounded-xl border border-white/20 py-2.5 text-sm text-white/70 active:scale-95"
        >
          Abbrechen
        </button>
      </div>
    </div>
  );
}
