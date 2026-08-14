import OpponentBadge from './OpponentBadge';
import { formatDate, formatTime, formatWeekday, isPast } from '../lib/time';
import { getEffectiveStatus, getReason, summarizeGameAvailability } from '../lib/availability';
import type { AuthedUser } from '../lib/device';
import type { Availability, Game } from '../lib/types';

interface GameCardProps {
  game: Game;
  currentUserId: string;
  users: AuthedUser[];
  availability: Availability[];
  pending: boolean;
  absencePending?: boolean;
  stamped?: boolean;
  onReserve: () => void;
  onRelease: () => void;
  onToggleAbsence?: (nextAvailable: boolean) => void;
  onEditReason?: () => void;
}

export default function GameCard({
  game,
  currentUserId,
  users,
  availability,
  pending,
  absencePending,
  stamped,
  onReserve,
  onRelease,
  onToggleAbsence,
  onEditReason,
}: GameCardProps) {
  const past = isPast(game.starts_at);
  const isFree = game.holder_user_id === null;
  const isMine = game.holder_user_id === currentUserId;

  const summary = summarizeGameAvailability(game, users, availability, currentUserId);
  const myStatus = getEffectiveStatus(game.id, currentUserId, availability);
  const myReason = getReason(game.id, currentUserId, availability);
  const iAmUnavailable = myStatus === 'unavailable';

  return (
    <div
      id={`game-${game.id}`}
      className={`relative flex flex-col gap-3 overflow-hidden rounded-2xl border p-4 transition ${
        past
          ? 'border-white/10 bg-tiger-card opacity-50'
          : summary.freeLane
            ? 'border-tiger-yellow bg-tiger-yellow/10'
            : 'border-white/10 bg-tiger-card'
      }`}
    >
      {stamped && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/40">
          <span className="animate-stamp rounded-lg border-4 border-tiger-yellow px-3 py-1 font-display text-lg font-black uppercase tracking-wider text-tiger-yellow">
            Reserviert!
          </span>
        </div>
      )}

      <div className="flex items-center gap-3">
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

      {!past && summary.freeLane && (
        <p className="text-xs font-semibold text-tiger-yellow">🎯 Freie Bahn — nur du kannst</p>
      )}
      {!past && summary.nobodyCan && <p className="text-xs text-white/40">😶 Niemand kann</p>}

      {!past && summary.unavailableUsers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {summary.unavailableUsers.map((u) => {
            const reason = getReason(game.id, u.id, availability);
            return (
              <span
                key={u.id}
                title={reason ?? 'Kann nicht'}
                className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-1 text-[11px] text-white/40 line-through decoration-white/40"
              >
                <span className="grayscale">{u.emoji}</span>
                {u.name}
              </span>
            );
          })}
        </div>
      )}

      {!past && onToggleAbsence && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggleAbsence(iAmUnavailable)}
            disabled={absencePending}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition active:scale-95 disabled:opacity-50 ${
              iAmUnavailable ? 'bg-tiger-ice/15 text-tiger-ice' : 'border border-white/15 text-white/50'
            }`}
          >
            {absencePending ? '...' : iAmUnavailable ? 'Doch dabei' : 'Kann nicht'}
          </button>
          {iAmUnavailable && onEditReason && (
            <button onClick={onEditReason} className="text-[11px] text-white/40 underline underline-offset-2">
              {myReason ? `Grund: ${myReason}` : '+ Grund'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
