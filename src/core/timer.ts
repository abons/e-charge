/**
 * De laadtimer van de auto, voor zover het rekenwerk is: waar een lopende sessie begint als de timer
 * verandert, en wat een aflezing doet zolang de auto nog op de timer wacht. Puur, zodat een test het
 * vastpint; `main.ts` bewaart alleen het resultaat.
 */
import { nextClock } from "./time.js";

/** De ankers van een sessie (zie `Session` in `main.ts`); `plugMs` is de druk op ⚡. */
export interface Anchors {
  startMs: number;
  from: number;
  logStartMs: number;
  logFrom: number;
  plugMs?: number;
}

/**
 * Het moment waarop de timer van de auto de beurt stopt: het eerstvolgende [hhmm] na [startMs], of
 * `null` zonder eindtijd. De auto laadt dan niet door tot het doel; wat er tot dan in komt is het eind.
 */
export function timerStopMs(startMs: number, hhmm: string | null): number | null {
  return hhmm === null ? null : nextClock(hhmm, startMs);
}

/**
 * Waar een beurt eindigt als de timer een eindtijd heeft: [stopMs] kapt de volle laadtijd ([volMs]) af.
 * Ligt de stop vóór het anker ([startMs], na een aflezing na de stop), dan is er niets meer te laden:
 * het eind is dan het anker zelf en niet een moment in het verleden.
 */
export function cutoff(startMs: number, volMs: number, stopMs: number | null): { readyMs: number; afgekapt: boolean } {
  const afgekapt = stopMs !== null && stopMs < volMs;
  return { readyMs: afgekapt ? Math.max(stopMs, startMs) : volMs, afgekapt };
}

/**
 * De sessie met een andere timer ([hhmm]) of zonder (`null`). Het begin is het eerstvolgende
 * timermoment na de druk op ⚡, of zonder timer die druk zelf.
 *
 * Na een tussentijdse aflezing (`startMs` ≠ `logStartMs`) is dat anker een meting en blijft het staan,
 * tenzij het nieuwe begin erna ligt: dan was er op het moment van de aflezing nog niets geladen, en is
 * de aflezing het startpercentage van de beurt.
 */
export function withTimer<T extends Anchors>(s: T, hhmm: string | null): T {
  const plug = s.plugMs ?? s.logStartMs;
  const begin = (hhmm === null ? null : nextClock(hhmm, plug)) ?? plug;
  if (s.startMs === s.logStartMs) return { ...s, plugMs: plug, logStartMs: begin, startMs: begin };
  if (begin >= s.startMs) return { ...s, plugMs: plug, logStartMs: begin, startMs: begin, logFrom: s.from };
  return { ...s, plugMs: plug, logStartMs: begin };
}

/**
 * Een aflezing van het dashboard op [nowMs]. Tijdens het laden is dat een nieuw anker (de logregel
 * houdt zijn begin); wachtend op de timer is het het echte startpercentage en verschuift er geen tijd.
 */
export function withReading<T extends Anchors>(s: T, percent: number, nowMs: number): T {
  if (nowMs < s.startMs) return { ...s, from: percent, logFrom: nowMs < s.logStartMs ? percent : s.logFrom };
  return { ...s, startMs: nowMs, from: percent };
}
