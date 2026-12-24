import { localDay, mergeQuarters, missingDays, parseEnergyZero, parseQuarters, type Quarter } from "./core/price.js";

/**
 * De kwartierprijzen van het net halen en op deze telefoon bewaren. Dit is de enige plek in de app
 * die een netwerk aanraakt (sinds 2026-09-25, zie `design.md`), en hij is er niet van afhankelijk:
 * wat eenmaal opgehaald is blijft in `localStorage` staan, en zonder bereik rekent het scherm
 * gewoon door met wat het heeft — of zegt het dat er geen prijzen zijn.
 *
 * Eén bron: de publieke prijzen-API van EnergyZero, zonder sleutel, met de EPEX day-ahead per
 * kwartier — dezelfde markt waar Zonneplan zijn kwartierprijs van maakt. Vanaf een GitHub-runner
 * nagemeten (2026-09-25): de GET én de preflight geven `access-control-allow-origin` voor
 * `abons.github.io`, dus de browser mag erbij. De alternatieven vielen af: het oude
 * `api.energyzero.nl/v1/energyprices` kent geen kwartieren (lege lijst), hun GraphQL alleen uren,
 * en Energy-Charts (Fraunhofer) staat alleen zijn eigen origin toe — precies waarom de eerste
 * versie op de telefoon "geen prijzen" zei.
 *
 * ⚠️ Ophalen is zuinig: alleen als de laadbeurt buiten de bekende prijzen valt — of, voor het
 * startadvies en de prijsgrafiek (`ensureAhead`), vandaag en na 13:00 morgen ontbreken — en dan elke
 * dag hooguit één keer per kwartier. De prijzen van morgen verschijnen rond 13:00–15:00; een laadbeurt die vanavond
 * over middernacht loopt, krijgt ze dus vanzelf zodra ze er zijn.
 */

const KEY = "e-charge.prices";
const RETRY_MS = 15 * 60_000;
const SOURCE = "EnergyZero";

interface Stored {
  source: string;
  quarters: Quarter[];
}

let stored: Stored = read();
/** Per dag (lokale middernacht) de laatste poging: vandaag ophalen mag morgen niet tegenhouden. */
const lastAttempt = new Map<number, number>();
let inflight = false;
let failed = false;

function read(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return { source: "", quarters: [] };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { source: "", quarters: [] };
    const { source, quarters } = parsed as Record<string, unknown>;
    return { source: typeof source === "string" ? source : "", quarters: parseQuarters(quarters) };
  } catch {
    return { source: "", quarters: [] };
  }
}

function write(value: Stored): void {
  stored = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* zonder opslag blijven de prijzen deze sessie staan; de volgende start haalt ze opnieuw */
  }
}

/** Alle bekende kwartieren, oudste eerst. */
export function known(): Quarter[] {
  return stored.quarters;
}

/** Waar de prijzen vandaan kwamen — voor de regel onderaan het scherm. Leeg zolang er niets is. */
export function sourceName(): string {
  return stored.source;
}

/** Wat het scherm kan melden als er voor een laadbeurt (nog) geen prijs is. */
export function status(): "ophalen" | "mislukt" | "stil" {
  if (inflight) return "ophalen";
  return failed ? "mislukt" : "stil";
}

/** `dd-mm-jjjj` in lokale tijd — zo wil de API de dag, en de dag is hier een lokale dag. */
function apiDate(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function url(dayMs: number): string {
  return (
    "https://public.api.energyzero.nl/public/v1/prices" +
    `?energyType=ENERGY_TYPE_ELECTRICITY&date=${apiDate(dayMs)}&interval=INTERVAL_QUARTER`
  );
}

/**
 * Zorg dat [fromMs, toMs) prijzen heeft; haalt ze zo nodig op en roept [onUpdate] zodra er iets
 * veranderd is. Synchroon klaar als alles al bekend is of er net nog geprobeerd is.
 */
export function ensure(fromMs: number, toMs: number, onUpdate: () => void): void {
  if (inflight) return;
  const now = Date.now();
  // ⚠️ Eén aanroep per dag: de API geeft alleen de gevraagde dag. Tot eind 2026 kwamen gisteren en
  // morgen mee, en toen dat stopte bleef het startadvies zonder de prijzen van morgen.
  const days = missingDays(fromMs, toMs, now, stored.quarters).filter(
    (d) => now - (lastAttempt.get(d) ?? -Infinity) >= RETRY_MS,
  );
  if (days.length === 0) return;
  for (const d of days) lastAttempt.set(d, now);
  inflight = true;
  void fetchQuarters(days)
    .then((quarters) => {
      inflight = false;
      // Alleen morgen gevraagd en niets gekregen: die is dan nog niet gepubliceerd (404), geen storing.
      failed = quarters.length === 0 && days[0]! <= now;
      if (quarters.length > 0) {
        // Ouder dan drie dagen is voor deze app verleden tijd — behalve als de laadbeurt zelf zo
        // oud is: wat net voor haar is opgehaald, mag niet meteen weer weg, anders is ze nooit
        // gedekt en gaat elk kwartier hetzelfde venster opnieuw naar de bron.
        const keepFromMs = Math.min(days[0]!, localDay(now, -3));
        write({ source: SOURCE, quarters: mergeQuarters(stored.quarters, quarters, keepFromMs) });
      }
      onUpdate();
    })
    .catch((e: unknown) => {
      // `fetchQuarters` verwerpt zelf nooit; dit vangt een `onUpdate` (→ `render`) die gooit.
      inflight = false;
      console.error("prijzen: bijwerken mislukt", e);
    });
}

/**
 * Voor het startadvies: de prijzen tot het eind van morgen. Dat morgen pas vanaf 13:00 gevraagd wordt,
 * regelt `missingDays`.
 */
export function ensureAhead(nowMs: number, onUpdate: () => void): void {
  ensure(nowMs, localDay(nowMs, 2), onUpdate);
}

async function fetchQuarters(days: number[]): Promise<Quarter[]> {
  let all: Quarter[] = [];
  for (const day of days) {
    try {
      const resp = await fetch(url(day), { mode: "cors", cache: "no-store" });
      if (!resp.ok) continue;
      all = mergeQuarters(all, parseEnergyZero(await resp.json()), 0);
    } catch {
      /* geen net — dan blijft wat er is, en over een kwartier nog eens */
    }
  }
  return all;
}
