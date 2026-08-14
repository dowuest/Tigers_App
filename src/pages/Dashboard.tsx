import { Link } from 'react-router-dom';
import { useGames } from '../hooks/useGames';
import { useEvents } from '../hooks/useEvents';
import { useAvailability } from '../hooks/useAvailability';
import { useUsers } from '../hooks/useUsers';
import { useAuth } from '../context/AuthContext';
import { computeBadges, currentStreak } from '../lib/badges';
import { isPast } from '../lib/time';
import FairnessBars from '../components/dashboard/FairnessBars';
import BadgeGrid from '../components/dashboard/BadgeGrid';
import NextGameBanner from '../components/NextGameBanner';

export default function Dashboard() {
  const { games } = useGames();
  const { events } = useEvents();
  const { availability } = useAvailability();
  const { users } = useUsers();
  const { auth } = useAuth();

  const currentUserId = auth?.user.id ?? '';

  const myNextGame = games
    .filter((g) => !isPast(g.starts_at) && g.holder_user_id === currentUserId)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];

  const badges = computeBadges(games, events, currentUserId, availability);
  const streak = currentStreak(games, currentUserId);

  // "Geklärt" heisst: entweder reserviert, oder alle drei Personen haben sich explizit
  // geäussert (egal ob verfügbar oder abwesend) -- ein sanfter Pflege-Anreiz, kein Zwang.
  const upcomingGames = games.filter((g) => !isPast(g.starts_at));
  const clearedCount = upcomingGames.filter((g) => {
    if (g.holder_user_id !== null) return true;
    if (users.length === 0) return false;
    return users.every((u) => availability.some((a) => a.game_id === g.id && a.user_id === u.id));
  }).length;

  return (
    <div className="p-4">
      <h1 className="font-display text-2xl font-bold text-tiger-yellow">Dashboard</h1>

      <div className="mt-4 flex flex-col gap-4">
        {myNextGame ? (
          <NextGameBanner game={myNextGame} label="Dein nächstes Spiel" />
        ) : (
          <div className="rounded-2xl bg-tiger-card p-4 text-sm text-white/50">
            Du hast aktuell kein anstehendes Spiel reserviert.
          </div>
        )}

        {streak >= 2 && (
          <div className="flex items-center gap-2 rounded-2xl bg-tiger-card p-4">
            <span className="text-2xl">🔥</span>
            <span className="text-sm text-white/80">
              <strong className="text-tiger-yellow">{streak}er-Serie</strong> — du hältst {streak} Spiele in Folge.
            </span>
          </div>
        )}

        {upcomingGames.length > 0 && (
          <div className="rounded-2xl bg-tiger-card p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-white/70">Saison geplant</span>
              <span className="text-white/50">
                {clearedCount} von {upcomingGames.length} Spielen geklärt
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-tiger-ice transition-all duration-500"
                style={{ width: `${(clearedCount / upcomingGames.length) * 100}%` }}
              />
            </div>
          </div>
        )}

        {users.length > 0 && <FairnessBars users={users} games={games} availability={availability} />}

        <Link
          to="/wer-kann-wann"
          className="flex items-center justify-between rounded-2xl bg-tiger-card p-4 text-sm font-medium text-white/80 active:scale-95"
        >
          📋 Wer kann wann?
          <span className="text-white/40">→</span>
        </Link>

        <BadgeGrid badges={badges} />
      </div>
    </div>
  );
}
