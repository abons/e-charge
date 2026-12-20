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

/** Een getal uit een tabelcel: komma of punt, een duizendpunt alleen als er ook een komma staat ("1.234,5"). */
function celGetal(raw: string): number | null {
  let t = raw.trim().replace(/^€\s*/, "");
  if (t.includes(",") && t.includes(".")) t = t.replace(/\./g, "");
  t = t.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** `jjjj-mm-dd` of `dd-mm-jjjj` (ook met `/`); anders `null`. */
function celDatum(raw: string): string | null {
  const t = raw.trim();
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(t);
  const nl = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(t);
  const [j, m, d] = iso !== null ? [iso[1], iso[2], iso[3]] : nl !== null ? [nl[3], nl[2], nl[1]] : [];
  if (j === undefined || m === undefined || d === undefined) return null;
  const datum = `${j}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const echt = new Date(Number(j), Number(m) - 1, Number(d));
  return echt.getMonth() === Number(m) - 1 && echt.getDate() === Number(d) ? datum : null;
}

/**
 * Een geplakte tanklog: de tabel die "Kopieer tanklog" maakt (`tanksToMarkdown`), of dezelfde kolommen
 * met tabs of puntkomma's ertussen (cellen uit een spreadsheet). Volgorde: datum, km, liter, €, vol.
 * Kop- en scheidingsregels en lege regels tellen niet; een regel waar datum, km of liters niet uit te
 * halen zijn is `overgeslagen`. Zonder vol-kolom telt een beurt als vol.
 */
export function parseTankTable(text: string): { tanks: Omit<Tank, "id">[]; skipped: number } {
  const tanks: Omit<Tank, "id">[] = [];
  let skipped = 0;
  // Kolomvolgorde; een kopregel die met "datum" begint mag hem herschikken (een eigen spreadsheet met
  // "kmstand", "gereden", "bedrag", "liter" ertussen). Onbekende kolommen worden overgeslagen.
  let kol = { datum: 0, km: 1, liter: 2, eur: 3, vol: 4 };
  for (const regel of text.split(/\r?\n/)) {
    const t = regel.trim();
    if (t === "" || /^\|?[\s|:-]+\|?$/.test(t)) continue;
    const cellen = (t.includes("|") ? t.replace(/^\|/, "").replace(/\|$/, "").split("|") : t.split(/\t|;/)).map((c) => c.trim());
    if (/^datum$/i.test(cellen[0] ?? "")) {
      const naam = cellen.map((c) => c.toLowerCase().replace(/[^a-z€]/g, ""));
      const zoek = (...namen: string[]): number => naam.findIndex((c) => namen.includes(c));
      kol = { datum: 0, km: zoek("km", "kmstand", "kilometerstand"), liter: zoek("liter", "liters", "l"), eur: zoek("€", "bedrag", "eur", "euro", "prijs"), vol: zoek("vol") };
      continue;
    }
    const cel = (i: number): string => (i < 0 ? "" : (cellen[i] ?? "").trim());
    const date = celDatum(cel(kol.datum));
    // Een km-stand is heel: "70.033" is zeventigduizend (duizendpunt), geen zeventig.
    const kmCel = cel(kol.km);
    const km = celGetal(/^\d{1,3}(\.\d{3})+$/.test(kmCel) ? kmCel.replace(/\./g, "") : kmCel);
    const liters = celGetal(cel(kol.liter));
    const eurCel = cel(kol.eur);
    const eur = eurCel === "" ? null : celGetal(eurCel);
    const vol = cel(kol.vol).toLowerCase();
    if (date === null || km === null || !Number.isInteger(km) || liters === null || !(liters > 0) || (eurCel !== "" && eur === null)) {
      skipped++;
      continue;
    }
    tanks.push({ date, km, liters, eur, full: !["nee", "n", "0", "false", "nvt"].includes(vol) });
  }
  return { tanks, skipped };
}

/**
 * Geplakte beurten erbij. Een beurt met dezelfde km-stand en liters als een bestaande is dezelfde beurt
 * en komt er niet dubbel in (twee keer plakken mag). `firstId` geeft de nieuwe beurten hun sleutel.
 */
export function withImported(tanks: Tank[], incoming: Omit<Tank, "id">[], firstId: number): { tanks: Tank[]; added: number } {
  // Op twee decimalen, zoals `tanksToMarkdown` ze schrijft: een teruggeplakte kopie van 45,678 l is 45,68.
  const sleutelVan = (t: Omit<Tank, "id">) => `${t.km}|${Math.round(t.liters * 100)}`;
  const al = new Set(tanks.map(sleutelVan));
  const erbij: Tank[] = [];
  for (const t of incoming) {
    const sleutel = sleutelVan(t);
    if (al.has(sleutel)) continue;
    al.add(sleutel);
    erbij.push({ ...t, id: firstId + erbij.length });
  }
  return { tanks: sortTanks([...tanks, ...erbij]), added: erbij.length };
}

const cel = (n: number | null, decimals: number): string => (n === null ? "" : n.toFixed(decimals).replace(".", ","));

/** De tanklog als markdown-tabel, om buiten de telefoon te bewaren. Er staat geen kenteken in. */
export function tanksToMarkdown(tanks: Tank[]): string {
  const rows = sortTanks(tanks).map((t) => `| ${t.date} | ${t.km} | ${cel(t.liters, 2)} | ${cel(t.eur, 2)} | ${t.full ? "ja" : "nee"} |`);
  return ["| datum | km | liter | € | vol |", "| --- | --- | --- | --- | --- |", ...rows].join("\n");
}

/** Wat een tanklog-link meebrengt: de tabel, en voor welke auto (kenteken, eigen naam). */
export interface TankLink {
  plate: string | null;
  label: string;
  text: string;
}

/**
 * Een tanklog als link, `#tanklog=<tabel>&auto=<kenteken>&naam=<naam>`, zodat een tanklog in één tik op de
 * telefoon staat. Alles staat ná de `#`: dat gaat niet naar de server, en de link zelf staat nergens in de
 * repo (het kenteken hoort niet in iets publieks). Zonder `tanklog` is het geen tanklog-link: `null`.
 */
export function parseTankLink(hash: string): TankLink | null {
  const p = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const text = p.get("tanklog");
  if (text === null || text.trim() === "") return null;
  const plate = (p.get("auto") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return { plate: /^[A-Z0-9]{6}$/.test(plate) ? plate : null, label: (p.get("naam") ?? "").trim(), text };
}

/** De andere kant van `parseTankLink`: het stuk vanaf de `#`. */
export function tankLinkHash(text: string, plate: string | null, label: string): string {
  const p = new URLSearchParams({ tanklog: text });
  if (plate !== null) p.set("auto", plate);
  if (label !== "") p.set("naam", label);
  return `#${p.toString()}`;
}
