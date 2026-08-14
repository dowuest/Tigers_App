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

// Für reine Kalenderdaten (absences.from_date/to_date, Typ `date`, kein Zeitanteil) --
// bewusst ohne Intl/Date-Umweg über eine Zeitzone, weil ein Datumsstring wie "2026-10-12"
// keine Uhrzeit hat, die verrutschen könnte. Reines String-Splitting reicht.
export function formatDateOnly(dateStr: string): string {
  const [, month, day] = dateStr.split('-');
  return `${day}.${month}.`;
}
