import { useEffect, useState } from 'react';
import OpponentBadge from './OpponentBadge';
import { formatLongDate, formatTime } from '../lib/time';
import type { Game } from '../lib/types';

interface NextGameBannerProps {
  game: Game;
  label?: string;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
}

function countdownParts(targetMs: number): CountdownParts {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  return { days, hours, minutes };
}

export default function NextGameBanner({ game, label = 'Nächstes Spiel' }: NextGameBannerProps) {
  const target = new Date(game.starts_at).getTime();
  const [parts, setParts] = useState<CountdownParts>(() => countdownParts(target));

  useEffect(() => {
    setParts(countdownParts(target));
    const id = setInterval(() => setParts(countdownParts(target)), 30_000);
    return () => clearInterval(id);
  }, [target]);

  return (
    <div className="rounded-2xl border-2 border-tiger-yellow bg-gradient-to-br from-tiger-card to-tiger-coal p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-tiger-yellow">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <OpponentBadge opponent={game.opponent} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-bold text-white">{game.opponent}</p>
          <p className="text-xs text-white/60">
            {formatLongDate(game.starts_at)} · {formatTime(game.starts_at)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div className="flex gap-3 font-display text-xl font-bold text-tiger-yellow">
          <span>
            {parts.days}
            <span className="text-xs text-white/50"> T</span>
          </span>
          <span>
            {parts.hours}
            <span className="text-xs text-white/50"> Std</span>
          </span>
          <span>
            {parts.minutes}
            <span className="text-xs text-white/50"> Min</span>
          </span>
        </div>
        {game.holder ? (
          <span className="flex items-center gap-1 text-sm font-medium" style={{ color: game.holder.color }}>
            {game.holder.emoji} {game.holder.name}
          </span>
        ) : (
          <span className="text-sm text-white/40">Noch frei</span>
        )}
      </div>
    </div>
  );
}
