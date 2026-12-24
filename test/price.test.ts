import assert from "node:assert/strict";
import { test } from "node:test";

import {
  localDay,
  missingDays,
  ENERGY_TAX_EUR_PER_KWH,
  SUPPLIER_MARKUP_EUR_PER_KWH,
  VAT,
  allInEurPerKwh,
  paidEurPerKm,
  chargingCost,
  covered,
  eurPerKm,
  mergeQuarters,
  parseEnergyZero,
  parseQuarters,
  type Quarter,
} from "../src/core/price.js";

/** De kwartierprijzen en de kostensom. Het net is niet te testen; wat ervan gemaakt wordt wel. */

const T0 = Date.parse("2026-09-25T20:00:00Z"); // 22:00 lokale zomertijd
const Q = 15 * 60_000;

test("allInEurPerKwh: marktprijs + opslag + belasting, en daar btw over", () => {
  // 8 ct op de markt is bij Zonneplan (0,08 + 0,01652 + 0,09161) × 1,21 = 22,76 ct.
  assert.equal(allInEurPerKwh(0.08).toFixed(4), "0.2276");
  assert.equal(allInEurPerKwh(0).toFixed(4), ((SUPPLIER_MARKUP_EUR_PER_KWH + ENERGY_TAX_EUR_PER_KWH) * VAT).toFixed(4));
  // Een negatieve marktprijs trekt de belasting niet weg; de rekening blijft positief.
  assert.ok(allInEurPerKwh(-0.05) > 0);
});

const blok = (start: string, end: string, value: string | number) => ({ start, end, price: { value } });

test("parseEnergyZero: kwartieren uit base[], marktprijs (als tekst) naar all-in", () => {
  const json = {
    interval: "RESPONSE_INTERVAL_QUARTER",
    range: { start: "2026-09-25T20:00:00Z", end: "2026-09-25T21:00:00Z" },
    base: [
      blok("2026-09-25T20:00:00Z", "2026-09-25T20:15:00Z", "0.19701"),
      blok("2026-09-25T20:15:00Z", "2026-09-25T20:30:00Z", "0.08"),
      blok("2026-09-25T20:30:00Z", "2026-09-25T20:45:00Z", "kapot"),
      blok("2026-09-25T20:45:00Z", "2026-09-25T21:00:00Z", 0.12),
    ],
    base_with_vat: [blok("2026-09-25T20:00:00Z", "2026-09-25T20:15:00Z", "0.2384")],
  };
  const q = parseEnergyZero(json);
  assert.equal(q.length, 3);
  assert.deepEqual(q.map((x) => x.startMs), [T0, T0 + Q, T0 + 3 * Q]);
  assert.equal(q[0]?.endMs, T0 + Q);
  assert.equal(q[0]?.eurPerKwh.toFixed(5), allInEurPerKwh(0.19701).toFixed(5));
  assert.equal(q[2]?.eurPerKwh.toFixed(4), allInEurPerKwh(0.12).toFixed(4));
  // Onzin levert een lege lijst, geen uitzondering.
  assert.deepEqual(parseEnergyZero(null), []);
  assert.deepEqual(parseEnergyZero({ base: "nee" }), []);
  assert.deepEqual(parseEnergyZero({ Prices: [{ price: 1, readingDate: "2026-09-25T20:00:00Z" }] }), []);
  assert.deepEqual(parseEnergyZero({ base: [{ start: "2026-09-25T20:00:00Z", end: "x", price: { value: "1" } }] }), []);
  // `Number(null)` en `Number("")` zijn 0 — een blok zonder waarde is geen blok à nul cent.
  for (const value of [null, "", "  ", [], undefined]) {
    assert.deepEqual(parseEnergyZero({ base: [blok("2026-09-25T20:00:00Z", "2026-09-25T20:15:00Z", value as never)] }), [], String(value));
  }
});

test("parseEnergyZero: een dubbele start telt één keer, een dagblok telt niet", () => {
  const q = parseEnergyZero({
    base: [
      blok("2026-09-25T20:00:00Z", "2026-09-25T20:15:00Z", "0.1"),
      blok("2026-09-25T20:00:00Z", "2026-09-25T20:15:00Z", "0.2"),
      blok("2026-09-25T20:15:00Z", "2026-09-25T20:00:00Z", "0.3"), // eind vóór begin
      blok("2026-09-25T00:00:00Z", "2026-09-26T00:00:00Z", "0.4"), // een dag is geen kwartier
      blok("2026-09-25T21:00:00Z", "2026-09-25T22:00:00Z", "0.5"), // een uur mag nog
    ],
  });
  assert.equal(q.length, 2);
  assert.equal(q[0]?.eurPerKwh.toFixed(4), allInEurPerKwh(0.2).toFixed(4));
  assert.equal((q[1]?.endMs ?? 0) - (q[1]?.startMs ?? 0), 4 * Q);
});

test("parseQuarters: wat uit opslag komt wordt niet vertrouwd", () => {
  const goed: Quarter = { startMs: T0, endMs: T0 + Q, eurPerKwh: 0.25 };
  const q = parseQuarters([goed, { startMs: T0 + Q, endMs: T0, eurPerKwh: 1 }, "x", { startMs: 1, endMs: 2, eurPerKwh: NaN }]);
  assert.deepEqual(q, [goed]);
  assert.deepEqual(parseQuarters("nee"), []);
});

test("mergeQuarters: nieuw wint op gelijke start, oud verdwijnt", () => {
  const oud: Quarter[] = [
    { startMs: T0 - 5 * Q, endMs: T0 - 4 * Q, eurPerKwh: 0.1 },
    { startMs: T0, endMs: T0 + Q, eurPerKwh: 0.2 },
  ];
  const nieuw: Quarter[] = [{ startMs: T0, endMs: T0 + Q, eurPerKwh: 0.3 }];
  const samen = mergeQuarters(oud, nieuw, T0 - Q);
  assert.deepEqual(samen, nieuw);
});

test("mergeQuarters: een uurblok van de andere bron veegt de kwartieren eronder weg", () => {
  const kwartieren: Quarter[] = [0, 1, 2, 3, 4].map((i) => ({ startMs: T0 + i * Q, endMs: T0 + (i + 1) * Q, eurPerKwh: 0.2 }));
  const uur: Quarter[] = [{ startMs: T0, endMs: T0 + 4 * Q, eurPerKwh: 0.3 }];
  const samen = mergeQuarters(kwartieren, uur, 0);
  assert.deepEqual(samen, [uur[0], kwartieren[4]]);
  // En dus telt een uur laden één uur energie, niet zeven kwartieren.
  const kost = chargingCost(T0, T0 + 4 * Q, 3.5, samen);
  assert.ok(kost !== null && kost.complete);
  assert.equal(kost.coveredMs, 4 * Q);
  assert.equal(kost.eur.toFixed(4), (3.5 * 0.3).toFixed(4));
});

const prijzen: Quarter[] = [0.2, 0.3, 0.4, 0.5].map((eurPerKwh, i) => ({ startMs: T0 + i * Q, endMs: T0 + (i + 1) * Q, eurPerKwh }));

test("chargingCost: elk kwartier tegen zijn eigen prijs, naar rato aan de randen", () => {
  // Eén vol kwartier aan 3,5 kW is 0,875 kWh; à 20 ct is dat 17,5 ct.
  const een = chargingCost(T0, T0 + Q, 3.5, prijzen);
  assert.ok(een !== null && een.complete);
  assert.equal(een.eur.toFixed(4), "0.1750");
  assert.equal(een.avgEurPerKwh.toFixed(2), "0.20");
  // Van halverwege het eerste tot halverwege het derde kwartier: ½×0,2 + 1×0,3 + ½×0,4 = 0,65 kWh-gewogen.
  const twee = chargingCost(T0 + Q / 2, T0 + 2.5 * Q, 3.5, prijzen);
  assert.ok(twee !== null && twee.complete);
  assert.equal(twee.eur.toFixed(4), (0.875 * (0.5 * 0.2 + 0.3 + 0.5 * 0.4)).toFixed(4));
  assert.equal(twee.avgEurPerKwh.toFixed(2), "0.30");
});

test("chargingCost: buiten de bekende prijzen wordt geschat, en dat staat erbij", () => {
  // Zes kwartieren laden, vier bekend (gemiddeld 35 ct): de laatste twee tellen tegen dat gemiddelde.
  const kost = chargingCost(T0, T0 + 6 * Q, 3.5, prijzen);
  assert.ok(kost !== null);
  assert.equal(kost.complete, false);
  assert.equal(kost.coveredMs, 4 * Q);
  assert.equal(kost.totalMs, 6 * Q);
  assert.equal(kost.avgEurPerKwh.toFixed(2), "0.35");
  assert.equal(kost.eur.toFixed(4), (0.875 * 6 * 0.35).toFixed(4));
  // Geen enkel bekend kwartier: niets te zeggen.
  assert.equal(chargingCost(T0 + 10 * Q, T0 + 12 * Q, 3.5, prijzen), null);
  assert.equal(chargingCost(T0, T0 + Q, 0, prijzen), null);
});

test("eurPerKm: prijs maal kWh uit de muur per procentpunt, per kilometer", () => {
  // 3,5 kW bij 10 procentpunt per uur is 0,35 kWh uit de muur per procentpunt; 2 km per procentpunt
  // maakt dat 0,175 kWh per km. Bij 20 ct/kWh is dat 3,5 ct/km.
  const s = { ratePpPerHour: 10, powerKw: 3.5, kmPerPp: 2 };
  assert.equal(((eurPerKm(0.2, s) ?? 0) * 100).toFixed(2), "3.50");
  // Een lagere stand laadt half zo snel aan half zoveel vermogen: dezelfde prijs per kilometer.
  assert.equal(
    ((eurPerKm(0.2, { ratePpPerHour: 5, powerKw: 1.75, kmPerPp: 2 }) ?? 0) * 100).toFixed(2),
    "3.50",
  );
  // Zonder snelheid of kilometers is er geen bedrag — nul zou "gratis" zeggen.
  assert.equal(eurPerKm(0.2, { ...s, ratePpPerHour: 0 }), null);
  assert.equal(eurPerKm(0.2, { ...s, kmPerPp: 0 }), null);
});

test("covered: alleen waar als elk moment een prijs heeft", () => {
  assert.equal(covered(T0, T0 + 4 * Q, prijzen), true);
  assert.equal(covered(T0, T0 + 4 * Q + 1, prijzen), false);
  assert.equal(covered(T0 - 1, T0 + Q, prijzen), false);
  assert.equal(covered(T0, T0, []), true); // niets te laden, niets te weten
});

test("de prijs per km over het logboek: euro's per geladen procentpunt, gedeeld door km per procentpunt", () => {
  const beurt = (from: number, to: number, eur: number | null, estimated = false) =>
    ({ startMs: 0, endMs: 0, fromPercent: from, toPercent: to, km: null, kwh: null, eur, amps: 16, estimated });
  const log = [
    beurt(20, 80, 6), // 60 pp voor € 6
    beurt(40, 80, 2), // 40 pp voor € 2
    beurt(10, 90, 50, true), // geschat eind%: telt niet
    beurt(30, 70, null), // elders geladen, geen bedrag: telt niet
  ];
  const r = paidEurPerKm(log, 2); // € 8 / 100 pp = 8 ct per pp, 2 km per pp
  assert.equal(r?.n, 2);
  assert.equal(r?.eur, 8);
  assert.ok(Math.abs((r?.eurPerKm ?? 0) - 0.04) < 1e-12);
  assert.equal(paidEurPerKm(log, NaN), null); // bereik onbekend
  assert.equal(paidEurPerKm([beurt(30, 70, null)], 2), null);
});

test("missingDays: elke ontbrekende dag apart, morgen pas vanaf 13:00", () => {
  const at = (day: number, h: number) => new Date(2026, 11, day, h).getTime();
  const dag = (day: number) => ({ startMs: at(day, 0), endMs: at(day + 1, 0), eurPerKwh: 0.2 });
  const eindMorgen = localDay(at(24, 0), 2);
  assert.deepEqual(missingDays(at(24, 21), eindMorgen, at(24, 21), []), [at(24, 0), at(25, 0)]);
  // De fout van 2026-12-24: vandaag bekend, morgen niet, en morgen werd nooit gevraagd.
  assert.deepEqual(missingDays(at(24, 21), eindMorgen, at(24, 21), [dag(24)]), [at(25, 0)]);
  assert.deepEqual(missingDays(at(24, 21), eindMorgen, at(24, 21), [dag(24), dag(25)]), []);
  assert.deepEqual(missingDays(at(24, 12), eindMorgen, at(24, 12), []), [at(24, 0)]);
  // Een oude beurt over middernacht vraagt alleen haar eigen dagen.
  assert.deepEqual(missingDays(at(10, 22), at(11, 3), at(24, 21), []), [at(10, 0), at(11, 0)]);
});
