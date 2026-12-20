import assert from "node:assert/strict";
import { test } from "node:test";

import { type Anchors, cutoff, timerStopMs, withReading, withTimer } from "../src/core/timer.js";

/** De laadtimer op een lopende sessie: waar de beurt begint, en wat een aflezing tijdens het wachten doet. */

const om = (d: number, h: number, mi: number): number => new Date(2026, 11, d, h, mi).getTime();
const PLUG = om(13, 22, 0);
const vers = { startMs: PLUG, from: 43, logStartMs: PLUG, logFrom: 43, plugMs: PLUG, amps: 16 };

test("withTimer: een timer verschuift begin en anker naar het eerstvolgende moment na de druk op de knop", () => {
  const s = withTimer(vers, "01:00");
  assert.equal(s.startMs, om(14, 1, 0));
  assert.equal(s.logStartMs, om(14, 1, 0));
  assert.equal(s.plugMs, PLUG);
  assert.equal(s.amps, 16);
});

test("withTimer: geen timer zet de beurt terug op de druk op de knop", () => {
  const s = withTimer(withTimer(vers, "01:00"), null);
  assert.deepEqual(s, vers);
});

test("withTimer: een sessie van vóór de timer (zonder plugMs) rekent vanaf haar begin", () => {
  const oud: Anchors = { startMs: PLUG, from: 43, logStartMs: PLUG, logFrom: 43 };
  const s = withTimer(oud, "01:00");
  assert.equal(s.logStartMs, om(14, 1, 0));
  assert.equal(s.plugMs, PLUG);
});

test("withTimer: een aflezing ná het nieuwe begin blijft het anker, alleen het begin van de logregel schuift", () => {
  // Ingestoken 22:00, timer bleek 23:00, om 02:00 afgelezen op 70%.
  const afgelezen = { ...vers, startMs: om(14, 2, 0), from: 70 };
  const s = withTimer(afgelezen, "23:00");
  assert.equal(s.logStartMs, om(13, 23, 0));
  assert.equal(s.startMs, om(14, 2, 0));
  assert.equal(s.from, 70);
  assert.equal(s.logFrom, 43);
});

test("withTimer: een aflezing vóór het nieuwe begin is het startpercentage van de beurt", () => {
  // Om 23:00 afgelezen op 45%, daarna de timer op 01:00: er was toen nog niets geladen.
  const afgelezen = { ...vers, startMs: om(13, 23, 0), from: 45 };
  const s = withTimer(afgelezen, "01:00");
  assert.equal(s.startMs, om(14, 1, 0));
  assert.equal(s.logStartMs, om(14, 1, 0));
  assert.equal(s.logFrom, 45);
});

test("withReading: wachtend op de timer verandert alleen het startpercentage", () => {
  const wacht = withTimer(vers, "01:00");
  const s = withReading(wacht, 45, om(13, 23, 30));
  assert.equal(s.startMs, om(14, 1, 0));
  assert.equal(s.logStartMs, om(14, 1, 0));
  assert.equal(s.from, 45);
  assert.equal(s.logFrom, 45);
});

test("withReading: tijdens het laden is de aflezing een nieuw anker en houdt de logregel zijn begin", () => {
  const laadt = withTimer(vers, "01:00");
  const s = withReading(laadt, 60, om(14, 3, 0));
  assert.equal(s.startMs, om(14, 3, 0));
  assert.equal(s.from, 60);
  assert.equal(s.logStartMs, om(14, 1, 0));
  assert.equal(s.logFrom, 43);
});

test("timerStopMs: de eindtijd is het eerstvolgende moment na de start; zonder eindtijd niets", () => {
  assert.equal(timerStopMs(om(14, 1, 0), "07:00"), om(14, 7, 0));
  assert.equal(timerStopMs(om(14, 23, 30), "06:00"), om(15, 6, 0));
  assert.equal(timerStopMs(om(14, 1, 0), null), null);
});

test("cutoff: een stop vóór het natuurlijke eind kapt af; erna of zonder stop niet", () => {
  const start = om(14, 1, 0);
  const vol = om(14, 9, 0);
  assert.deepEqual(cutoff(start, vol, om(14, 7, 0)), { readyMs: om(14, 7, 0), afgekapt: true });
  assert.deepEqual(cutoff(start, vol, om(14, 10, 0)), { readyMs: vol, afgekapt: false });
  assert.deepEqual(cutoff(start, vol, null), { readyMs: vol, afgekapt: false });
});

test("cutoff: een aflezing na de stop (anker voorbij de stop) geeft het anker, geen moment in het verleden", () => {
  const anker = om(14, 8, 0);
  assert.deepEqual(cutoff(anker, om(14, 12, 0), om(14, 7, 0)), { readyMs: anker, afgekapt: true });
});
