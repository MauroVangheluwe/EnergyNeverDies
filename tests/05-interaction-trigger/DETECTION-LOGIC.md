# Test 05 — huidige detectielogica

Dit document beschrijft de bestaande implementatie, niet de fysieke betrouwbaarheid. De meetmodus observeert deze berekeningen en verandert geen instellingen, kalibratie, beslissingen of teller.

## Beeldanalyse

- Maximaal 640 pixels breed, met behoud van beeldverhouding. Een nieuwe analyse gebeurt bij een nieuw videoframe en minimaal 100 ms sinds de vorige analyse. Starten, stoppen en handmatig markeren van een meting voeren geen extra analyses uit.
- Alle posities en stralen in CSV/JSON zijn in pixels van dit analysebeeld. Een pixel telt op zijn centrum: `(x + 0,5, y + 0,5)`.
- Luminantie: `Y = 0,2126 R + 0,7152 G + 0,0722 B`, op camerawaarden van 0–255. Een pixel is helder als `Y > helderheidsdrempel` (standaard 220, strikt groter).
- Gemiddelde helderheid is het gemiddelde Y binnen de buitenste cirkel. Het percentage heldere pixels is `100 × heldere pixels / alle pixels` binnen diezelfde cirkel. Deze helderheidsanalyse sluit de binnenste cirkel **niet** uit; dit is de bestaande berekening. Het gemiddelde wordt alleen geregistreerd; de detector gebruikt het percentage.
- Voor concentratie worden pixels buiten de buitenste cirkel en strikt binnen de onafhankelijk verstelbare uitsluitcirkel weggelaten. Pixels precies op de cirkelgrenzen blijven meetellen.

## Twee sectorverdelingen

Er zijn twee verdelingen met acht gelijke sectoren van 45°. De eerste begint bovenaan; de tweede is 22,5° met de klok mee gedraaid. De hoek wordt bepaald rond het middelpunt van de buitenste cirkel. Sectornummering loopt met de klok mee.

Per verdeling en sector i:

1. `aantal_i`: aantal analysepixels in de sector na maskering.
2. `helder_i`: aantal daarvan boven de helderheidsdrempel.
3. `percentage_i = 100 × helder_i / aantal_i`; bij een lege sector is dit 0.
4. `p_i = percentage_i / som(percentage_i)`.
5. `C = clamp(100 × (8 × som(p_i²) − 1) / 7, 0, 100)`.

Zonder heldere pixels is C ongeldig (`null`), niet 0%. De detector gebruikt `max(C_0°, C_22,5°)` bij zowel kalibratie als live detectie. Bij een gelijke score wordt de oorspronkelijke verdeling gekozen. De dominante sector is de unieke grootste p in de gekozen verdeling; bij een gelijkstand (tolerantie `1e-10`) is er geen unieke dominante sector.

CSV bevat beide C-scores, de gekozen score/rotatie en alle pixel-aantallen, heldere aantallen, percentages en genormaliseerde aandelen van beide verdelingen. `grid_0` is 0°, `grid_1` is 22,5°. Aandelen worden als procenten geëxporteerd. Ongeldige aandelen/scores blijven leeg; werkelijk getelde nullen blijven 0.

## Kalibratie

De knop Kalibreren wist de vorige baseline, smoothing, aanraakstatus en wachttimers. De aanrakingsteller blijft behouden. Gedurende de ingestelde kalibratieduur (standaard 5000 ms; preset Stabiel 15000 ms) wordt per analyse het paar `(hoogste concentratiescore, percentage heldere pixels)` verzameld. Beide invoerwaarden moeten eindig zijn.

Een gat van meer dan 500 ms tussen kalibratie-analyses onderbreekt de kalibratie. Na deze kalibratieduur zijn minstens 20 geldige waarden vereist en minstens 80% van alle aangeboden kalibratie-analyses moet geldig zijn.

Voor beide signalen worden het rekenkundig gemiddelde en de populatiestandaardafwijking berekend:

`μ = som(x) / n`

`σ = sqrt(som((x − μ)²) / n)`

Tijdens kalibratie vindt geen triggerbeslissing plaats. De analyse die de kalibratie voltooit levert de baseline op, maar wordt nog niet als live trigger verwerkt. Daarna wordt de kalibratiebuffer geleegd. Daarom kan CSV op die regel een nieuwe baseline en een bufferlengte van 0 tonen. De bufferlengte vóór verwerking en het aantal pogingen staan ook in CSV.

Een wijziging van camera, cirkel of beeldanalyse-instellingen (helderheidsdrempel of centrumgrootte) maakt kalibratie ongeldig. Camerabeeldonderbreking van meer dan 500 ms of een verborgen pagina maakt eveneens opnieuw kalibreren noodzakelijk. Een wijziging van gevoeligheid in slidermodus of van een van de vijf detectieparameters wist alleen de lopende aan/uit-wachttimers. Baseline, bestaande smoothing, aanraakstatus en teller blijven behouden. De nieuwe parameters gelden vanaf de volgende analyse.

## Smoothing en detectiescore

Alleen in fase `ready` met geldige invoer wordt gedetecteerd. Ongeldige invoer wist smoothing, aanraakstatus en wachttimers; de baseline en teller blijven behouden. Een tijdgat van meer dan 500 ms bij verwerking wist eveneens eerst de signaalstatus.

De twee invoersignalen worden afzonderlijk gesmoothd met een instelbare tijdconstante τ (standaard 180 ms):

`dt = max(0, nu − vorige analysetijd)`

`α = 1 − exp(−dt / τ)`

`gesmoothd = vorig + α × (invoer − vorig)`

Zonder vorige smoothing wordt de invoer rechtstreeks overgenomen (`α = 1`, `dt = 0`). Bij een expliciete instelling τ = 0 wordt smoothing uitgeschakeld (`α = 1`); de overige berekeningen blijven gelijk.

Met de gesmoothde concentratie Cs en het gesmoothde percentage heldere pixels Bs:

`c = max(0, (Cs − μC) / max(2, σC))`

`b = max(0, (Bs − μB) / max(0,25, σB))`

`detectiescore = 0,8 × c + 0,2 × min(3, b)`

De standaardafwijkingsvloeren zijn procentpunten. Helderheid is ondersteunend; de aparte concentratiepoort blijft vereist. De gecombineerde detectiescore is geen percentage en wordt niet op 100 begrensd. Er wordt geen aparte EMA op deze gecombineerde score toegepast: de CSV-kolom `smoothed_detection_score` is de werkelijke score berekend uit de twee gesmoothde signalen.

`raw_detection_score` is uitsluitend voor de registratie toegevoegd: dezelfde normalisatie en combinatie op de werkelijke **ongesmoothde** invoer en de gebruikte baseline. Deze ruwe projectie wordt niet gebruikt om te beslissen. Vóór kalibratie of bij ongeldige invoer bestaat geen werkelijke detectieberekening; de bijbehorende score-, α-, dt- en drempelkolommen blijven leeg.

## Hysterese, timers en teller

Er zijn vijf expliciete parametermodi. De preset **Stabiel** is standaard actief na afronding van deze test. De oorspronkelijke Gevoeligheidsslider en alle andere presets blijven afzonderlijk beschikbaar. De drie presets en de handmatige modus gebruiken onafhankelijke drempels.

| Modus/preset | Activatiedrempel | Loslaatdrempel | Smoothing | Activatieduur | Loslaatduur | Kalibratie |
| --- | --- | --- | --- | --- | --- | --- |
| Origineel | 1.853535 | 1.019444 | 180 ms | 200 ms | 250 ms | 5 s |
| Experimenteel | 1.95 | 1.65 | 180 ms | 300 ms | 200 ms | 5 s |
| Stabiel | 1.95 | 1.65 | 180 ms | 300 ms | 200 ms | 15 s |

Stabiel verschilt uitsluitend in kalibratieduur van Experimenteel; de loslaatduur blijft 200 ms. Wisselen naar een andere kalibratieduur maakt de bestaande baseline ongeldig en vereist opnieuw kalibreren, ook tijdens een lopende kalibratie. Wisselen tussen modi met dezelfde kalibratieduur behoudt het bestaande gedrag. Handmatige wijzigingen van de vijf detectieparameters behouden de laatst geselecteerde kalibratieduur. Het minimum van 20 geldige analyses, de geldige fractie van 80% en de onderbrekingsgrens van 500 ms blijven ongewijzigd.

De preset Origineel gebruikt exact de aangeleverde afgeronde drempels. De slidermodus behoudt de oorspronkelijke volledige floating-pointberekening. Selecteren van Gevoeligheidsslider herstelt smoothing 180 ms, activatieduur 200 ms en loslaatduur 250 ms, met kalibratieduur 5 seconden; de drempels volgen dan de laatst gekozen gevoeligheid s (standaard 90, bereik 1–100):

`T_aan = 5 − (s − 1) / 99 × 3,5`

`T_uit = 0,55 × T_aan`

Bij een preset of handmatige modus is de gevoeligheidsslider uitgeschakeld. Ook een aanroep van `setSensitivity` wordt dan geweigerd. Elke wijziging van een afzonderlijk parameterveld zet de modus op Handmatig en behoudt de andere waarden. De status naast de slider en de selectie onder Instellingen maken de actieve modus zichtbaar. Lege, negatieve of niet-eindige parameterwaarden worden geweigerd; de vorige geldige instellingen blijven actief. Nul is toegestaan voor drempels en wachttijden, en schakelt bij smoothing de smoothing uit.

Bij s = 90 is `T_aan ≈ 1,853535353535354` en `T_uit ≈ 1,019444444444445`. De CSV bewaart de werkelijke JavaScript-getallen zonder afronding.

Wanneer de detector niet aangeraakt is, moet continu gelden:

`c >= 0,6 × T_aan EN detectiescore >= T_aan`.

De activatietimer start op de eerste geldige kandidaat. Valt de voorwaarde weg, dan vervalt de timer. Bij `nu − pendingOn >= activationMs` wordt aangeraakt actief, stijgt de teller met één en worden beide wachttimers gewist. Standaard is `activationMs = 200`; de preset Experimenteel gebruikt 300 ms. Beide wachttijden zijn onafhankelijk instelbaar.

Wanneer aangeraakt actief is, begint loslaten als:

`c < 0,6 × T_uit OF detectiescore < T_uit`.

De loslaatpoort wordt bij presets en handmatige instellingen daadwerkelijk afgeleid van de onafhankelijke loslaatdrempel, niet van de activatiedrempel. Alleen de slidermodus behoudt exact de oorspronkelijke vermenigvuldigingsvolgorde `T_aan × 0,6 × 0,55` voor de concentratiepoort. De activatiepoort is in alle modi `0,6 × T_aan`.

Deze voorwaarde moet de ingestelde minimale loslaatduur blijven gelden (standaard 250 ms; Experimenteel 200 ms). Anders vervalt de loslaattimer. Na de wachttijd wordt aangeraakt inactief. Een voortdurende aanraking telt daardoor één keer. Reset wist alleen de teller; een reeds actieve aanraking wordt niet opnieuw geteld.

CSV registreert timers vóór controle, de tijdstippen en verstreken tijd die daadwerkelijk gecontroleerd werden, en de resterende timerstaat na de beslissing. Daardoor blijft de timer zichtbaar op de regel waarop hij de trigger veroorzaakt, ook al is de timer nadien gewist. Een niet-uitgevoerde tak heeft lege kandidaat- en controlekolommen, geen verzonnen waarde.

## Meetmodus en bestanden

- Iedere analyse tijdens een lopende meting levert een `sample`-regel op. Meting starten/stoppen en handmatige aanraking/loslaten leveren aparte gebeurtenisregels op, zonder een extra analyse of detectorwijziging.
- Gebeurtenisregels bevatten huidige status/instellingen, maar geen verzonnen of verouderde pixelmetingen. Markeringen gelden vanaf hun eigen timestamp voor volgende analyses. Handmatig gemarkeerde waarheid en automatische status zijn onafhankelijk.
- Een meetsessie start met handmatig 'Niet aangeraakt'. Stoppen van de camera beëindigt de lopende meetsessie. Meerdere meetsessies blijven in dezelfde CSV beschikbaar tot de pagina wordt gesloten/herladen.
- `timestamp_ms` is `performance.timeOrigin + analysetijd`: epochmilliseconden, met eventuele fractie. `analysis_time_ms` en alle absolute kalibratie-/wachttimers gebruiken de monotone paginaklok (`performance.now()`/RAF). `elapsed_ms` begint per meetsessie op 0. De geregistreerde analysetijd is exact de tijd die de detector ontvangt, niet het latere moment waarop een CSV wordt gedownload.
- Baselinekolommen zonder `used` tonen de toestand na verwerking. `calibration_used_*` toont de baseline vóór verwerking; op de voltooiingsregel van kalibratie is die nog leeg. `input_valid` beschrijft de invoer; `signal_valid` beschrijft de bestaande detectorstatus en is tijdens kalibratie dus 0.
- `pending_on/off_after_ms` op een gebeurtenisregel is de actuele timerstaat; analyse-afhankelijke kandidaat- en controlewaarden blijven daar leeg.
- CSV registreert `calibration_duration_ms` (5000 of 15000), `parameter_mode`, `sensitivity_active` en alle vijf gebruikte parameters. De `configured_*`-kolommen bevatten de actuele drempels en concentratiepoorten, ook op gebeurtenisregels of tijdens kalibratie. De bestaande score-/drempelkolommen op analyseregels blijven de daadwerkelijk uitgevoerde detectieberekening tonen; waar geen berekening plaatsvond blijven die leeg. Een geregistreerde gevoeligheidswaarde beïnvloedt de drempels alleen als `sensitivity_active` 1 is.
- JSON bevat de huidige instellingen, beide absolute cirkels, analyseafmetingen, camera-instellingen waar beschikbaar, kalibratie en vaste detectieparameters. Een berekende JSON-drempel is een huidige configuratiewaarde, geen meetresultaat. Een ontbrekende baseline/camera blijft `null`. JSON exporteert de effectieve drempels en poorten rechtstreeks uit dezelfde instellingen als de detector. `hysteresisFactor` is alleen 0,55 in slidermodus; bij onafhankelijke drempels is dit `null`, omdat er geen vaste verhouding wordt opgelegd.
- CSV/JSON worden lokaal gedownload. Dit document, de meetmodus en eventuele synthetische softwarecontroles vullen geen fysieke resultaten, observaties of conclusies in.
