import type { BadgeResult } from '../../lib/badges';

interface BadgeGridProps {
  badges: BadgeResult[];
}

export default function BadgeGrid({ badges }: BadgeGridProps) {
  return (
    <div className="rounded-2xl bg-tiger-card p-4">
      <p className="text-sm font-semibold text-white">Badges</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-xl border p-3 text-center transition ${
              badge.earned ? 'border-tiger-yellow bg-tiger-yellow/10' : 'border-white/10 opacity-40'
            }`}
          >
            <div className="text-2xl">{badge.icon}</div>
            <p className="mt-1 text-xs font-semibold text-white">{badge.title}</p>
            <p className="mt-0.5 text-[10px] leading-tight text-white/50">{badge.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
