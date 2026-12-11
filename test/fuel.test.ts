import assert from "node:assert/strict";
import { test } from "node:test";

import { carKey, parseCars } from "../src/core/car.js";
import { parseTanks, stretches, tanksToMarkdown, usage, withTank, withoutTank, type Tank } from "../src/core/fuel.js";

const tank = (id: number, km: number, liters: number, eur: number | null = null, full = true): Tank => ({
  id,
  date: "2026-12-11",
  km,
  liters,
  eur,
  full,
});

test("stretches: de eerste volle tank is alleen een beginpunt", () => {
  assert.deepEqual(stretches([tank(1, 1000, 40, 70)]), []);
  assert.equal(usage(stretches([tank(1, 1000, 40, 70)])), null);
});

test("stretches: vol tot vol, de liters van de tweede beurt over de kilometers ertussen", () => {
  const s = stretches([tank(1, 1000, 40, 70), tank(2, 1600, 30, 54)]);
  assert.deepEqual(s, [{ endId: 2, km: 600, liters: 30, eur: 54 }]);
  const u = usage(s);
  assert.ok(u !== null);
  assert.equal(u.per100, 5);
  assert.equal(u.kmPerLiter, 20);
  assert.equal(u.eurPerKm, 0.09);
});

test("stretches: een beurt die niet vol was telt mee in het eerstvolgende volle stuk", () => {
  const s = stretches([tank(1, 1000, 40), tank(2, 1300, 10, 18, false), tank(3, 1600, 20, 36)]);
  assert.deepEqual(s, [{ endId: 3, km: 600, liters: 30, eur: 54 }]);
});

test("stretches: wat vóór de eerste volle beurt ligt telt niet, en een niet-volle laatste beurt wacht", () => {
  const s = stretches([tank(1, 500, 15, 27, false), tank(2, 1000, 40), tank(3, 1600, 30), tank(4, 1900, 10, 18, false)]);
  assert.deepEqual(s, [{ endId: 3, km: 600, liters: 30, eur: null }]);
});

test("stretches: de volgorde van invoeren doet er niet toe, de km-stand wel", () => {
  const s = stretches([tank(9, 1600, 30), tank(8, 1000, 40)]);
  assert.deepEqual(s, [{ endId: 9, km: 600, liters: 30, eur: null }]);
});

test("stretches: twee keer dezelfde km-stand geeft geen stuk van nul kilometer", () => {
  const s = stretches([tank(1, 1000, 40), tank(2, 1000, 5), tank(3, 1500, 25)]);
  assert.deepEqual(s, [{ endId: 3, km: 500, liters: 25, eur: null }]);
});

test("usage: liters en kilometers opgeteld, kosten alleen over stukken met een bedrag", () => {
  const u = usage([
    { endId: 2, km: 600, liters: 30, eur: 54 },
    { endId: 3, km: 400, liters: 30, eur: null },
  ]);
  assert.ok(u !== null);
  assert.equal(u.km, 1000);
  assert.equal(u.per100, 6);
  assert.equal(u.eurPerKm, 0.09);
  assert.equal(usage([{ endId: 3, km: 400, liters: 30, eur: null }])?.eurPerKm, null);
});

test("parseTanks: kapotte regels en dubbele id's vallen weg, de rest komt op km-stand terug", () => {
  const raw = JSON.stringify([
    tank(2, 1600, 30, 54),
    tank(1, 1000, 40),
    tank(1, 1200, 10),
    { id: 3, date: "gisteren", km: 1700, liters: 10 },
    { id: 4, date: "2026-12-11", km: 1800, liters: 0 },
    "onzin",
  ]);
  assert.deepEqual(parseTanks(raw), [tank(1, 1000, 40), tank(2, 1600, 30, 54)]);
  assert.deepEqual(parseTanks("geen json"), []);
  assert.deepEqual(parseTanks(null), []);
});

test("parseTanks: een opgeslagen lijst komt ongewijzigd terug", () => {
  const lijst = [tank(1, 1000, 40.25, 70.1), tank(2, 1300, 10, null, false)];
  assert.deepEqual(parseTanks(JSON.stringify(lijst)), lijst);
});

test("withTank en withoutTank: op id, gesorteerd op km-stand", () => {
  const lijst = withTank([tank(2, 1600, 30)], tank(1, 1000, 40));
  assert.deepEqual(lijst.map((t) => t.id), [1, 2]);
  assert.deepEqual(withTank(lijst, tank(1, 1000, 41)).map((t) => t.liters), [41, 30]);
  assert.deepEqual(withoutTank(lijst, 1).map((t) => t.id), [2]);
});

test("tanksToMarkdown: komma's, een leeg bedrag blijft leeg", () => {
  assert.equal(
    tanksToMarkdown([tank(1, 1000, 40.5, 70.1), tank(2, 1300, 10, null, false)]),
    ["| datum | km | liter | € | vol |", "| --- | --- | --- | --- | --- |", "| 2026-12-11 | 1000 | 40,50 | 70,10 | ja |", "| 2026-12-11 | 1300 | 10,00 |  | nee |"].join("\n"),
  );
});

test("parseCars: het brandstofvinkje overleeft de opslag, en ontbreekt bij een elektrische auto", () => {
  const cars = parseCars(JSON.stringify([{ id: "car", label: "Leaf" }, { id: "AB123C", label: "Auris", plate: "AB123C", fuel: true }]));
  assert.equal("fuel" in (cars[0] ?? {}), false);
  assert.equal(cars[1]?.fuel, true);
  assert.equal(carKey("tanklog", "AB123C"), "e-charge.tanklog.AB123C");
});
