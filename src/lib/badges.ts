import type { Availability, Game } from './types';

export interface EventRow {
  id: string;
  game_id: string;
  user_id: string;
  type: 'reserve' | 'release';
  created_at: string;
  // Optional für Abwärtskompatibilität mit bestehenden Aufrufstellen/Tests, die die Spalte
  // nicht mitschicken -- fehlt sie, gilt "nicht über Freie Bahn reserviert".
  via_free_lane?: boolean;
}

export interface Badge {
  id: string;
  icon: string;
  title: string;
  description: string;
}

export interface BadgeResult extends Badge {
  earned: boolean;
}

export const BADGES: Badge[] = [
  { id: 'derby-held', icon: '🥅', title: 'Derby-Held', description: 'Ein Spiel gegen SC Bern reserviert' },
  { id: 'wintersoldat', icon: '❄️', title: 'Wintersoldat', description: 'Spiel im Dezember/Januar reserviert' },
  { id: 'fruehbucher', icon: '📅', title: 'Frühbucher', description: '>30 Tage im Voraus reserviert' },
  { id: 'selbstlos', icon: '🤝', title: 'Selbstlos', description: 'Ein Spiel wieder freigegeben' },
  { id: 'doppelpack', icon: '🎯', title: 'Doppelpack', description: 'Zwei Spiele am selben Wochenende' },
  { id: 'serientaeter', icon: '🔥', title: 'Serientäter', description: 'Drei Spiele in Folge gehalten' },
  { id: 'playoff-ready', icon: '🏆', title: 'Playoff-Ready', description: 'Ein Playoff-Spiel reserviert' },
  { id: 'vorausdenker', icon: '🔮', title: 'Vorausdenker', description: 'Abwesenheit >14 Tage im Voraus eingetragen' },
  { id: 'freie-bahn', icon: '🎯', title: 'Freie Bahn', description: 'Ein Spiel dank Abwesenheit der anderen ergattert' },
];

function zurichDateKey(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date(iso));
}

function zurichMonth(iso: string): number {
  const month = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Zurich', month: 'numeric' }).format(
    new Date(iso),
  );
  return parseInt(month, 10) - 1;
}

function hasBackToBackDays(heldGames: Game[]): boolean {
  const days = [...new Set(heldGames.map((g) => zurichDateKey(g.starts_at)))].sort();
  for (let i = 0; i < days.length - 1; i++) {
    const diff =
      (new Date(days[i + 1] + 'T00:00:00').getTime() - new Date(days[i] + 'T00:00:00').getTime()) / 86_400_000;
    if (diff === 1) return true;
  }
  return false;
}

function longestHeldStreak(sortedGames: Game[], userId: string): number {
  let max = 0;
  let current = 0;
  for (const g of sortedGames) {
    if (g.holder_user_id === userId) {
      current += 1;
      max = Math.max(max, current);
    } else {
      current = 0;
    }
  }
  return max;
}

export function currentStreak(games: Game[], userId: string): number {
  const sorted = [...games].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return longestHeldStreak(sorted, userId);
}

export function computeBadges(
  games: Game[],
  events: EventRow[],
  userId: string,
  availability: Availability[] = [],
): BadgeResult[] {
  if (!userId) return BADGES.map((b) => ({ ...b, earned: false }));

  const gameById = new Map(games.map((g) => [g.id, g]));
  const myReserves = events.filter((e) => e.user_id === userId && e.type === 'reserve');
  const myReleases = events.filter((e) => e.user_id === userId && e.type === 'release');
  const heldGames = games.filter((g) => g.holder_user_id === userId);
  const sortedGames = [...games].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  const earned: Record<string, boolean> = {
    'derby-held': myReserves.some((e) => gameById.get(e.game_id)?.opponent === 'SC Bern'),
    wintersoldat: myReserves.some((e) => {
      const g = gameById.get(e.game_id);
      if (!g) return false;
      const month = zurichMonth(g.starts_at);
      return month === 11 || month === 0;
    }),
    fruehbucher: myReserves.some((e) => {
      const g = gameById.get(e.game_id);
      if (!g) return false;
      const daysAhead = (new Date(g.starts_at).getTime() - new Date(e.created_at).getTime()) / 86_400_000;
      return daysAhead > 30;
    }),
    selbstlos: myReleases.length > 0,
    doppelpack: hasBackToBackDays(heldGames),
    serientaeter: longestHeldStreak(sortedGames, userId) >= 3,
    'playoff-ready': heldGames.some((g) => g.is_playoff),
    vorausdenker: availability.some((row) => {
      if (row.user_id !== userId || row.status !== 'unavailable') return false;
      const g = gameById.get(row.game_id);
      if (!g) return false;
      const daysAhead = (new Date(g.starts_at).getTime() - new Date(row.created_at).getTime()) / 86_400_000;
      return daysAhead > 14;
    }),
    'freie-bahn': myReserves.some((e) => e.via_free_lane === true),
  };

  return BADGES.map((b) => ({ ...b, earned: earned[b.id] ?? false }));
}
