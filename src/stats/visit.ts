import { createHash } from 'node:crypto';

const BOTS =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram|zalo.*link|curl|wget|python|axios|node-fetch|okhttp/i;
/** Search engines and link previews are not people reading the page. */
export const isBot = (userAgent: string | undefined) =>
  !userAgent || BOTS.test(userAgent);

const VN_MS = 7 * 3_600_000;
/** Day and hour in Vietnam, where the page owners are. */
export function vnTime(now: number): { day: string; hour: number } {
  const date = new Date(now + VN_MS);
  return { day: date.toISOString().slice(0, 10), hour: date.getUTCHours() };
}

/**
 * Tells two visitors of one day apart and nothing more. The salt is random,
 * lives only in Redis and is gone after a day, so nobody can go back from the
 * mark to an address, or follow a visitor from one day to the next.
 */
export const visitorMark = (salt: string, ip: string, userAgent: string) =>
  createHash('sha256')
    .update(`${salt}|${ip}|${userAgent}`)
    .digest('base64url')
    .slice(0, 22);

/** The site a visitor came from: its name only, never the whole address. */
export function sourceOf(referrer: string | undefined, own: string[]): string {
  try {
    const host = new URL(referrer ?? '').hostname.replace(/^(www|m|l)\./, '');
    return own.includes(host) ? '' : host.slice(0, 80);
  } catch {
    return '';
  }
}
