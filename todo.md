# e-charge — openstaand werk

> **Alleen wat nog open is.** Het waarom staat in `design.md`, de regels in `CLAUDE.md`.

**Stand:** live op <https://abons.github.io/e-charge/> sinds 2026-09-11; 92/92 tests groen
(2026-10-08). Pages staat aan en de deploy loopt: workflow-run 13 is groen en zette
`2ca50ed` neer (PR #9, de laadstandkeuze), precies wat er nu op `main` staat. In Chromium op
telefoonformaat doorlopen: leeg scherm, 43 → 90%, "laden niet nodig", klemmen op 0–100, doel dat een
reload overleeft, `morgen` over middernacht, de `.ics`-download, offline na een reload, de aftelling
na ⚡ Start laden (inclusief herstart en tussentijdse aflezing), het logboek (bewaren, aanvullen,
kopiëren, verwijderen), en de laadstand (wisselen vóór en tijdens het laden, herlaad, de stand in de
logregel). **Nog niet op een echte telefoon gezien.**

## Hier begint de volgende sessie

- **De Leaf op afstand verwarmen en laden** (2026-12-13, de eigenaar wil dit later oppakken; geen
  e-charge-werk maar een eigen project). NissanConnect EV is uit; onderzocht zijn OVMS (kant-en-klaar of
  firmware op eigen ESP32), simppeliTCU op een LilyGO T-2CAN en een schakelaar in de meterkast. Stand,
  prijzen en open vragen staan in het sessiegeheugen `leaf-afstandsbediening-onderzoek` (map
  `~/.claude/projects/E--werk-androidApps-e-charge/memory/`). Nog niets besteld. Eerst: wifi-bereik in de
  auto op beide parkeerplekken testen.


## Openstaand

- **Een timer die net voorbij is, telt als morgen** (review 2026-12-13, `toggleCharging` in `src/main.ts`,
  `nextClock` in `src/core/time.ts`): tik je ⚡ vlak na de timerminuut, dan wacht de app 24 uur terwijl de
  auto mogelijk al laadt. Nu vangt alleen de melding bij ⏹ dat op; een marge is niet gekozen omdat niet
  gezien is wat de Leaf dan doet.
- **De tariefconstanten controleren tegen je Zonneplan-rekening**: 1,652 ct opslag (excl. btw) en
  9,161 ct energiebelasting 2026 komen van vergelijkingssites, niet van de tariefkaart zelf. Eén
  kwartier in de Zonneplan-app naast de app leggen zegt genoeg; ze staan in `src/core/price.ts`.
- **Het laadvermogen staat op 3,5 kW, afgelezen op de lader zelf** (2026-09-13). Het is het enige
  getal van de kabel dat de app nog gebruikt, en alleen voor kWh en kosten; de laadtijd komt uit het
  logboek. Wat nog open is: de lader toont wat hij *nu* trekt, niet het gemiddelde over zeven uur.
  - Het blok hééft een standenknop (8 tot 16 A, 2026-09-27), en sinds die dag staat hij ook op het
    scherm. **Controleer de tussenstanden**: `CHARGE_CURRENTS_A` zegt 8/10/13/16, en 10 en 13 zijn
    aangenomen, niet afgelezen. Staat er iets anders op de knop, dan is het één regel in `charge.ts`.
- **De agenda-download op een echte telefoon.** In Chromium komt het `.ics` goed binnen, maar of
  Android hem aan de agenda-app aanbiedt (en of de melding meekomt) is niet te zien in een headless
  browser.

- **Het icoon**: sinds 2026-10-06 zijn er PNG's van 192 en 512 en een maskable (in het manifest),
  zodat Chrome er een echte app van maakt; de maskable is niet op een toestel bekeken.
- **Verbruiksgrafiek (📈 op Loggen): op de telefoon alleen de staven gezien (2026-10-10).** Nog niet bekeken: een tik op een staaf (uitlezing `#usagereadout`, rand om de gekozen staaf), de overbrugde 2→10 okt-staaf en de breedte bij 12 staven; boven de grafiek staat een lege strook voor de uitlezing.
