import { useEffect, useState } from 'react';
import { useGames } from '../hooks/useGames';
import { useEvents } from '../hooks/useEvents';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { computeBadges, currentStreak } from '../lib/badges';
import { isPast } from '../lib/time';
import FairnessBars from '../components/dashboard/FairnessBars';
import BadgeGrid from '../components/dashboard/BadgeGrid';
import NextGameBanner from '../components/NextGameBanner';
import type { AuthedUser } from '../lib/device';

export default function Dashboard() {
  const { games } = useGames();
  const { events } = useEvents();
  const { auth } = useAuth();
  const [users, setUsers] = useState<AuthedUser[]>([]);

  useEffect(() => {
    supabase
      .from('users')
      .select('id, name, color, emoji')
      .order('name')
      .then(({ data }) => setUsers(data ?? []));
  }, []);

  const currentUserId = auth?.user.id ?? '';

  const myNextGame = games
    .filter((g) => !isPast(g.starts_at) && g.holder_user_id === currentUserId)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];

  const badges = computeBadges(games, events, currentUserId);
  const streak = currentStreak(games, currentUserId);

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

        {users.length > 0 && <FairnessBars users={users} games={games} />}

        <BadgeGrid badges={badges} />
      </div>
    </div>
  );
}
