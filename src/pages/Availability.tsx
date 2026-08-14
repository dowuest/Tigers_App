import { Link } from 'react-router-dom';
import { useGames } from '../hooks/useGames';
import { useAvailability } from '../hooks/useAvailability';
import { useUsers } from '../hooks/useUsers';
import { getEffectiveStatus } from '../lib/availability';
import { formatDate, formatWeekday, isPast } from '../lib/time';

export default function Availability() {
  const { games } = useGames();
  const { availability } = useAvailability();
  const { users } = useUsers();

  const upcoming = [...games]
    .filter((g) => !isPast(g.starts_at))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <div className="p-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-tiger-yellow">Wer kann wann</h1>
        <Link to="/dashboard" className="text-sm text-white/50 underline underline-offset-2">
          Zurück
        </Link>
      </div>
      <p className="mt-1 text-xs text-white/40">🎟️ reserviert · ● verfügbar · ✗ kann nicht</p>

      <div className="mt-4 max-h-[70vh] overflow-auto rounded-2xl border border-white/10">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-20 bg-tiger-coal p-2 text-left text-xs font-medium text-white/50">
                Spiel
              </th>
              {users.map((u) => (
                <th
                  key={u.id}
                  className="sticky top-0 z-10 bg-tiger-coal p-2 text-center text-xs font-medium"
                  style={{ color: u.color }}
                >
                  <span className="block text-base leading-none">{u.emoji}</span>
                  {u.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {upcoming.map((game) => (
              <tr key={game.id} className="border-t border-white/5">
                <td className="sticky left-0 z-10 min-w-[7.5rem] bg-tiger-black p-2 align-top text-xs">
                  <div className="truncate font-medium text-white">{game.opponent}</div>
                  <div className="text-white/40">
                    {formatWeekday(game.starts_at)} {formatDate(game.starts_at)}
                  </div>
                </td>
                {users.map((u) => {
                  const isHolder = game.holder_user_id === u.id;
                  const status = getEffectiveStatus(game.id, u.id, availability);
                  return (
                    <td key={u.id} className="p-2 text-center">
                      {isHolder ? (
                        <span title={`Reserviert von ${u.name}`}>🎟️</span>
                      ) : status === 'unavailable' ? (
                        <span title={`${u.name} kann nicht`} className="text-white/25">
                          ✗
                        </span>
                      ) : (
                        <span title={`${u.name} verfügbar`} className="text-tiger-ice">
                          ●
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {upcoming.length === 0 && (
              <tr>
                <td colSpan={users.length + 1} className="p-4 text-center text-sm text-white/40">
                  Keine anstehenden Spiele.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
