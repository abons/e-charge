import assert from "node:assert/strict";
import { test } from "node:test";

import { clock, dayOffset, nextClock } from "../src/core/time.js";

/** De laadtimer: het eerstvolgende moment waarop de klok een tijd aanwijst, in lokale tijd. */

const om = (y: number, mo: number, d: number, h: number, mi: number): number => new Date(y, mo - 1, d, h, mi).getTime();

test("nextClock: later vandaag blijft vandaag", () => {
  assert.equal(nextClock("23:30", om(2026, 12, 13, 22, 0)), om(2026, 12, 13, 23, 30));
});

test("nextClock: een tijd die al voorbij is, is morgen", () => {
  const nu = om(2026, 12, 13, 22, 0);
  const t = nextClock("01:00", nu)!;
  assert.equal(clock(t), "01:00");
  assert.equal(dayOffset(nu, t), 1);
});

test("nextClock: precies op de minuut is de volgende dag, en na middernacht weer vandaag", () => {
  assert.equal(nextClock("22:00", om(2026, 12, 13, 22, 0)), om(2026, 12, 14, 22, 0));
  assert.equal(nextClock("1:00", om(2026, 12, 14, 0, 30)), om(2026, 12, 14, 1, 0));
});

test("nextClock: over de jaarwisseling", () => {
  assert.equal(nextClock("02:15", om(2026, 12, 31, 23, 0)), om(2027, 1, 1, 2, 15));
});

test("nextClock: onzin is null", () => {
  for (const s of ["", "25:00", "12:60", "12", "ab:cd"]) assert.equal(nextClock(s, om(2026, 12, 13, 22, 0)), null);
});
