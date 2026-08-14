import { getEffectiveStatus } from '../../lib/availability';
import type { AuthedUser } from '../../lib/device';
import type { Availability, Game } from '../../lib/types';

interface FairnessBarsProps {
  users: AuthedUser[];
  games: Game[];
  availability?: Availability[];
}

export default function FairnessBars({ users, games, availability = [] }: FairnessBarsProps) {
  const counts = users.map((user) => ({
    user,
    count: games.filter((g) => g.holder_user_id === user.id).length,
    // Spiele, die die Person wegen Abwesenheit gar nicht wahrnehmen konnte -- separat
    // ausgewiesen, damit die Statistik niemanden dafür "bestraft", dass er/sie in den
    // Ferien war (siehe Vorgabe zur Gamification-Anbindung).
    unavailableCount: games.filter(
      (g) => g.holder_user_id !== user.id && getEffectiveStatus(g.id, user.id, availability) === 'unavailable',
    ).length,
  }));

  const max = Math.max(1, ...counts.map((c) => c.count));
  const min = Math.min(...counts.map((c) => c.count));
  const allEqual = counts.every((c) => c.count === counts[0]?.count);

  return (
    <div className="rounded-2xl bg-tiger-card p-4">
      <p className="text-sm font-semibold text-white">Wer trägt die Karte?</p>
      <div className="mt-4 flex flex-col gap-3">
        {counts.map(({ user, count, unavailableCount }) => {
          const behind = !allEqual && count === min;
          return (
            <div key={user.id}>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5 font-medium" style={{ color: user.color }}>
                  {user.emoji} {user.name}
                  {behind && <span className="ml-1 text-xs font-normal text-tiger-yellow">braucht mehr Spiele!</span>}
                </span>
                <span className="text-white/50">{count}</span>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${(count / max) * 100}%`, backgroundColor: user.color }}
                />
              </div>
              {unavailableCount > 0 && (
                <p className="mt-1 text-[11px] text-white/30">
                  davon {unavailableCount} wegen Abwesenheit nicht wahrnehmbar
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
