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

- **De tanklog op de telefoon bekijken** (2026-12-11, 137 tests groen, gezien in headless Chrome op
  412×915): zet de Auris erin met het vinkje Brandstofauto. Niet gezien: de datumkiezer van Android, of
  ⛽ Bewaar boven het toetsenbord blijft, en de lijst bij veel tankbeurten (alles staat onder elkaar, niet
  ingeklapt). Een tankbeurt bewerken kan nog niet (wissen en opnieuw invoeren).
  - **De oude Auris-tanklog erin plakken** (2026-12-11): 67 beurten uit `kilometerstand.xlsx` (2017-08 t/m
    2022-05), als tabel naar de eigenaar gestuurd; in headless Chrome geplakt: 1 op 18,2, 8,9 ct/km over
    40.522 km. De beurt van 14 mei 2022 (10,23 l na 759 km, "1,3 l/100 km") was vermoedelijk niet vol;
    de spreadsheet zegt het niet. Plakken op de telefoon zelf is niet gezien.
- **De laadtimer op de telefoon bekijken** (2026-12-13, gezien in headless Chrome 412×915):
  tik op Start → tijd → ⚡. Niet gezien: de tijdkiezer van Android, een echte nacht (start op de timer,
  bedrag bij ⏹), en wat de Leaf doet als je insteekt ná de timertijd (de app telt dan morgen).
  - **De twee beurten met het verkeerde bedrag**: de eigenaar opent ze en tikt "↻ Reken € opnieuw"
    (prijzen van dagen terug worden opgehaald, dus met bereik).
  - Na de review (2026-12-13, 156 tests, in headless Chrome gezien): de melding bij ⏹ vóór de timer,
    "herrekend: € x (was € y)" na bewerken, en "t.o.v. timer" achter Goedkoopste start. Niet op de telefoon.
- **De Leaf op afstand verwarmen en laden** (2026-12-13, de eigenaar wil dit later oppakken; geen
  e-charge-werk maar een eigen project). NissanConnect EV is uit; onderzocht zijn OVMS (kant-en-klaar of
  firmware op eigen ESP32), simppeliTCU op een LilyGO T-2CAN en een schakelaar in de meterkast. Stand,
  prijzen en open vragen staan in het sessiegeheugen `leaf-afstandsbediening-onderzoek` (map
  `~/.claude/projects/E--werk-androidApps-e-charge/memory/`). Nog niets besteld. Eerst: wifi-bereik in de
  auto op beide parkeerplekken testen.
- **De autokeuze op de telefoon bekijken** (2026-10-06): kenteken koppelen en de ⓘ-modal zijn op de
  telefoon gezien (79 tests). **Nog niet gezien**: merk/model/uitvoering kiezen in de dialoog en de
  zin "schatting uit accugrootte" in de ⓘ voor een nieuwe auto. Probeer een tweede auto zonder kenteken.
  - **Het meten in de eerste beurt** (`learnRate`) is unit-getest maar niet in een echte beurt gezien:
    zet een tweede auto aan de lader, voer na >= 30 min een aflezing in en kijk of de ⓘ
    "gemeten in de eerste beurt" zegt. Sinds de review telt alleen een echte aflezing als begin
    (`Session.real`): niet na een standwissel, niet als Huidig nog de schatting van een ⏹ is. De fixes
    uit die review (kenteken dubbel, Enter tijdens de opzoeking, oude `leaf`-keuze, `real`) zijn niet in een
    browser gezien: alleen `activeCar` is getest.
  - De accutabel (`evtable.ts`) heeft 118 uitvoeringen (31 merken): verversen met
    `node scripts/ev-data.mjs`; bron en MIT-licentie: open-ev-data. Dacia en Toyota staan met de hand
    in `evextra.ts` (7 uitvoeringen; Spring en bZ4X uit ev-database, C-HR+ en Urban Cruiser met WLTP × 1,2).


## Openstaand

- **De prijsgrafiek kent de laadtimer niet** (review 2026-12-13, `renderPriceDialog` in `src/main.ts`):
  met een timer tekent hij nog de band "nu starten" en zegt "Nu starten kost … je bespaart …"; alleen de
  regel Goedkoopste start op het hoofdscherm vergelijkt al met de timer (`timerBasis`).
- **Een timer die net voorbij is, telt als morgen** (review 2026-12-13, `toggleCharging` in `src/main.ts`,
  `nextClock` in `src/core/time.ts`): tik je ⚡ vlak na de timerminuut, dan wacht de app 24 uur terwijl de
  auto mogelijk al laadt. Nu vangt alleen de melding bij ⏹ dat op; een marge is niet gekozen omdat niet
  gezien is wat de Leaf dan doet.
- **Ongecommit werk van 2026-12-11 in de werkmap** (2026-12-14, de eigenaar: laten staan): `src/main.ts`
  (meldingen bij de tanklog-link, "Tot nu toe gemiddeld"), `src/core/fuel.ts`, `src/core/price.ts`, hun
  tests, `design.md` en de bovenste twee todo-punten. Niet gereviewd, niet live; tests ermee groen (156).
  ⚠️ Commit daarom op naam en per hunk: `git add src/main.ts` neemt ze mee.

- **Delen met een partner op twee telefoons proberen** (2026-10-10). Staat live: Firebase-project
  `hrbons-echarge` (Firestore eur3, regels met `history` gepubliceerd, sleutel beperkt tot
  `https://abons.github.io/*`), 115 tests met een nagebootste Firestore. Gemeten vanaf de echte origin:
  GET, preflight en 403 op een niet-toegestaan veld. **Niet gezien**: een tweede échte telefoon, en een
  echte geschiedenisregel (`echarge/<id>/history`; ontstaat bij de eerstvolgende synchronisatie van de
  telefoon van de eigenaar). Proef: partner vult kenteken `XL312T` bij zijn auto in, ziet 8 beurten en de
  sessie, A start/stopt en B ziet het binnen een minuut, een × op A verdwijnt op B, en "Zet terug" bij een
  opname werkt. Opruimen: `echarge/<id>/history/x` is een leeg testdocument van mij (alleen via de console
  te wissen, de regels staan geen delete toe).

- **De laadstand op de telefoon bekijken** (2026-09-27). De keuzelijst is een gewone `<select>`
  met een eigen pijltje; Android opent daar zijn eigen kiezer voor, en of die vier regels
  (`10 A · 2,2 kW`) leesbaar zijn en de knop niet verspringt, is in Chromium niet te zien. Zet hem
  bij de volgende beurt op de stand waar de knop op het blok staat — de app rekent anders met
  3,5 kW terwijl er 1,75 stroomt.
- **De kostenregel weet niet dat de stroom van het dak komt.** Ze rekent elk kwartier tegen de
  afnameprijs; wie overdag op eigen zon laadt, betaalt in werkelijkheid de gemiste
  terugleverprijs van dat kwartier (bij Zonneplan de kale EPEX, midden op een zonnige dag vaak
  bijna nul). De regel overschat zo'n beurt dus. Het aandeel eigen opwek is zonder
  omvormerkoppeling niet te weten, en die past niet bij *de app weet niets van buiten* — dus dit
  blijft zo, tenzij een lagere stand op zonnige dagen (zie de laadstandkeuze in `design.md`)
  vaak genoeg voorkomt om er een "op eigen zon"-vinkje voor te willen. Dan is de som: dezelfde
  kwartieren tegen `allInEurPerKwh` zónder opslag en belasting.
- **De kostenregel op de telefoon nakijken** (2026-09-25, tweede poging). De eerste versie zei
  "geen prijzen"; de bron is nu `public.api.energyzero.nl`, waarvan een GitHub-runner de CORS-header
  voor `abons.github.io` heeft gezien en die 288 kwartieren per aanroep gaf. Open de app: er hoort
  een bedrag te staan met "EnergyZero" in de regel onderaan. Een laadbeurt die over 13:00 heen
  loopt naar morgen staat tot dan als "deels geschat".
- **De tariefconstanten controleren tegen je Zonneplan-rekening**: 1,652 ct opslag (excl. btw) en
  9,161 ct energiebelasting 2026 komen van vergelijkingssites, niet van de tariefkaart zelf. Eén
  kwartier in de Zonneplan-app naast de app leggen zegt genoeg; ze staan in `src/core/price.ts`.
- **Het laadvermogen staat op 3,5 kW, afgelezen op de lader zelf** (2026-09-13). Het is het enige
  getal van de kabel dat de app nog gebruikt, en alleen voor kWh en kosten; de laadtijd komt uit het
  logboek. Wat nog open is: de lader toont wat hij *nu* trekt, niet het gemiddelde over zeven uur.
  - Het blok hééft een standenknop (8 tot 16 A, 2026-09-27), en sinds die dag staat hij ook op het
    scherm. **Controleer de tussenstanden**: `CHARGE_CURRENTS_A` zegt 8/10/13/16, en 10 en 13 zijn
    aangenomen, niet afgelezen. Staat er iets anders op de knop, dan is het één regel in `charge.ts`.
  - **Twee beurten op 8 of 10 A in `log.md`** (de app zet de stand in `opm`) vervangen de schaling
    "geschat uit 16 A" door een eigen snelheid; tot dan is een lage stand een rekenregel en geen
    meting, en waarschijnlijk te optimistisch (de overhead van de boordlader).
- ⚠️ **15 A door een gewoon stopcontact is over de grens.** De contactdoos achter de schuur is door
  de vorige bewoner geplaatst en niet nagekeken; schuko is voor korte pieken gemaakt, niet voor zes
  uur aan één stuk op 15 A. Met de aflezing van 3,5 kW is dit geen theoretisch punt meer: voel na
  een uur laden aan de stekker. Handwarm is normaal, te heet om vast te houden niet — dan hoort de
  kabel een stand lager — en die stand kies je sinds 2026-09-27 ook op het scherm, zodat de
  laadtijd meegaat (10 A → 2,2 kW, 13 A → 2,8 kW naar rato van de aflezing) — of er hoort een
  echt laadpunt te komen.
- **Vul `log.md`, en de startwaarden verdwijnen.** De app rekent op je eigen beurten zodra er drie
  op 16 A afgelezen zijn (twee op een lagere stand, drie km-paren). Noteer bij het afkoppelen de
  het echte percentage van het dashboard — een beurt zonder aflezing telt niet mee — en bij het
  insteken de kilometerstand.
- **Het bereik komt uit septembercijfers.** 2,0 km per procentpunt is het gemiddelde van zomerse
  ritten; in de winter ligt het verbruik 20–30% hoger en de app toont dan te veel bereik. Het
  venster van 8 beurten laat koude ritten vanzelf meetellen, maar tot die er zijn is het getal
  optimistisch. Loggen in de winter, of het onderste kwartiel als voorzichtiger keuze (afgewezen,
  zie `design.md`).
- **De agenda-download op een echte telefoon.** In Chromium komt het `.ics` goed binnen, maar of
  Android hem aan de agenda-app aanbiedt (en of de melding meekomt) is niet te zien in een headless
  browser.

- **Het icoon**: sinds 2026-10-06 zijn er PNG's van 192 en 512 en een maskable (in het manifest),
  zodat Chrome er een echte app van maakt; de maskable is niet op een toestel bekeken.
- **Winterverlies is niet gemodelleerd.** Bij vorst gaat een deel van het vermogen naar het
  verwarmen van het pakket, en dan duurt laden langer dan deze app zegt. Het venster van de laatste
  8 afgelezen beurten laat dat vanzelf meetellen zodra er koude beurten in staan — een aparte factor
  is niet nodig, maar de eerste koude beurten zijn de proef.
- **Verbruiksgrafiek (📈 op Loggen): op de telefoon alleen de staven gezien (2026-10-10).** Nog niet bekeken: een tik op een staaf (uitlezing `#usagereadout`, rand om de gekozen staaf), de overbrugde 2→10 okt-staaf en de breedte bij 12 staven; boven de grafiek staat een lege strook voor de uitlezing.
