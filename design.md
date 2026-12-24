# e-charge — ontwerpkeuzes

> Eén keuze per notitie, zelfde opzet als de zusters. Kort, want deze app is klein en hoort klein
> te blijven.

## De app weet niets van de auto — 2026-09-11

Bij het ontstaan was dit expliciet: geen backend, geen login, geen cloud, geen Nissan API, geen OBD,
geen externe service. Dat is niet alleen een beperking maar het hele ontwerp: wat je overhoudt is
een rekenmachine met twee invoervelden, en die werkt offline, gaat nooit stuk door een API die
verandert, en heeft niets te onderhouden. Wie ooit "maar dan haalt hij het percentage zelf op" wil,
bouwt een andere app.

## Geen aannames: alleen het logboek — 2026-10-06

De eigenaar vond de voetregel onduidelijk ("kWh bruikbaar", "rendement") en wilde geen aannames meer:
*alleen op logboek gebaseerde data*. Het onderzoek met drie agents (rekenkunde, tekst, regressie) gaf:

- **Capaciteit en rendement zijn van buitenaf niet te scheiden** en de app heeft ze niet nodig. De
  laadtijd hangt alleen af van `vermogen × rendement ÷ capaciteit`, en dat is één getal dat het
  logboek rechtstreeks geeft: procentpunt per uur. De 30,5 kWh was een omweg om 10,1 te schrijven, en
  de 0,88 een aanname die er één-op-één tegenaan ruilde. Beide zijn weg.
- **Het verbruik (17,0 kWh/100 km) was een aanname** die het logboek tegensprak. Het logboek geeft
  kilometers per procentpunt: 2,0 (vier geldige paren), dus 181 km bij 90% waar het scherm 161 toonde.
  Een eerdere voorstelwaarde van 2,1 kwam uit `calibrate` en bevatte een besmet paar (27 sep → 2 okt,
  met een geschatte km-stand); het trimfilter van 1,35× de mediaan laat dat paar vallen.
- **Kosten per km** = prijs × (kW uit de muur ÷ snelheid) ÷ km per procentpunt. De mediaan van € per
  procentpunt is hier fout: één dure avondbeurt (45 ct/kWh) bepaalt het gewogen gemiddelde, kosten
  zijn additief.
- **Besluiten van de eigenaar:** (1) alles uit het logboek, niets op aannames; (2) bij te weinig eigen
  beurten (nieuwe telefoon) gelden **startwaarden uit `log.md`**, hard geschakeld, geen gewogen mix;
  (3) een lagere stand zonder eigen beurten **schaalt uit 16 A en zegt dat**; (4) ⏹/💾 zonder aflezing
  bewaart de regel, maar **telt niet mee**; (5) het bereik is de mediaan, niet het onderste kwartiel.
- **Het gat dat dit dichtte:** de app voedde haar eigen logboek. ⏹ zonder aflezing bewaarde de
  schatting als `eind%`, en een mediaan over eigen schatting bevestigt zichzelf. Daarom `estimated` op
  de regel (`geschat` in `opm`), `huidigIsSchatting` in `main.ts`, en filters in `derive.ts`
  (geen geschatte regels, geen 99–100%, 1–12 uur, minstens 10 procentpunt, uitschieters weg).
- **Het logboekveld krijgt sinds 2026-12-21 hetzelfde voorstel als Huidig** (de eigenaar: de schatting
  zit vaak goed genoeg om alleen te hoeven bevestigen): ⏹ zet de schatting ook in *Afgelezen bij
  afkoppelen*, met `pctIsSchatting` als tegenhanger van `huidigIsSchatting` — zolang jij het veld niet
  aanraakt blijft het een schatting, ook al staat het er al. ⚠️ Dat veld is ook `toPercent` van het
  klapblok "achteraf invoeren" (gedeeld, zie `CLAUDE.md`): `prefillManual()` wist het voorstel daarom
  weer (alleen als het nog een ongemoeide schatting is) zodra je dat blok opent, anders neemt een
  vergeten-beurt-invoer ongemerkt het percentage van de zojuist gestopte sessie over.
- **Wat nog steeds een aflezing is en geen meting:** het kabelvermogen van 3,5 kW (display), en de
  schaling naar lagere standen (dat is een rekenregel, daarom het label "geschat uit 16 A").
- **Risico, bewust niet opgelost:** het logboek bevat alleen septembercijfers. In de winter ligt het
  verbruik 20–30% hoger en toont de app dan te veel bereik, tot er koude beurten in het venster van 8
  zitten. Het onderste kwartiel was de voorzichtiger keuze en is afgewezen.

Wat hieronder over `USABLE_CAPACITY_KWH`, `EFFICIENCY` en `CONSUMPTION_KWH_PER_100KM` staat is
**vervangen** door dit besluit; de secties blijven staan als verslag van hoe het zo ver kwam.

## De stroomprijs komt van het net, en dat is de enige uitzondering — 2026-09-25

De vraag was: *zijn de stroomkosten van Zonneplan publiek, zodat ik de laadkosten in de app kan
zien?* Het antwoord is ja en nee. De kwartierprijzen staan open op zonneplan.nl en in hun app, maar
een API is er niet — de Home Assistant-koppeling gebruikt de privé-API van de app, met inloggen, en
Zonneplan heeft die al eens dichtgezet. Wat wél publiek en stabiel is, is waar Zonneplan zijn prijs
van maakt: de EPEX day-ahead-prijs per kwartier, plus een inkoopvergoeding, plus energiebelasting,
plus btw. Die opbouw staat in `src/core/price.ts` als drie constanten, naast de vier autoconstanten
in `charge.ts`.

De eigenaar wilde dit ondanks de regel *de app weet niets van de auto* — en dat is ook geen
tegenspraak: de app weet nog steeds niets van de auto, ze weet nu iets van de markt. De grenzen die
blijven staan:

- **Eén bestand raakt het net aan** (`src/prices.ts`), met één bron zonder sleutel: de publieke
  prijzen-API van EnergyZero. De eerste versie had er twee (het oude EnergyZero-endpoint, dan
  Energy-Charts van Fraunhofer ISE) omdat CORS vanaf een bureau niet te zien was, en de telefoon
  zei prompt "geen prijzen": het oude endpoint kent geen kwartieren en Energy-Charts laat alleen
  zijn eigen origin toe. Een tijdelijke GitHub-workflow met `curl -H "Origin: …"` bracht dat boven
  en vond het endpoint dat de client python-energyzero ook gebruikt — mét de juiste
  `access-control-allow-origin`. Een bron die je niet vanuit een browser hebt zien antwoorden, is
  geen bron.
- **Zuinig en offline-bestendig.** Prijzen gaan naar `localStorage`; ophalen gebeurt alleen als de
  laadbeurt buiten de bekende kwartieren valt, en hooguit één keer per kwartier. Zonder bereik staat
  er wat er het laatst was, of "geen prijzen" — nooit een leeg scherm.
- **Elk kwartier tegen zijn eigen prijs**, met het vermogen uit de muur (dát staat op de rekening),
  over de héle laadbeurt vanaf het insteken. De prijzen van morgen komen rond 13:00; tot die tijd
  wordt het onbekende deel geschat op het gemiddelde van wat bekend is, en zegt de regel dat erbij.
- **Het is de eerste afgeleide euro op het scherm**, naast de vier uitkomstregels. Hij staat als
  vijfde regel onder Laadvermogen, is er altijd (ook als streepje), en verandert dus nooit iets van
  hoogte boven de knoppen. De agenda-afspraak krijgt hetzelfde bedrag mee.

Bewust níét: een sleutel of token in de bundel (publieke pagina), een eigen proxy, en iets anders
ophalen dan de prijs.

**Gecontroleerd tegen de echte rekening, 2026-12-21:** `thuis\mijnstroom` heeft een eigen, ingelogde
koppeling met de Zonneplan-app (`zonneplan.mjs`, `zonneplanSamenvatting`) die de uurprijs toont zoals
die daar al tegen de app geverifieerd is. 53 uur (20–22 dec, alle drie de tariefgroepen low/normal/high)
tegen deze formule gelegd: verschil steeds +0,001 ct/kWh (afronding), nooit meer. `SUPPLIER_MARKUP_EUR_PER_KWH`
en `ENERGY_TAX_EUR_PER_KWH` kloppen dus.

## Kosten in het logboek en per kilometer — 2026-09-26

De kosten van een beurt gaan mee het logboek in, als `€`-kolom tussen `kWh` en `opm`, en alleen als
elk kwartier van de beurt een prijs had: een deels geschat bedrag in een tabel die `calibrate` als
meting leest, is dezelfde fout als het dashboardpercentage in de kWh-kolom. Het bedrag loopt tot het
moment dat de auto volgens de rekenkern op `eind%` stond, niet tot het afkoppelen — wie om 01:30 vol
is en om 07:00 de stekker eruit trekt, heeft die zes uur niet betaald — en het hoort bij zijn
`endMs`: een tussentijds bewaard bedrag blijft niet staan naast het einde van een langere beurt. Het scherm toont
daarnaast "Kosten per km", gerekend: gemiddelde prijs × verbruik ÷ rendement, met hetzelfde verbruik
als de regel "Bereik" — dus die twee kunnen elkaar niet tegenspreken. De gemeten tegenhanger staat
in `calibrate`: wat er sinds de vorige beurt uit de accu ging kwam bij díe beurt uit de muur, tegen
de gemiddelde prijs van díe beurt, over de gereden kilometers. Dat is dezelfde "twee regels na
elkaar"-som als het verbruik, en hij slaat dezelfde regels over (`elders geladen`).

## Startadvies en prijsgrafiek — 2026-10-08

De eigenaar keek nog steeds in de Zonneplan-app naar de grafiek om een starttijd te kiezen. Nu staat
er een regel **Goedkoopste start** (tijd en "−€ x" tegen nu), en een tik opent een modal met de
kwartierprijzen in dezelfde vorm. `core/advice.ts` schuift de beurt van nu (zelfde duur, zelfde
vermogen, `chargingCost`) over de kwartiergrenzen en neemt de goedkoopste.

- **Alleen vensters met elk kwartier geprijsd.** De kostenregel schat het onbekende stuk op het
  gemiddelde; voor een advies zou dat het venster naar het onbekende trekken.
- **Een grens: "Auto klaar vóór"** (een heel uur, in `localStorage`), standaard een etmaal na nu.
  Zonder grens wees het advies 's avonds naar de zonnige middag van morgen, als de auto al weg is.
  Haalt zelfs nu starten de grens niet, dan is het advies nu (`tooLate`).
- **Onder 5 cent verschil is het advies nu**, en bij gelijke prijs de vroegste: wachten voor een cent
  is geen advies. De besparing is het verschil van de twee bedragen in hele centen, zodat de zin klopt.
- **De prijzen van morgen worden na 13:00 opgehaald** als ze ontbreken (`ensureAhead`), niet alleen
  als de beurt erin valt — anders ziet het advies morgenochtend nooit. Vóór 13:00 niet: dan bestaan ze
  nog niet. Zelfde bron, één poging per kwartier **per dag**.
- ⚠️ **Eén aanroep per dag (2026-12-24):** de API gaf eerst gisteren en morgen mee en nu alleen de gevraagde
  dag, dus morgen ontbrak en het advies zei "te weinig prijzen". `missingDays` (`core/price.ts`) vraagt elke
  ontbrekende dag apart; ongepubliceerd = 404.
- **Tijdens het laden geen advies** ("laden loopt"); de grafiek toont dan de lopende beurt.
- **De grafiek is een SVG-string uit `core/chart.ts`**, geen bibliotheek: één reeks (de all-in prijs
  als trap), banden voor nu en advies, labels alleen op laagste en hoogste prijs binnen de grens, en
  een vinger op de grafiek leest één kwartier uit.

## Lineair rekenen, geen laadcurve — 2026-09-11

Een laadcurve hoort bij snelladen: daar knijpt de auto af zodra de cellen het vermogen niet meer
kwijtkunnen. Een paar kW zit daar zó ver onder dat de boordlader tot vlak onder 100% constant doorgaat.
Een curve zou hier dus doen alsof er meer bekend is dan waar is. De verliezen zitten in één
rendementsfactor (`EFFICIENCY`), en die is meetbaar met één laadsessie — een curve niet.

✅ Bevestigd op 2026-09-20: drie beurten die tot 97, 90 en 98% doorliepen gaven 9,79 / 10,29 / 10,11
procentpunt per uur. Was er een afknik, dan zou juist de beurt die tot 98% ging eruit springen.

## De constanten staan in één bestand — 2026-09-11

> ⚠️ **Vervangen 2026-10-06** door *Geen aannames: alleen het logboek*: de vier constanten zijn
> er niet meer; alleen het kabelvermogen en de laadstanden staan nog in `charge.ts`.

Alle auto- en laderkennis staat boven in `src/core/charge.ts`: bruikbare capaciteit, laadvermogen,
rendement — en sinds *Kilometers zijn een vierde constante* hieronder ook het verbruik. De UI leest
ze (ook voor de regel onderaan het scherm en de agenda-tekst) en rekent nergens zelf met een vast
getal. Daarom past een andere Leaf, een andere auto of een laadpunt in één regel, en kan het scherm
niet iets anders beweren dan de rekenkern.

## Een laadstandkeuze op het scherm — 2026-09-27

De Voldt-kabel heeft een standenknop, 8 A tot 16 A, en de vraag was of een lagere stand kwaad kan
(nee: minder stroom is voor de accu en voor een schuko-stopcontact juist rustiger) en of hij loont
met zon op het dak (bij een dynamisch contract zonder salderen wel: een stand die onder de
zonneproductie blijft, laadt uit eigen panelen in plaats van uit het net). Het antwoord op allebei
is "zet hem lager als het uitkomt", en dan moet de app weten dat de knop lager staat — anders
voorspelt hij bij 8 A een laadtijd die de helft te kort is.

Dus een keuzelijst onder Doel, en vier keuzes daaromheen:

- **Het vermogen schaalt lineair vanaf de aflezing**, niet vanaf 230 V × A: 3,5 kW op "16 A" is
  wat er werkelijk stroomt (0,22 kW per ampère), en 8 A is daar de helft van. `CHARGE_POWER_KW`
  blijft dus het ene afgelezen getal en `powerKwAt()` doet de rest; de gemeten beurten in de test
  blijven op de hoogste stand kloppen. De tussenstanden 10 en 13 A zijn de gebruikelijke van dit
  soort kabels en staan als één lijst in `charge.ts` — klopt de knop niet, dan is dat één regel.
- **Het rendement blijft één getal, op elke stand.** Bij 8 A lopen boordlader en BMS even lang door
  voor de helft van de energie, dus in werkelijkheid is het daar een paar procent slechter. Dat is
  meetbaar met één beurt op die stand, en niet te raden — dus geen tweede constante tot `log.md`
  hem geeft. Daarom schrijft de app de stand in de `opm`-kolom (`8 A`): `calibrate` houdt de beurten
  zo uit elkaar en zegt erbij dat een lagere stand die achterblijft een rendement is en geen ander
  vermogen.
- **De stand zit in de sessie.** Wisselen tijdens het laden (de stekker werd warm) is een nieuw
  vertrekpunt, precies als een aflezing: het gerekende percentage van nu wordt het anker en vanaf
  daar telt het nieuwe vermogen. `logStartMs`/`logFrom` blijven staan; de logregel en de kosten
  rekenen met de laatste stand over de hele beurt — een beurt die halverwege van stand wisselt
  krijgt dus een bedrag dat iets naast de werkelijkheid ligt, en dat is goedkoper dan een tweede
  tijdlijn in de sessie bijhouden. Na een herlaad staat de lijst op de stand van de sessie, niet op
  de voorkeur.
- **Geen eigen kolom in `log.md`.** De kolomvolgorde is een contract met `calibrate`, en `opm` was
  al vrije tekst die met een regex gelezen wordt (`elders geladen`). Het formaat `16 A` is daarmee
  zelf een contract, dus het staat als één paar in `logline.ts` (`noteForAmps`/`ampsFromNote`) met
  een round-trip-test. Een regel zonder stand is van vóór deze keuze en telt als de hoogste — dat
  staat in `RATED_CURRENT_A`, niet in de scripts; een stand die de knop niet heeft slaan de scripts
  met een waarschuwing over, waar de app zelf naar de hoogste klemt. En `calibrate` middelt het
  rendement per stand: het voorstel voor `EFFICIENCY` komt alleen uit de hoogste, een lagere stand
  krijgt zijn eigen regel.

Bewust níét: de kosten per km en het bereik aan de stand hangen (die gaan over de accu, niet over
de kabel), en `maxMeterKwh` laten zakken op een lage stand (een bovengrens hoort op de hoogste).

## Minuten naar boven — 2026-09-11

`estimate()` rondt naar boven af. Bij een schatting met een rendementsfactor erin is te vroeg komen
de duurdere fout: dan sta je bij de auto en is hij niet klaar. Het scherm zegt daarom ook `±` bij
het vermogen.

## Lokale tijd, geen UTC — 2026-09-11

De zusters rekenen in UTC omdat het dagwoord een contract tussen apparaten is. Hier is niets een
contract: het is een stekker in één huis, en de vraag is hoe laat het op de keukenklok is als de
auto klaar is. `src/core/time.ts` gebruikt daarom bewust lokale tijd, en de eindtijd krijgt
`morgen`/`overmorgen` erachter zodra hij over middernacht schuift — 02:32 zonder dat woordje is een
verkeerd antwoord.

## De UI is Nederlands — 2026-09-11

Word Guesser is met opzet Engels: dat is een spel in zestien talen, en de taal zit in de woordlijst
en niet in de UI. Deze app is één gereedschap voor één garage, en de opdracht was Nederlands. Dus
`lang="nl"`, komma's in de decimalen, en `9u 04m`.

## De agenda is een `.ics`-download, op de eindtijd — 2026-09-11

"Zet in agenda" kan zonder backend maar op één manier: een `.ics` genereren en de agenda-app van de
telefoon die zelf laten openen. Twee keuzes daarbinnen:

- De afspraak staat **op het klaar-moment** (een kwartier lang), niet over de hele laadsessie heen.
  Het is de eindtijd die je wilt weten, en een melding op het begin van een afspraak (`TRIGGER:PT0S`)
  wordt door elke agenda geïmporteerd — een melding aan het *eind* (`TRIGGER;RELATED=END`) niet.
- Tijden gaan in UTC (`...Z`) het bestand in, zodat er geen `VTIMEZONE`-blok mee hoeft. Dat is de
  enige plek in de app waar UTC voorkomt; het scherm blijft lokaal.

## Plannen en bezig zijn twee standen — 2026-09-11

De app begon als planner: "Start" is de klok van nu, en die tikt door. Dat beantwoordt *"als ik nú
insteek, hoe laat ben ik klaar?"* — en dat is precies fout zodra de stekker er al in zit, want dan
schuift "Klaar rond" mee met de tijd terwijl de auto gewoon aan het laden is. Gemeten: 43% ingevuld
om 10:35 gaf klaar om 17:32, en drie uur later zei hetzelfde scherm 20:32.

`⚡ Start laden` legt daarom het moment vast (in `localStorage`, anders overleeft een aftelling het
wegbergen van je telefoon niet). Vanaf dan staat de eindtijd stil en loopt "Nu ongeveer" op. Dat
oplopende percentage is gerékend en niet gemeten — de app weet nog steeds niets van de auto — en
daarom verankert een percentage dat je tijdens het laden intypt de sessie opnieuw: jouw aflezing
wint van onze schatting, en het verschil is meteen de fout in capaciteit × rendement.

`percentAfter()` is daarmee `estimate()` achterstevoren, en een test pint vast dat ze elkaars
omgekeerde zijn: wat `estimate()` als laadtijd geeft, moet `percentAfter()` exact op het doel
uitbrengen. Anders zegt de aftelling iets anders dan de eindtijd erboven.

## De capaciteit is gefit op drie laadbeurten — 2026-09-20

> ⚠️ **Vervangen 2026-10-06:** er is geen capaciteit meer; de snelheid (procentpunt per uur) komt
> rechtstreeks uit het logboek. De fit hieronder is de herkomst van de startwaarde 10,1.

Het scherm meldde 90% terwijl het dashboard 98% zei. Drie beurten uit het logboek (13/17/20 sep:
74→97 in 2u21, 55→90 in 3u24, 54→98 in 4u21) geven samen 102 procentpunt in 10u06 — **10,1 %/uur**,
waar de app op 7,9 rekende. Ruim 30% mis, en niet één keer maar alle drie.

Wat de laadtijd bepaalt is één breuk: `powerKw × efficiency ÷ capacityKwh`. Die is nu gemeten. De
verdeling over de drie getallen is dat niet, en die volgt uit wat er wél afgelezen is:

- **Het vermogen staat op het blok van de kabel: 3,5 kW.** Dat is de enige directe aflezing die er
  is, dus die blijft staan en de rest moet eromheen.
- **Dan is de capaciteit 30,5 kWh** in plaats van de 39 van een nieuw pakket: 3,5 × 0,88 gedeeld
  door 10,1 %/uur. Dat is SoH ≈ 78%, negen à tien van de twaalf streepjes — voor een Leaf van 2019
  met 97.000 km en geen accukoeling niet vreemd. De tegenproef staat in hetzelfde logboek: 158 km
  tussen de beurten door kostte 78 procentpunt, en dat is bij 30,5 kWh 15,1 kWh/100 km over de hele
  afstand (`calibrate` middelt per rit en komt op 15,2). Bij 39 kWh zou het 19,3 zijn, wat voor
  september veel is.
- **Het rendement blijft 0,88 en ongemeten**, en ruilt één op één tegen de capaciteit: 0,93 zou
  32,2 kWh betekenen. Alleen de `kWh`-kolom — wat de huismeter over één beurt telde — splitst ze.

Voor de vraag die de app stelt maakt die laatste onzekerheid niets uit; voor `rangeKm()` wel, en daar
is een te lage capaciteit de veilige kant (te weinig km beloven kost niets). Een test pint de drie
beurten vast op vijf minuten nauwkeurig, zodat niemand later aan één constante draait zonder naar de
metingen te kijken.

## Het doel is geen plafond voor "Nu ongeveer" — 2026-09-20

`percentAfter()` klemde op het doelpercentage, met als reden "daar stopt de auto". Dat klopt niet:
de auto kent jouw doel niet — dat staat in een browser, niet in de Leaf. Wie na de geschatte eindtijd
blijft laden, laadt gewoon door. Het scherm bleef daardoor 90% melden terwijl er 98% in zat, en dat
las als een rekenfout terwijl het een plafond was. Het maakte bovendien elke aflezing boven het doel
waardeloos als kalibratie, want het verschil zat dan in de klem en niet in de constanten — precies
wat de aflezing van 2026-09-13 onbruikbaar maakte. Nu klimt de schatting door tot 100%, en noemt de
melding bij "Nog 0m" het gerekende percentage in plaats van het doel.

De omgekeerd-test blijft staan maar vergelijkt op hele procenten: `estimate()` rondt de minuten naar
boven, dus op het klaar-moment zit er hooguit 0,17 procentpunt overheen, en het scherm toont
`Math.floor(soc)`.

## Kilometers zijn een vierde constante — 2026-09-11

> ⚠️ **Vervangen 2026-10-06:** het bereik komt uit kilometers per procentpunt in het logboek
> (startwaarde 2,0), niet uit 17,0 kWh/100 km.

Bereik in km vraagt een verbruik, en dat is uit de andere drie niet af te leiden.
`CONSUMPTION_KWH_PER_100KM = 17,0` is gemengd Nederlands rijden voor een Leaf 40 kWh; in de zomer
eerder 15, met vorst ruim 20. Het logboek meet er sinds 2026-09-20 15,1 (zie hierboven) en toch
blijft hij op 17,0. Aan de hoge kant kiezen is hier de veiligere fout, om dezelfde reden
dat de minuten naar boven gaan en `rangeKm()` naar beneden afrondt: te veel bereik beloven laat je
langs de weg staan, te weinig kost niets.

## Het logboek staat op twee plekken, met opzet — 2026-09-11

De app bewaart afgesloten laadbeurten zelf (`localStorage`), en `log.md` in de repo blijft de
duurzame kopie. Dat is geen dubbeling maar een taakverdeling: in de schuur, 's avonds, met koude
handen, moet bewaren één knop zijn — een bestand in een repo bewerken is dat niet. Omgekeerd is
`localStorage` geen archief: het overleeft een herstart en een update, maar niet het wissen van
websitegegevens of een nieuwe telefoon. Eén knop kopieert het hele logboek als tabelregels; plakken
is dan het enige handwerk dat overblijft.

Wat de app níet doet is ergens naartoe schrijven. Een commit vanuit de pagina vraagt een token in
publieke code, en dat is een gelekt token. Het klembord is tekst, geen verbinding.

Bewaren is idempotent op starttijd: dezelfde laadbeurt nog eens bewaren werkt de regel bij in plaats
van er een tweede naast te zetten. Dat is nodig omdat de knop blijft staan en de afgelopen beurt een
herstart overleeft — en het is meteen de manier om de km-stand later alsnog toe te voegen.

## Het logboek vraagt een percentage, geen meterstand — 2026-09-13

De `kWh`-kolom van het logboek is de enige invoer van deze app die niemand ooit terugleest voordat
er conclusies uit volgen: `npm run calibrate` maakt er rendement en laadvermogen van, en die
getallen zien er hetzelfde uit of ze nu van een meter komen of niet. Precies dat ging mis — het
dashboardpercentage (97) belandde in het veld, omdat het scherm nergens een kWh toont en dat het
enige andere getal is dat je op dat moment in je hand hebt.

Een zeef op het veld was het eerste antwoord, en het tweede is beter: het veld vraagt nu om de
**aflezing in procenten** en wordt de `eind%` van de regel. Dat is het getal dat je bij het
afkoppelen werkelijk in je hand hebt, en het hoeft het plan-scherm niet te verzetten om in het
logboek te komen — het veld bovenaan blijft de aflezing die de lopende sessie opnieuw verankert, dit
veld raakt de berekening niet aan.

De `kWh`-kolom blijft bestaan in `log.md`, in `logline.ts` en in `calibrate.mjs`: hij is het enige
wat rendement van capaciteit scheidt, en wie de stand van zijn meter wél opschrijft, zet hem met de
hand in de tabel. Wat de app niet meer doet is erom vragen zonder dat ze weet waar het getal
vandaan komt.

Wat er al bewaard stond, verhuist eenmalig mee: `withMeterAsPercent()` leest een kWh-waarde die de
lader er in die uren niet doorheen kán hebben geduwd (`maxMeterKwh()` in `src/core/charge.ts`, dus
de grens hangt aan de constanten en niet aan een vast getal) als aflezing, en zet hem in `eind%`.
Een echte meterstand blijft staan, en een getal dat geen van beide kan zijn ook — raden is hier
erger dan laten staan. De app zegt in een melding dát ze het gedaan heeft: cijfers in iemands
logboek verzetten mag, stilletjes doen niet. Die melding staat ónder de knoppen, om dezelfde reden
als de meldingsregel bij de rekenregels.

Bewust níét gedaan: de benodigde kWh alsnog op het scherm zetten (zie de vorige sectie — vier
uitkomstregels, en dat blijft) en de kolom uit het formaat slopen.

## Wat er niet op het scherm staat — 2026-09-11

De benodigde kWh en het verbruik uit de muur worden wel gerekend (`Estimate.energyKwh`,
`wallEnergyKwh`) maar niet getoond: het scherm heeft vier uitkomstregels en dat is het. Ze staan in
de agenda-afspraak, waar je ze later nog eens terug kunt lezen. Het huidige percentage staat ook
bewust **leeg** bij het openen — dat is elke keer anders, dus een voorgevuld getal is een gok die
op een meting lijkt. Het doelpercentage is wél een voorkeur en wordt onthouden.

## De PWA is de hele app, en Pages is het publicatiepad — 2026-09-11

De zusters hebben allemaal twee kanalen: een native Kotlin-APK en een webkopie, elk met hun eigen
distributie (een private `*-src` repo, artefacten in een publieke dist-repo). Hier niet, om twee
redenen:

- **Geen APK.** Deze app doet niets waarvoor Android zelf nodig is — geen sensoren, geen
  achtergrondwerk, geen store. Twee invoervelden en een rekensom zijn in de browser compleet, en de
  PWA staat na *Toevoegen aan startscherm* net zo op het startscherm als een APK. Een tweede
  codebase onderhouden voor hetzelfde antwoord is de prijs niet waard.
- **Geen dist-repo.** Deze repo is zelf publiek, dus de artefacten horen op zijn eigen GitHub Pages
  in plaats van in een gedeelde dist-repo. `.github/workflows/pages.yml` bouwt bij elke push naar
  `main`, met de tests ervóór, en publiceert `build/`. Daarmee is de installatielink
  <https://abons.github.io/e-charge/> ook de deploy — er is geen aparte go-live-stap meer, en dus
  ook geen onleesbare dist-diff om op provenance te vertrouwen.

De service-worker-versie wordt door `scripts/build.mjs` gestempeld en niet door een publish-script,
zodat een deploy zichzelf doorzet zonder dat iemand eraan moet denken.

## Een auto kiezen: kenteken via RDW, logboek per auto — 2026-10-06

De app was de Leaf van de eigenaar; op verzoek kan er bovenin een auto worden gekozen. Besloten (na
een review door drie agents — architectuur, UX, netwerk/privacy):

- **Kenteken via RDW open data** (`m9d7-ebf2`, CORS `*` gemeten), alleen op "Zoek", 8 s timeout.
  Het geeft merk/model/uitvoering/bouwjaar om te tonen; capaciteit en snelheid komen nog uit het
  logboek van die auto. `8ys7-d773` (brandstof, herkent een EV) is bewust niet gebruikt.
- **Per auto**: logboek, sessie, laatst afgesloten beurt. De eerste auto (`FIRST_CAR_ID`) houdt de oude `e-charge.*`-sleutels
  (geen kopie, geen dataverlies, een oude bundel in een open tab schrijft niet in het niets); andere
  auto's krijgen `.<kenteken>` erachter. Doel en laadstand zijn van de kabel en blijven globaal.
- **Startwaarden zijn van een auto, niet van "een" auto**: `Start | null` in `derive.ts`; zonder
  startwaarden en met te weinig eigen beurten is de snelheid `onbekend` en zegt het scherm dat, in
  plaats van met de Leaf te rekenen. De eigenaar kan ze bij een nieuwe auto zelf invullen.
- **Startschatting voor een auto zonder logboek** (2026-10-06): uit bruikbare accu en praktijkverbruik
  (open-ev-data, MIT, 118 uitvoeringen, meegebundeld in `evtable.ts`, geen netwerk): snelheid =
  3,5 kW × 85% ÷ accu × 100, bereik = accu ÷ verbruik. Gemeten tegen de Leaf van de eigenaar: 7,8
  tegen 10,2 procentpunt per uur (−23%, veilige kant), 2,3 tegen 2,0 km per procentpunt (+16%). RDW zelf
  (WLTP-actieradius en -verbruik, dataset `8ys7-d773`) zat er verder naast (6,3 en 2,7) en is daarom
  alleen gebruikt om de uitvoering voor te stellen (`matchEv`). De 85% is een aanname en staat als
  zodanig op het scherm; kiezen kan ook zonder kenteken via merk, model en uitvoering.
- **De aanname verdwijnt in de eerste beurt** (2026-10-06): een auto met alleen een schatting (of
  niets) leert zijn snelheid van de eerste tussentijdse aflezing, mits >= 30 min en >= 2 procentpunt
  uit elkaar (`measureRate`, omgerekend naar 16 A) — `learnRate` in `main.ts`. Nooit over een
  waarde die de eigenaar invulde of eerder mat. Het bereik blijft een schatting, of onbekend (`kmPerPp`
  0). Staat een auto niet in de tabel: de dialoog neemt ook alleen een accu in kWh (verbruik 17 kWh/100 km
  is dan de aanname), en een bestaande auto is aan te passen ("huidige auto aanpassen") zonder zijn logboek kwijt te raken.
- **Het kenteken blijft op de telefoon** en gaat alleen bij "Zoek" in de URL naar RDW. Het staat niet
  in de agenda-afspraak en niet in een export: `log.md` staat in een publieke repo.
- **UI**: een vaste regel van 44 px vervangt de titel; de keuze staat in een `<dialog>` (bovenlaag),
  omdat een blok in de flow de knoppen zou verschuiven (zie `CLAUDE.md`, lay-out).

## Delen met een partner: Firestore, het kenteken als sleutel — 2026-10-10

De eigenaar wilde met zijn partner sessie en logboek delen, zodat ze allebei kunnen starten en loggen.
Gekozen (uit: eigen Worker, Firebase, handmatig delen via link, WebRTC): **Firebase/Firestore, zonder
inlog, met alleen het kenteken als sleutel.** Dat is de derde uitzondering op "geen backend" (naast de
prijzen en RDW), en de eerste die *schrijft*.

- **Eén document per auto**: `echarge/<sha256("e-charge:" + kenteken)>`. Een auto zonder kenteken wordt
  niet gedeeld; een bestaande auto krijgt er via "Huidige auto aanpassen" één. De partner voegt dezelfde
  auto toe met hetzelfde kenteken (de lokale `car.id` mag verschillen, de sleutel komt van `car.plate`).
- ⚠️ **Het kenteken is geen geheim.** Wie het kent (of raadt) kan het logboek van die auto lezen en
  schrijven. Dat is de keuze van de eigenaar; de hash houdt het kenteken alleen uit leesbare URL's. Er
  staat dus niets in dat niet ook op `log.md` zou mogen. De Firestore-regels staan **alleen `get`,
  `create` en `update`** toe (geen `list`, geen `delete`: de documenten zijn niet te doorzoeken), zie README.
- **Gedeeld**: logboek, lopende sessie en laatst afgesloten beurt. Niet: doel, laadstand, prijzen, auto-lijst.
- **Samenvoegen** (`core/sync.ts`, puur en getest): per `startMs` wint de regel met de hoogste
  `savedAt` (nieuw veld op `Entry`, gezet in `writeLogbook`), lege velden worden aangevuld (de een
  voegt km toe, de ander het bedrag); wissen is een wisbewijs `gone[startMs]` dat een oudere regel
  verbergt maar een daarna opnieuw bewaarde laat staan; sessie + afgesloten zijn **één** momentopname
  met `at`, nieuwste wint (niet per veld: ⏹ zet beide). Beide kanten rekenen hetzelfde uit, anders
  zouden ze elkaar blijven bijwerken.
- **Netwerk** (`src/sync.ts`): REST met `fetch`, geen SDK. Ronde = GET, samenvoegen, lokaal toepassen,
  PATCH met voorwaarde op `updateTime` (bij weigering opnieuw lezen, 4 pogingen). Triggers: laden, terug in
  beeld, `online`, elke minuut zolang de app open is, en 0,8 s na elke lokale wijziging. Zonder
  `src/sync-config.ts` (project-id en webkey leeg) of zonder kenteken doet de app niets extra.
- **Vangnet** (2026-10-10, nadat het eerste delen een logboek wiste: regels zonder `savedAt` werden
  weggefilterd, nergens een tweede kopie): (1) in Firestore, `echarge/<id>/history/<ms>`, een regel met de
  *oude* stand van het document vlak voordat een samenvoeging een regel eruit haalt, en verder hooguit
  één per etmaal per telefoon; de regels staan alleen aanmaken en lezen toe, dus een fout in de app kan
  geschiedenis niet overschrijven; (2) op de telefoon `core/backup.ts`: acht opnamen (voor elke × of
  samenvoeging die een regel laat verdwijnen, en één per etmaal), aangevuld met de geschiedenis uit
  Firestore; onder het logboek staat "Back-up van … heeft N beurten die hier ontbreken — Zet terug"
  (voegt toe wat ontbreekt, laat de rest staan). Een mislukte geschiedenisregel blokkeert het delen niet.
- **Wat het niet doet**: geen live meekijken (poll van een minuut), en het scherm van de partner
  volgt een gestarte sessie pas bij de volgende ronde. Een sessie die twee mensen tegelijk starten:
  de laatste wint.

## Loggen-tab: indeling en bijwerken (2026-10-10)

- **Indeling**: formulier (`.logform`, `margin-top:auto`) onderaan in de duimzone, daaronder de laatste 3
  beurten (`LOG_LATEST`, `#loglist`), de rest plus "Kopieer hele logboek" in het ingeklapte blok
  "Eerdere beurten en kopiëren (n)" (`#logrest`). De back-upregel staat buiten dat blok: hij verschijnt
  precies als er beurten ontbreken en mag niet dichtzitten. Lijst boven het formulier is geprobeerd en
  afgewezen: het formulier viel onder de vouw.
- **💾 vult alleen aan wat nog een schatting is** (`updatableFinished` in `core/logbook.ts`, getest): een
  echte aflezing wordt nooit overschreven. Gevolg: km of een correctie achteraf op een afgelezen beurt
  kan niet via 💾; wis de regel (×) en voer hem achteraf in.

## Verbruiksgrafiek op Loggen (2026-10-10)

- **Wat**: 📈 Verbruik per rit (alleen bij ≥2 beurten) opent `#usagedlg`: een staaf per rit tussen twee
  beurten, hoogte = km per procentpunt, gestippeld het gepoolde gemiddelde (= `kmPerPp`, dezelfde ritten
  via `kmPerPpIntervals` in `derive.ts`). Puur in `core/usagechart.ts`, hooguit 12 staven.
- **Grijs, niet weg**: een rit met een geschat eind% of geschatte km-stand, en een rit buiten 1,35× de
  mediaan, staat er gedempt in en telt niet mee. Geschatte getallen bijvullen "met een logische schatting"
  is afgewezen: het zet een schatting als meting in het logboek en het gemiddelde bevestigt zichzelf.
- **Overbrugging**: een beurt zonder km-stand verbindt zijn buren tot één rit; km = verschil van de twee
  ankers, pp = som van wat er tussen elke twee opeenvolgende beurten is verbruikt, weekgrens per stuk
  (`intervalOf`). Zo staat 2→10 okt (via 8 okt zonder km) er als één grijze staaf in. Zodra de km-stand
  van de tussenbeurt er is, splitst het vanzelf.
- **Uitleg in de modal**: `usageSkipNote` zegt hoeveel ritten er zijn en waarom sommige ontbreken
  (geen km, te kort, te lang, grijs). Zonder die regel is "4 van 9" niet te duiden.

## Een bewaarde beurt bewerken: tik op de regel (2026-10-22)

- **Wat**: een tik op een regel in het logboek opent `#entrydlg` met alle velden (start, eind, start%, eind%,
  km, kWh, €, stand, geschat-vinkje). `withEdit` in `core/logbook.ts` vervangt de regel en geeft een tekst
  terug bij onzin (eind vóór start, % buiten 0–100, negatief getal, start van een andere beurt).
- **Waarom niet ×-en-opnieuw**: dat was de enige route om een fout te herstellen en wist de `savedAt`/km van
  de rest van de regel; een km-stand achteraf (de beurt van 8 okt had er geen) is nu één tik.
- **De start is de sleutel** (`withEntry`, `stampChanges`): een andere start = oude regel weg (wisbewijs voor
  het delen) en een nieuwe erbij. Een niet aangeraakt datum/tijd-veld houdt de exacte milliseconde.
- **Geen schatting invullen**: een km-stand van 8 okt uit de percentages (~97.420 km ± 35) is berekend, niet
  gemeten; het paar 2→10 okt komt op 3,06 km/pp tegen ~2,0 in september en is dus verdacht. Alleen een echte
  aflezing hoort erin; zo niet, leeg laten of met het geschat-vinkje.

## Een brandstofauto: tanklog in plaats van laden (2026-12-11)

De eigenaar heeft naast de Leaf een Toyota Auris en wil daarvan de tankbeurten en het verbruik bijhouden.

- **Eén vinkje op de auto** (`Car.fuel`, "Brandstofauto" in de autodialoog). Met het vinkje staat er alleen
  de tanklog: geen Laden, geen Loggen, geen tabbalk (`data-fuel` op `<body>`, gezet in `renderFuelMode`
  via `renderCarButton`, waar elke autowissel langskomt). Niet uit RDW afgeleid: brandstof staat in een
  andere dataset, en een tweede opzoeking voor iets wat één tik is hoort niet bij "alleen de prijs en het
  kenteken".
- **Verbruik is vol-tot-vol** (`stretches`/`usage` in `core/fuel.ts`): de liters van een volle beurt zijn wat
  er sinds de vorige volle beurt verreden is. Een beurt die niet vol was telt mee in het eerstvolgende volle
  stuk; wat vóór de eerste volle beurt ligt telt niet. Het totaal is liters ÷ kilometers opgeteld, geen
  gemiddelde van gemiddelden. Kosten per km alleen over stukken waarvan elk bedrag is ingevuld.
- **De km-stand is de volgorde**, niet de datum: de teller loopt nooit terug, een datum kan dubbel zijn en
  achteraf ingevoerd worden.
- **Niet gedeeld** (`startSync` krijgt voor een brandstofauto geen kenteken): de Firestore-regels staan alleen
  de velden van een laadlogboek toe, en tankbeurten in het `logbook`-veld zetten zou een telefoon met een
  oudere bundel ze laten wegfilteren en terugschrijven. Eigen sleutel `carKey("tanklog", id)`, geen
  back-upopnamen; daarom wissen in twee tikken en een kopieerknop (markdown-tabel, zonder kenteken).
- **Plakken** (`parseTankTable`/`withImported`): de oude tanklog van de eigenaar stond in een eigen
  spreadsheet (2017–2022, 67 beurten). Het klapblok neemt de tabel van *Kopieer tanklog* terug, of cellen
  uit een spreadsheet; een kopregel die met `Datum` begint wijst de kolommen aan (`kmstand`, `liter`,
  `bedrag`, `vol`), zodat zijn eigen kolommen `gereden` en `km per liter` niets verstoren. Zonder vol-kolom
  telt een beurt als vol. Dezelfde km-stand met dezelfde liters is dezelfde beurt: twee keer plakken mag.
  Liever plakken dan een bestand kiezen: een spreadsheet-app op de telefoon kopieert cellen als tabs.
- **Ook de Leaf zegt wat een km kostte** (`paidEurPerKm`, `#logkosten` in Loggen, 2026-12-11): de eigenaar
  miste naast de ct/km van de tanklog die van de Leaf. € per geladen procentpunt (beurten met bedrag en
  afgelezen eind%) ÷ `kmPerPp`; niet per km tussen km-standen, want een beurt elders heeft km zonder
  bedrag. ⚠️ Geen meterbedrag: `Entry.eur` is kwartierprijs × kabelvermogen × geschatte duur. Gemeten 2026-12-11: 5,4 ct/km (€ 66,05 over 19 beurten, 1,93 km/pp), Auris 8,9.
- **Tanklog-link** (`parseTankLink`, `applyTankLink` in `main.ts`, 2026-12-11): de eigenaar vroeg de
  tanklog op de Auris te zetten, en de opslag zit op de telefoon. Dus een link
  `#tanklog=…&auto=…&naam=…`: bij openen wordt die auto brandstofauto (of komt erbij), gaan de beurten erin
  zoals bij plakken, en verdwijnt de `#`. Alles na de `#` blijft in de browser; de link met kenteken staat
  nooit in de repo. Nooit bij een elektrische auto met laadlogboek (en dus nooit de eerste), geen wissel
  tijdens een laadbeurt, en wat er ook gebeurt staat er een melding (tanklog of Loggen);
  `hashchange` herlaadt, want een link naar de open pagina laadt hem anders niet opnieuw.
- **Afgewezen: een schatting van het bereik of de tankinhoud.** De app weet niet hoe vol de tank is.

## De laadtimer van de auto (2026-12-13)

De eigenaar laadde twee keer met de laadtimer van de Leaf: ⚡ Start laden zette de start op het insteken,
hij verzette de tijd achteraf in de bewerk-dialoog, en het bedrag bleef dat van de oude kwartieren.

- **Een tik op de Start-regel** (`#startline` → `#timerdlg`), geen veld op het scherm: boven de knoppen mag
  niets van hoogte veranderen. De timer is een `uu:mm` in `e-charge.timer` en blijft staan tot "Geen timer",
  net als in de auto; de regel zegt `morgen · timer`. Globaal, zoals de laadstand.
- **De beurt begint op het eerstvolgende timermoment na de druk op ⚡** (`nextClock` in `core/time.ts`):
  `startMs` en `logStartMs` liggen dan in de toekomst, `plugMs` onthoudt de druk. Eindtijd, kosten, agenda en
  logregel volgen vanzelf, want die rekenden al vanaf `logStartMs`. Tot dat moment "wacht" de sessie: geen
  logregel, een aflezing is het startpercentage en geen nieuw anker (`withReading` in `core/timer.ts`), en
  ⏹ gooit haar weg **met een melding in Loggen**: wie toch al laadde, voert de beurt achteraf in.
- **Timer wijzigen tijdens een beurt verschuift haar begin** (`withTimer`, vanaf `plugMs`): zo herstel je
  een beurt die zonder timer gestart is. Een anker van een tussentijdse aflezing blijft staan; ligt de
  timer erna, dan is die aflezing het startpercentage.
- **"Zet laadtimer op 00:00" in de prijsgrafiek** neemt de goedkoopste start over. Met een timer zegt
  "Goedkoopste start" wat het scheelt **met de timer** (`timerBasis`), niet met nu starten.
- **Een start in de toekomst haalt prijzen alleen via `ensureAhead`**: `ensure` zou vóór 13:00 elk kwartier
  vergeefs om morgen vragen en daarmee elke andere ophaalvraag een kwartier blokkeren.
- **Bewerken rekent het bedrag opnieuw** bij een andere tijd, percentage of stand, zolang het €-veld
  onaangeraakt is en er prijzen zijn (anders: ophalen en dan vervangen). Een bedrag verdwijnt nooit, het
  wordt vervangen, **en nooit stil**: Loggen meldt "herrekend: € x (was € y)" of "niet herrekend", want een
  eerder met de hand ingevuld bedrag is niet te herkennen. "↻ Reken € opnieuw" doet het voor een regel
  die al eerder verzet is.
- **Eindtijd van de timer (2026-12-20, de eigenaar: "een log vooraf klaarzetten, ik bevestig alleen het
  eindpercentage").** `e-charge.timerEnd` (`uu:mm`, hoort bij de timer, weg met "Geen timer"). De beurt eindigt
  op `timerStopMs` als dat vóór het doel ligt: klaar-tijd, kosten, logregel (`endMs`) en het geschatte
  eindpercentage (⏹, Huidig) tellen tot dan, niet tot het afkoppelen. Het scherm zegt "De timer stopt om …,
  dan ± NN%", en `#logpct` toont dat NN als placeholder: tik 💾 met het echte dashboardpercentage. Zonder
  aflezing blijft de regel `geschat`. De eindtijd wordt bij ⚡ in de sessie bevroren (`Session.stopClock`):
  de timer is globaal, en wie 's ochtends de timer wist vóór ⏹ mag de afgelopen beurt niet laten doorlopen.
  Een aflezing ná de stop geeft geen eind in het verleden (`cutoff` in `core/timer.ts`); eindtijd = starttijd
  wordt geweigerd. Met een afgekapte beurt geen "goedkoopste start" en geen vergelijking met de timer: die
  rekenen de volle laadtijd. Zie de ✓ van de eigenaar op de telefoon: de timerdialoog is gezien.
- ⚠️ Een timer die bij het insteken net voorbij is, telt als morgen. Wat de auto dan doet is niet gezien.

## De prijsgrafiek vergelijkt met de timer, niet met nu — 2026-12-20

Met een laadtimer (en zonder sessie) zet `renderPriceDialog` de grijze band op het timermoment, noemt
hem "je timer" en rekent het verschil met `timerBasis.eur` — dezelfde basis als de regel Goedkoopste
start op het hoofdscherm. Zonder volledige prijzen voor de timerbeurt staat er alleen de timerklok.
Gezien op de testmobiel (Firefox, 720×1600): timer 23:30 → "Je timer (23:30) kost € 5,65, dus je bespaart € 0,05."

## De kostenregel weet niet dat de stroom van het dak komt — 2026-12-20

Ze rekent elk kwartier tegen de afnameprijs; wie overdag op eigen zon laadt, betaalt in werkelijkheid
de gemiste terugleverprijs van dat kwartier (bij Zonneplan de kale EPEX, midden op een zonnige dag
vaak bijna nul), dus de regel overschat zo'n beurt. Het aandeel eigen opwek is zonder
omvormerkoppeling niet te weten, en die past niet bij *de app weet niets van buiten*: dit blijft zo,
tenzij een lagere stand op zonnige dagen (zie de laadstandkeuze hierboven) vaak genoeg voorkomt om er
een "op eigen zon"-vinkje voor te willen. Dan is de som: dezelfde kwartieren tegen `allInEurPerKwh`
zónder opslag en belasting.

## 15 A door een gewoon stopcontact is over de grens — 2026-12-20

⚠️ De contactdoos achter de schuur is door de vorige bewoner geplaatst en niet nagekeken; schuko is
voor korte pieken gemaakt, niet voor zes uur aan één stuk op 15 A. Met de aflezing van 3,5 kW is dit
geen theoretisch punt: voel na een uur laden aan de stekker. Handwarm is normaal, te heet om vast te
houden niet — dan hoort de kabel een stand lager (op het scherm te kiezen sinds 2026-09-27, de
laadtijd gaat mee: 10 A → 2,2 kW, 13 A → 2,8 kW naar rato van de aflezing) — of er hoort een echt
laadpunt te komen.
