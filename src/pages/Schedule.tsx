import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGames } from '../hooks/useGames';
import { useAvailability } from '../hooks/useAvailability';
import { useUsers } from '../hooks/useUsers';
import { useAuth } from '../context/AuthContext';
import { callFunction, FunctionCallError } from '../lib/functions';
import { isPast } from '../lib/time';
import { getEffectiveStatus, summarizeGameAvailability } from '../lib/availability';
import GameCard from '../components/GameCard';
import NextGameBanner from '../components/NextGameBanner';
import AbsenceForm from '../components/AbsenceForm';
import type { Game } from '../lib/types';

type Filter = 'all' | 'free' | 'mine' | 'freeForMe';

const FILTER_LABELS: Record<Filter, string> = {
  all: 'Alle',
  free: 'Frei',
  mine: 'Meine',
  freeForMe: 'Für mich frei',
};

export default function Schedule() {
  const { games, loading, error } = useGames();
  const { availability } = useAvailability();
  const { users } = useUsers();
  const { auth } = useAuth();
  const [searchParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('all');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [absencePendingId, setAbsencePendingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [stampedId, setStampedId] = useState<string | null>(null);
  const [showAbsenceForm, setShowAbsenceForm] = useState(false);

  const currentUserId = auth?.user.id ?? '';
  const targetGameId = searchParams.get('game');

  // Push-Tap öffnet die App mit ?game=<id> -- Filter/Vergangen-Ansicht so anpassen, dass
  // die Karte tatsächlich im DOM ist, und dann dorthin scrollen.
  useEffect(() => {
    if (!targetGameId || games.length === 0) return;
    const target = games.find((g) => g.id === targetGameId);
    if (!target) return;

    if (isPast(target.starts_at)) {
      setShowPast(true);
    } else {
      setFilter('all');
    }

    const raf = requestAnimationFrame(() => {
      document.getElementById(`game-${targetGameId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [targetGameId, games]);

  const upcoming = useMemo(() => games.filter((g) => !isPast(g.starts_at)), [games]);
  const past = useMemo(() => games.filter((g) => isPast(g.starts_at)), [games]);

  const filtered = useMemo(() => {
    if (filter === 'free') return upcoming.filter((g) => g.holder_user_id === null);
    if (filter === 'mine') return upcoming.filter((g) => g.holder_user_id === currentUserId);
    if (filter === 'freeForMe') {
      const freeForMe = upcoming.filter(
        (g) =>
          g.holder_user_id === null &&
          getEffectiveStatus(g.id, currentUserId, availability) !== 'unavailable',
      );
      return [...freeForMe].sort((a, b) => {
        const aFreeLane = summarizeGameAvailability(a, users, availability, currentUserId).freeLane;
        const bFreeLane = summarizeGameAvailability(b, users, availability, currentUserId).freeLane;
        if (aFreeLane === bFreeLane) return a.starts_at.localeCompare(b.starts_at);
        return aFreeLane ? -1 : 1;
      });
    }
    return upcoming;
  }, [upcoming, filter, currentUserId, availability, users]);

  async function handleReserve(game: Game) {
    setBanner(null);
    setPendingId(game.id);
    try {
      await callFunction('reserve-game', { gameId: game.id });
      navigator.vibrate?.(60);
      setStampedId(game.id);
      setTimeout(() => setStampedId((current) => (current === game.id ? null : current)), 1100);
    } catch (e) {
      setBanner({ type: 'error', text: e instanceof Error ? e.message : 'Reservieren fehlgeschlagen.' });
    } finally {
      setPendingId(null);
    }
  }

  async function handleRelease(game: Game) {
    setBanner(null);
    setPendingId(game.id);
    try {
      await callFunction('release-game', { gameId: game.id });
    } catch (e) {
      setBanner({ type: 'error', text: e instanceof Error ? e.message : 'Freigeben fehlgeschlagen.' });
    } finally {
      setPendingId(null);
    }
  }

  async function handleToggleAbsence(game: Game, nextAvailable: boolean, releaseIfHeld = false) {
    setBanner(null);
    setAbsencePendingId(game.id);
    try {
      await callFunction('set-absence', { gameId: game.id, available: nextAvailable, releaseIfHeld });
      navigator.vibrate?.(30);
    } catch (e) {
      if (e instanceof FunctionCallError && e.code === 'HELD') {
        setAbsencePendingId(null);
        if (window.confirm('Du hast dieses Spiel reserviert. Freigeben und als abwesend eintragen?')) {
          await handleToggleAbsence(game, nextAvailable, true);
        }
        return;
      }
      setBanner({ type: 'error', text: e instanceof Error ? e.message : 'Aktion fehlgeschlagen.' });
    } finally {
      setAbsencePendingId(null);
    }
  }

  async function handleEditReason(game: Game) {
    const reason = window.prompt('Grund (optional, max. 40 Zeichen)', '');
    if (reason === null) return;
    setAbsencePendingId(game.id);
    try {
      await callFunction('set-absence', { gameId: game.id, available: false, reason });
    } catch (e) {
      setBanner({ type: 'error', text: e instanceof Error ? e.message : 'Grund konnte nicht gespeichert werden.' });
    } finally {
      setAbsencePendingId(null);
    }
  }

  return (
    <div className="p-4">
      <h1 className="font-display text-2xl font-bold text-tiger-yellow">Spielplan</h1>

      {upcoming[0] && (
        <div className="mt-4">
          <NextGameBanner game={upcoming[0]} />
        </div>
      )}

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {(Object.keys(FILTER_LABELS) as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === f ? 'bg-tiger-yellow text-tiger-black' : 'bg-tiger-card text-white/60'
            }`}
          >
            {FILTER_LABELS[f]}
          </button>
        ))}
      </div>

      <button
        onClick={() => setShowAbsenceForm((v) => !v)}
        className="mt-3 w-full rounded-2xl border border-white/15 py-2.5 text-sm font-medium text-white/70 active:scale-95"
      >
        {showAbsenceForm ? 'Abbrechen' : '🏖️ Abwesenheit eintragen'}
      </button>

      {showAbsenceForm && (
        <div className="mt-3">
          <AbsenceForm
            games={games}
            currentUserId={currentUserId}
            onDone={() => setShowAbsenceForm(false)}
            onCancel={() => setShowAbsenceForm(false)}
          />
        </div>
      )}

      {banner && (
        <div
          className={`mt-4 rounded-xl p-3 text-sm ${
            banner.type === 'error' ? 'bg-red-500/15 text-red-300' : 'bg-tiger-ice/15 text-tiger-ice'
          }`}
        >
          {banner.text}
        </div>
      )}

      {loading && <p className="mt-6 text-sm text-white/50">Lade Spielplan...</p>}
      {error && <p className="mt-6 text-sm text-red-400">{error}</p>}

      <div className="mt-4 flex flex-col gap-3">
        {filtered.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            currentUserId={currentUserId}
            users={users}
            availability={availability}
            pending={pendingId === game.id}
            absencePending={absencePendingId === game.id}
            stamped={stampedId === game.id}
            onReserve={() => handleReserve(game)}
            onRelease={() => handleRelease(game)}
            onToggleAbsence={(nextAvailable) => handleToggleAbsence(game, nextAvailable)}
            onEditReason={() => handleEditReason(game)}
          />
        ))}
        {!loading && filtered.length === 0 && (
          <p className="mt-6 text-center text-sm text-white/40">Keine Spiele in dieser Ansicht.</p>
        )}
      </div>

      {past.length > 0 && (
        <div className="mt-8">
          <button
            onClick={() => setShowPast((v) => !v)}
            className="text-sm font-medium text-white/50 underline underline-offset-2"
          >
            {showPast ? 'Vergangene Spiele ausblenden' : `${past.length} vergangene Spiele anzeigen`}
          </button>
          {showPast && (
            <div className="mt-3 flex flex-col gap-3">
              {[...past].reverse().map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  currentUserId={currentUserId}
                  users={users}
                  availability={availability}
                  pending={false}
                  onReserve={() => {}}
                  onRelease={() => {}}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
