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

/**
 * Prüft, ob ein Bildpfad tatsächlich ein im Browser darstellbares Bildformat ist
 * (schützt vor versehentlich hinterlegten PDF-, TIFF- oder HEIC-Dateien).
 */
export function isRenderableImage(src?: string | null): src is string {
  if (!src || typeof src !== 'string') return false;
  const clean = src.split('?')[0].toLowerCase().trim();
  if (!clean) return false;
  return !clean.endsWith('.pdf') && !clean.endsWith('.tiff') && !clean.endsWith('.tif') && !clean.endsWith('.heic');
}

const KNOWN_LOCATIONS: Array<{
  match: RegExp;
  locality: string;
  region?: string;
  country: string;
}> = [
  { match: /stuttgart|hospitalhof|bad cannstatt|lessing-schulen|cafe 44|café 44|wilma wunder/i, locality: 'Stuttgart', region: 'Baden-Württemberg', country: 'DE' },
  { match: /mannheim/i, locality: 'Mannheim', region: 'Baden-Württemberg', country: 'DE' },
  { match: /tübingen|tuebingen/i, locality: 'Tübingen', region: 'Baden-Württemberg', country: 'DE' },
  { match: /\bulm\b/i, locality: 'Ulm', region: 'Baden-Württemberg', country: 'DE' },
  { match: /pforzheim/i, locality: 'Pforzheim', region: 'Baden-Württemberg', country: 'DE' },
  { match: /schorndorf/i, locality: 'Schorndorf', region: 'Baden-Württemberg', country: 'DE' },
  { match: /remseck/i, locality: 'Remseck am Neckar', region: 'Baden-Württemberg', country: 'DE' },
  { match: /ludwigsburg/i, locality: 'Ludwigsburg', region: 'Baden-Württemberg', country: 'DE' },
  { match: /esslingen/i, locality: 'Esslingen am Neckar', region: 'Baden-Württemberg', country: 'DE' },
  { match: /reutlingen/i, locality: 'Reutlingen', region: 'Baden-Württemberg', country: 'DE' },
  { match: /karlsruhe/i, locality: 'Karlsruhe', region: 'Baden-Württemberg', country: 'DE' },
  { match: /heidelberg/i, locality: 'Heidelberg', region: 'Baden-Württemberg', country: 'DE' },
  { match: /freiburg/i, locality: 'Freiburg im Breisgau', region: 'Baden-Württemberg', country: 'DE' },
  { match: /heilbronn/i, locality: 'Heilbronn', region: 'Baden-Württemberg', country: 'DE' },
  { match: /tuttlingen/i, locality: 'Tuttlingen', region: 'Baden-Württemberg', country: 'DE' },
  { match: /berlin/i, locality: 'Berlin', region: 'Berlin', country: 'DE' },
  { match: /frankfurt/i, locality: 'Frankfurt am Main', region: 'Hessen', country: 'DE' },
  { match: /spanien|madrid|andalusien|córdoba|sevilla|granada/i, locality: 'Madrid', country: 'ES' },
  { match: /israel|jerusalem|tel aviv/i, locality: 'Jerusalem', country: 'IL' },
];

export function buildSchemaPostalAddress(location?: string, address?: string): Record<string, string> {
  const combined = `${address || ''} ${location || ''}`.trim();
  const result: Record<string, string> = {
    '@type': 'PostalAddress',
  };

  if (address) {
    const plzMatch = address.match(/^(.*?)[,\s]+(\d{5})\s+([A-ZÄÖÜa-zäöüß][A-ZÄÖÜa-zäöüß\s\-]+)$/);
    if (plzMatch) {
      if (plzMatch[1].trim()) result.streetAddress = plzMatch[1].trim().replace(/,$/, '');
      result.postalCode = plzMatch[2];
      result.addressLocality = plzMatch[3].trim();
      result.addressCountry = 'DE';
      return result;
    }
    result.streetAddress = address;
  }

  for (const entry of KNOWN_LOCATIONS) {
    if (entry.match.test(combined)) {
      result.addressLocality = entry.locality;
      if (entry.region) result.addressRegion = entry.region;
      result.addressCountry = entry.country;
      return result;
    }
  }

  result.addressRegion = 'Baden-Württemberg';
  result.addressCountry = 'DE';
  return result;
}
