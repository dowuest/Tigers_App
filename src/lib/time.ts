const ZURICH_TZ = 'Europe/Zurich';

// games.json liefert bereits korrekte UTC-Offsets (Sommer-/Winterzeit eingerechnet) --
// hier wird nur noch für die Anzeige in Europe/Zurich formatiert, nichts nachgerechnet.
const weekdayFormatter = new Intl.DateTimeFormat('de-CH', { weekday: 'short', timeZone: ZURICH_TZ });
const dateFormatter = new Intl.DateTimeFormat('de-CH', { day: '2-digit', month: '2-digit', timeZone: ZURICH_TZ });
const timeFormatter = new Intl.DateTimeFormat('de-CH', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: ZURICH_TZ,
});
const longDateFormatter = new Intl.DateTimeFormat('de-CH', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  timeZone: ZURICH_TZ,
});

export function formatWeekday(iso: string): string {
  return weekdayFormatter.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function formatLongDate(iso: string): string {
  return longDateFormatter.format(new Date(iso));
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

// Für reine Kalenderdaten (absences.from_date/to_date) -- kein Intl/Zeitzonen-Umweg nötig,
// ein Datumsstring wie "2026-10-12" hat keine Uhrzeit, die verrutschen könnte.
export function formatDateOnly(dateStr: string): string {
  const [year, month, day] = dateStr.split('-');
  return `${day}.${month}.${year}`;
}
