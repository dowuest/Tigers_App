import { getOpponentInfo } from '../lib/opponents';

interface OpponentBadgeProps {
  opponent: string;
}

export default function OpponentBadge({ opponent }: OpponentBadgeProps) {
  const info = getOpponentInfo(opponent);
  return (
    <div
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white"
      style={{ backgroundColor: info.color }}
    >
      {info.short}
    </div>
  );
}
