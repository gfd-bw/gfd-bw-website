import type { CollectionEntry } from 'astro:content';

export type EventEntry = CollectionEntry<'events'>;

const BERLIN_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const BERLIN_HOUR_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  hour12: false,
});

/**
 * Computes the UTC millisecond timestamp corresponding to 23:59:59.999
 * in Europe/Berlin on the event's end date (or start date if no endDate).
 */
export function getEventEndTimestamp(event: Pick<EventEntry, 'data'>): number {
  const ref = event.data.endDate ?? event.data.date;

  // Date-only YAML values parse as 00:00:00.000Z; preserve their literal YYYY-MM-DD
  const ymd =
    ref.getUTCHours() === 0 && ref.getUTCMinutes() === 0 && ref.getUTCSeconds() === 0
      ? ref.toISOString().slice(0, 10)
      : BERLIN_DATE_FMT.format(ref);

  const [yearStr, monthStr, dayStr] = ymd.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  // Determine Berlin UTC offset (+1 CET or +2 CEST) at 12:00 UTC on that calendar day
  // (DST transitions always occur at 01:00 UTC in the morning, so 12:00 UTC matches 23:59 local).
  const noonUtc = Date.UTC(year, month - 1, day, 12, 0, 0);
  const berlinHourAtNoon = Number(BERLIN_HOUR_FMT.format(new Date(noonUtc)));
  const offsetHours = berlinHourAtNoon - 12;

  return Date.UTC(year, month - 1, day, 23 - offsetHours, 59, 59, 999);
}

/**
 * Returns true if the event is marked past or its end-of-day in Europe/Berlin has elapsed.
 */
export function isEventPast(event: Pick<EventEntry, 'data'>, nowMs: number = Date.now()): boolean {
  if (event.data.past) return true;
  return nowMs > getEventEndTimestamp(event);
}

/**
 * Splits events into upcoming (sorted chronological nearest-first)
 * and past (sorted reverse-chronological most-recent-first).
 */
export function partitionEvents(events: EventEntry[], nowMs: number = Date.now()) {
  const upcoming: EventEntry[] = [];
  const past: EventEntry[] = [];

  for (const evt of events) {
    if (isEventPast(evt, nowMs)) {
      past.push(evt);
    } else {
      upcoming.push(evt);
    }
  }

  upcoming.sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
  past.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

  return { upcoming, past };
}
