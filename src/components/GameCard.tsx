import OpponentBadge from './OpponentBadge';
import { formatDate, formatTime, formatWeekday, isPast } from '../lib/time';
import type { Game } from '../lib/types';

interface GameCardProps {
  game: Game;
  currentUserId: string;
  pending: boolean;
  stamped?: boolean;
  onReserve: () => void;
  onRelease: () => void;
}

export default function GameCard({ game, currentUserId, pending, stamped, onReserve, onRelease }: GameCardProps) {
  const past = isPast(game.starts_at);
  const isFree = game.holder_user_id === null;
  const isMine = game.holder_user_id === currentUserId;

  return (
    <div
      id={`game-${game.id}`}
      className={`relative flex items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-tiger-card p-4 transition ${past ? 'opacity-50' : ''}`}
    >
      {stamped && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/40">
          <span className="animate-stamp rounded-lg border-4 border-tiger-yellow px-3 py-1 font-display text-lg font-black uppercase tracking-wider text-tiger-yellow">
            Reserviert!
          </span>
        </div>
      )}

      <OpponentBadge opponent={game.opponent} />

      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg font-semibold leading-tight text-white">{game.opponent}</p>
        <p className="text-xs text-white/60">
          {formatWeekday(game.starts_at)} {formatDate(game.starts_at)} · {formatTime(game.starts_at)}
          {game.is_playoff && <span className="ml-1 text-tiger-yellow">Playoff</span>}
        </p>
        {game.holder && (
          <p className="mt-1 flex items-center gap-1 text-xs font-medium" style={{ color: game.holder.color }}>
            <span>{game.holder.emoji}</span>
            {game.holder.name}
          </p>
        )}
      </div>

      {!past &&
        (isFree ? (
          <button
            onClick={onReserve}
            disabled={pending}
            className="shrink-0 rounded-xl bg-tiger-yellow px-4 py-2.5 text-sm font-bold text-tiger-black transition active:scale-95 disabled:opacity-50"
          >
            {pending ? '...' : 'Reservieren'}
          </button>
        ) : isMine ? (
          <button
            onClick={onRelease}
            disabled={pending}
            className="shrink-0 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-white/80 transition active:scale-95 disabled:opacity-50"
          >
            {pending ? '...' : 'Freigeben'}
          </button>
        ) : (
          <span className="shrink-0 rounded-xl bg-white/5 px-4 py-2.5 text-sm text-white/40">Vergeben</span>
        ))}
    </div>
  );
}
