const TZ = 'Europe/Zurich';

export function formatGameDateShort(startsAt: string): string {
  const date = new Date(startsAt);
  const weekday = new Intl.DateTimeFormat('de-CH', { weekday: 'short', timeZone: TZ }).format(date);
  const day = new Intl.DateTimeFormat('de-CH', { day: '2-digit', month: '2-digit', timeZone: TZ }).format(date);
  return `${weekday} ${day}.`;
}

export function formatTimeOnly(startsAt: string): string {
  const date = new Date(startsAt);
  return new Intl.DateTimeFormat('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(date);
}

export function formatGameDateTime(startsAt: string): string {
  return `${formatGameDateShort(startsAt)}, ${formatTimeOnly(startsAt)}`;
}
