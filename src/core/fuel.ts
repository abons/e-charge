/**
 * De tanklog van een brandstofauto (`Car.fuel`): tankbeurten en het verbruik dat eruit volgt. Puur;
 * opslag en scherm zitten in `main.ts`.
 *
 * Het verbruik is **vol-tot-vol**: tussen twee beurten waarbij de tank is volgegooid zijn de getankte
 * liters precies wat er verreden is. Een beurt die niet vol was telt mee in het eerstvolgende volle
 * stuk; wat vóór de eerste volle beurt ligt heeft geen beginpunt en telt niet. Net als bij het laden:
 * geen aannames, alleen wat er in de log staat.
 */
export interface Tank {
  /** Moment van bewaren; de sleutel van de regel. */
  id: number;
  /** `jjjj-mm-dd`, de dag van het tanken. */
  date: string;
  /** Kilometerstand bij het tanken. */
  km: number;
  liters: number;
  /** Wat de beurt kostte; `null` = niet ingevuld. */
  eur: number | null;
  /** De tank is volgegooid. */
  full: boolean;
}

/** Een stuk tussen twee volle tankbeurten. */
export interface Stretch {
  /** De `id` van de volle beurt die het stuk afsluit. */
  endId: number;
  km: number;
  liters: number;
  /** Som van de bedragen; `null` als er één in het stuk ontbreekt. */
  eur: number | null;
}

const getal = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function isDate(v: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

/** Op km-stand, en bij gelijke stand op volgorde van bewaren: de teller loopt nooit terug, een datum kan dubbel zijn. */
export function sortTanks(tanks: Tank[]): Tank[] {
  return [...tanks].sort((a, b) => a.km - b.km || a.id - b.id);
}

/** De lijst uit opslag; kapotte regels en dubbele id's vallen stil weg. */
export function parseTanks(raw: string | null): Tank[] {
  if (raw === null) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const tanks: Tank[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const o = item as Record<string, unknown>;
    const id = getal(o["id"]);
    const km = getal(o["km"]);
    const liters = getal(o["liters"]);
    const date = typeof o["date"] === "string" ? o["date"] : "";
    if (id === null || km === null || liters === null || !isDate(date) || !(km >= 0) || !(liters > 0) || seen.has(id)) continue;
    seen.add(id);
    const eur = getal(o["eur"]);
    tanks.push({ id, date, km, liters, eur: eur !== null && eur >= 0 ? eur : null, full: o["full"] !== false });
  }
  return sortTanks(tanks);
}

/** Voeg toe of vervang op `id`. */
export function withTank(tanks: Tank[], tank: Tank): Tank[] {
  return sortTanks([...tanks.filter((t) => t.id !== tank.id), tank]);
}

export function withoutTank(tanks: Tank[], id: number): Tank[] {
  return tanks.filter((t) => t.id !== id);
}

/** De stukken vol-tot-vol, oudste eerst. Een stuk zonder kilometers (twee keer dezelfde stand) valt weg. */
export function stretches(tanks: Tank[]): Stretch[] {
  const uit: Stretch[] = [];
  let vanKm: number | null = null;
  let liters = 0;
  let eur: number | null = 0;
  for (const t of sortTanks(tanks)) {
    if (vanKm !== null) {
      liters += t.liters;
      eur = eur === null || t.eur === null ? null : eur + t.eur;
    }
    if (!t.full) continue;
    if (vanKm !== null && t.km > vanKm) uit.push({ endId: t.id, km: t.km - vanKm, liters, eur });
    vanKm = t.km;
    liters = 0;
    eur = 0;
  }
  return uit;
}

export interface Usage {
  km: number;
  liters: number;
  /** Liter per 100 km. */
  per100: number;
  /** Kilometer per liter ("1 op …"). */
  kmPerLiter: number;
  /** Over de stukken waarvan elk bedrag bekend is; `null` als er geen is. */
  eurPerKm: number | null;
}

/** Het verbruik over een aantal stukken samen (liters en kilometers opgeteld, geen gemiddelde van gemiddelden). */
export function usage(parts: Stretch[]): Usage | null {
  const km = parts.reduce((s, p) => s + p.km, 0);
  const liters = parts.reduce((s, p) => s + p.liters, 0);
  if (!(km > 0) || !(liters > 0)) return null;
  const betaald = parts.filter((p) => p.eur !== null);
  const eurKm = betaald.reduce((s, p) => s + p.km, 0);
  return {
    km,
    liters,
    per100: (liters / km) * 100,
    kmPerLiter: km / liters,
    eurPerKm: eurKm > 0 ? betaald.reduce((s, p) => s + (p.eur ?? 0), 0) / eurKm : null,
  };
}

const cel = (n: number | null, decimals: number): string => (n === null ? "" : n.toFixed(decimals).replace(".", ","));

/** De tanklog als markdown-tabel, om buiten de telefoon te bewaren. Er staat geen kenteken in. */
export function tanksToMarkdown(tanks: Tank[]): string {
  const rows = sortTanks(tanks).map((t) => `| ${t.date} | ${t.km} | ${cel(t.liters, 2)} | ${cel(t.eur, 2)} | ${t.full ? "ja" : "nee"} |`);
  return ["| datum | km | liter | € | vol |", "| --- | --- | --- | --- | --- |", ...rows].join("\n");
}
