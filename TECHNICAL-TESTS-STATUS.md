# Energy Never Dies — technische testfase

## Klaar om te gebruiken

Het dashboard bevat drie groepen: afgeronde experimenten 01–11, digitale tests 12–17 en ingeklapte locatievoorbereiding 2.1–2.6. Test 11 staat Getest en is als verkennend onderzoek beschreven. De eerder aangeleverde resultaten blijven behouden.

Test 12–16 hebben startklare scenario’s, een automatische korte reeks, technische registratie, beoordelingen (Goed / Redelijk / Onvoldoende / Niet getest), opmerkingen, screenshots, lokale opslag en algemene JSON-/Markdown-export. Een afgelopen scenario is geen goedgekeurd onderzoeksresultaat. Test 12 t.e.m. 16 zijn inmiddels op basis van aangeleverde bevindingen als Getest afgerond. Test 17 staat Nog te testen. Voor overige nieuwe tests blijven status, beoordelingen en resultaatvelden oningevuld totdat de gebruiker bevindingen aanlevert.

De nieuwe WebGL-module bevat Plasma filaments, Fluid energy, Energy trails, Living structures, Energy waves en Energy transformation. Calm, Building, Intense en Release zijn experimentele toestanden. Ze veranderen ook snelheid, vorm, dichtheid, groei en vertakkingen. Er zijn geen radarcirkels als hoofdreactie. Trails gebruiken doorlopende, opnieuw verschijnende lichtdeeltjes.

Breath is lokaal beschikbaar in `assets/audio/breath.mp3`. De oorspronkelijke analyse uit Test 08 wordt automatisch geladen. Er zijn geen nieuwe externe dependencies of CDN’s. Gebruik de bestaande lokale server, bij voorkeur steeds `http://127.0.0.1:5500/`, zodat dezelfde browseropslag beschikbaar blijft.

## Praktisch per digitale test

| Test | Snel beginnen | Wat je beoordeelt |
| --- | --- | --- |
| 12 — Timeline | Start **Scènes en crossfades** (48 s). Daarna de versie met audioanalyse en de korte loop. | Wissels, geleidelijke parameters, overlap en loopovergang. |
| 13 — Interactive Visuals | Start **Automatische korte reeks** (ongeveer 80 s), of eerst Korte aanraking (12 s). | Verzamelen, afbuigen, verspreiden, structuur en terugkeer na loslaten. |
| 14 — Generative Visual Experience | Start één effect (20 s) of de reeks van zes effecten (2 min). | Per effect Calm → Building → Intense → Release vergelijken. |
| 15 — Integrated Digital Experience | Start **Korte geïntegreerde demo** (48 s). | Breath, scènes, crossfades, twee previews en tijdelijke bezoekersinvloed samen. |
| 16 — Performance & Stability | Start **Quick Test** (ongeveer 90 s). | Canvas, drie WebGL-resoluties, combinaties, interactie en loops. |

Vul na elk scenario je beoordeling en korte opmerking in. Maak interessante screenshots; die worden gedownload én aan de bestaande bewijsgalerij toegevoegd. Alle geregistreerde runs blijven in de tabel staan. Reset instellingen verwijdert geen eerdere runs of bewijsmateriaal.

Voor handmatige interactie kies je bij **Invoer** Handmatige simulatie. Houd muis, spatie of triggerknop ingedrukt; loslaten bouwt de invloed geleidelijk af. Spatie wordt tijdens tekstinvoer niet gebruikt. Automatische simulatie is duidelijk als simulatie gelabeld.

Onder **Instellingen** staan kwaliteitsniveau, kleur, compositie, bronpositie, reactie en eigen audio-/JSON-bestanden. Audiokoppelingen zijn apart ingeklapt. Realtime analyse en de originele pre-analysis-JSON blijven beschikbaar.

Onder **Volledige tijdlijn ontwerpen** pas je scènenamen, start, einde, crossfade, type en toestand aan. De korte scenario’s gebruiken hun eigen demo; de volledige scenario’s gebruiken je bewaarde tijdlijn. De voorgestelde posities over 11:12 zijn een ontwerpdemonstratie, geen definitieve muzikale segmentanalyse. De oorspronkelijke uitgebreide bediening van Test 12 en 13 staat nog in `advanced.html`; de eerdere Canvas-tijdlijn kan worden gekopieerd zonder de oude opslag te overschrijven.

## Technische keuzes

- `tests/experience/` bevat de nieuwe scenariolaag, klok, modulatie, recorder en WebGL/GLSL-renderer. De oude engine in `tests/generative/` blijft ongewijzigd.
- Eén `AudioContext.currentTime` bepaalt playback, scènes en automatische triggers. Korte audioloops gebruiken dezelfde loopgrenzen voor het hoorbare en het analysepad. Zoeken reset de eventcursor; oude peak-/onsetevents worden niet opnieuw afgewerkt.
- De WebGL-demo mengt maximaal twee overlappende scènes. Overgangen en audio hebben invloed op structurele parameters; de bezoekersinvloed blijft aanvullend op de soundscape.
- De drie WebGL-kwaliteitsruns in Quick Test gebruiken dezelfde visual en audio, met alleen een andere resolutie. De aparte combinatierun doorloopt de zes technieken in een korte loop.
- `window.energyExperienceInput.setContact(active, {source:'detector'})` is het toekomstige aansluitpunt bij bron Adapter. Er is geen Test 05-camera verbonden. Het bestaande detectiealgoritme is niet aangepast.
- Twee vlakken zijn uitsluitend digitale previews: gespiegeld, samenhangend verschillend, naar midden/buiten of overdracht. Geen echte dual-projection, projectorcalibratie of ruimtelijke simulator.
- AudioContext en audiobuffers worden bij verlaten vrijgegeven. Terugkeren via de browsercache herlaadt de test en de lokale standaardassets. Scenario’s en notities blijven bewaard.
- Nieuwe opslagrecords gebruiken unieke sleutels; ze botsen niet met de oude hernummerde tests. Instellingen/scenario’s: `end-suite-XX`. Checklists: `end-physical-XX`. Bewijs blijft in de bestaande IndexedDB-galerij.

## Wat de registratie betekent

Gemiddelde/minimale/maximale FPS en frametijden komen uit de intervallen tussen `requestAnimationFrame`-callbacks. P95 wordt bij stoppen berekend. **Frames boven 25 ms** is een expliciete intervalindicator, geen rechtstreeks gemeten GPU-framedrop. Resolutie, duur, instellingen, audiobron, scèneplan, modulatie, fouten en gebeurtenissen worden mee geregistreerd.

Reactietijden meten uitsluitend **invoer tot CPU-renderaanroep**. Dit is geen fysieke detector-, scherm-, audio- of projectorvertraging. Geplande en werkelijke automatische triggertijden worden apart gelogd. Verborgen tabbladen, onderbrekingen en mogelijke throttling worden gemeld. Energiebesparing kan niet betrouwbaar automatisch worden vastgesteld.

Geheugen krijgt alleen een waarde als `measureUserAgentSpecificMemory` met de vereiste browserondersteuning/cross-origin isolation beschikbaar is. Anders staat er uitdrukkelijk dat geen betrouwbare meting beschikbaar is. Er wordt geen getal ingevuld.

De algemene exports bevatten alle tests plus de behouden subpagina Projector Setup, aangeleverde resultaattekst, lokale notities, scenario’s, instellingen, beoordelingen en bewijsmanifesten. Binaire foto’s/video’s zitten niet in de tekstexport: bewaar ook de oorspronkelijke bestanden. Export vervangt geen volledige back-up van IndexedDB.

## Uitgevoerde controles

- JavaScript-syntax, lokale imports, HTML-links en unieke IDs gecontroleerd.
- `node tests/experience/verify.mjs`: scenario’s, crossfades, presets, onafhankelijke inputbronnen, geleidelijke terugkeer, audio-/analyseloops, pauzeren/zoeken zonder dubbele events, echte frametijdberekeningen, vrijgeven van audio en 23 unieke opslagrecords.
- DOM-harnas voor alle vijf digitale pagina’s: start/afloop, rendererkeuze, opslag, lege beoordeling en screenshot naar bewijs; bij 13 ook triggers en render-submit-tijden.
- Alle zeven fysieke voorbereidingspagina’s: lege metingen, checklist, gelabelde lokale opslag.
- De bestaande bewijsgalerij opnieuw gecontroleerd op horizontaal/verticaal slepen, toetsen, volgorde na herladen, bijschriften, Blob-bestanden en behoud van video-afspeelpositie.
- Bestaande audioanalyse/player en oude bediening van 09–13 opnieuw gecontroleerd; 12/13 via hun bewaarde uitgebreide pagina’s.
- Test 01–11 en de oude generatieve engine byte voor byte vergeleken met de beginsituatie: ongewijzigd.
- De lokale MP3-grootte komt overeen met de bronmetadata van het originele analysebestand.

### Werkelijke browsercontroles

In Chrome op localhost zijn de GLSL-shaders gecompileerd, beelden bekeken en lokale audio/JSON geladen. Afgerond: de 48 s Timeline-demo, 12 s korte aanraking, zes WebGL-scenario’s van elk 20 s, 48 s geïntegreerde demo en de volledige Quick Test. De geregistreerde runs hadden geen gemelde technische fouten; beoordelingen bleven Niet getest.

De eerste korte Quick Test gaf deze gemiddelden:

| Onderdeel | Duur | Resolutie | Gem. rAF-FPS |
| --- | --- | --- | --- |
| Bestaande particles | 15 s | 1920 × 1080 | 120,0 |
| WebGL laag | 15 s | 960 × 540 | 120,0 |
| WebGL medium | 15 s | 1280 × 720 | 120,0 |
| WebGL Full HD | 15 s | 1920 × 1080 | 109,7 |
| Twee previews + scènes + simulatie + loops | 30 s | 1920 × 1080 totaal | 107,3 |

Dit zijn korte implementatiecontroles op de huidige browser, geen fysieke tests, artistieke beoordelingen of gevalideerde langdurige benchmarks. De twee previews delen één canvas; deze cijfers vertegenwoordigen geen twee afzonderlijke Full HD-projectoroutputs.

De echte browserregistratie staat in `tests/experience/checks/browser-check.json`. De algemene export is ook opgeslagen in Downloads als `energy-never-dies-technical-check-final.json`. JSON-export via de interface is uitgevoerd en inhoudelijk gecontroleerd; Markdown-opbouw met alle 23 tests is via dezelfde gegevens gecontroleerd. De screenshotfunctie is in Chrome uitgevoerd: een echte 1280 × 720 PNG is gedownload en persistent aan Test 13 toegevoegd. Een technische kopie staat in `tests/experience/checks/energy-trails-preview.png`.

## Nog niet gecontroleerd / beperkingen

- Volgens de aangeleverde bevindingen van Test 16 is de volledige soundscape afgespeeld. Automatische metingen hiervan zijn niet teruggevonden in de beschikbare bronexports. De Stability Test van 15 minuten is nog niet als afgerond bevestigd.
- Geen exacte auditieve synchronisatie, GPU-timing, hardwarelatentie, projectorhelderheid of fysieke interactiedetectie gevalideerd.
- Geen betrouwbare geheugencijfers beschikbaar in de gebruikte localhost-configuratie.
- Achtergrondtabs, energiebesparing, andere geopende apps en GPU-belasting kunnen resultaten beïnvloeden. Houd tijdens een benchmark het tabblad zichtbaar en de omstandigheden gelijk.
- Een nieuw effect of hogere resolutie kan een kortere frametijdpiek geven. Bekijk ook P95 en fout-/visibilitylogs; kies niet uitsluitend op één FPS-momentopname.
- Het is een eerste visuele prototypeversie. De definitieve vormtaal, kleurkeuze, muzikale segmenten en audiokoppelingen vragen nog jouw beoordeling.
- Test 2.1–2.6 zijn uitsluitend voorbereiding. Geen echte outputs, maskertools, projectoropstelling of fysieke simulatie gebouwd.

## Fysieke voorbereiding 2.1–2.6

Elke pagina heeft onderzoeksvraag, benodigdheden, checklist, lege meetvelden, observaties/conclusie en de bestaande bewijsgalerij. Houd rekening met de Optoma short-throwprojectoren, Bose-speakers, uplighters, optionele rookmachine, webcam en plasmabol. Bevestiging, brandveiligheid, vocht, ventilatie, bezoekersdoorgang en toestemming van de locatieverantwoordelijke staan op de checklists. Deze pagina’s zijn bedoeld voor de voorbereidingsweek van Transfo Intiem wanneer materiaal en locatie beschikbaar zijn.

## Aanbevolen volgorde voor het volgende testmoment

1. **17**: start Automatische korte reeks (ongeveer 2 min. 51 s). Beoordeel daarna de acht vergelijkingen; bewaar je favoriete compositie.
2. **15**: ervaar de korte demo met Breath en twee digitale vlakken.
3. **13**: beoordeel automatische reacties; kies daarna Handmatige simulatie om zelf te voelen hoe vasthouden/loslaten werkt.
4. **12**: controleer crossfades en de korte loop; begin pas daarna aan een eigen volledige tijdlijn.
5. **16**: voer Quick Test uit met een zichtbare tab; laat vervolgens volledige Breath en de langere Stability Test draaien.
6. Exporteer JSON en Markdown en bewaar de interessante screenshots. Gebruik je beoordelingen om het definitieve ontwerp te kiezen.

## Aangeleverde afronding Test 12 en 13

- Test 12: oorspronkelijke observaties en scenariobeoordelingen gecombineerd met de aanvullende bevindingen. Beide eerste scenario’s zijn volledig uitgevoerd; de definitieve loop is stopgezet na 65,2 s met gemiddeld 98,5 FPS. Status Getest, met expliciete vermelding dat de volledige looptest niet afgerond werd.
- Test 13: drie scenario’s volledig uitgevoerd; 16 gesimuleerde aanrakingen, 32 renderreacties en gemiddeld 4,55 ms tussen toetsenbordinvoer en CPU-renderaanroep. Status Getest; echte plasmaboldetectie moet nog gevalideerd worden.
- Originele exports zijn ongewijzigd lokaal bewaard bij Test 12 en Test 13. Alle bestaande scenario’s, beoordelingen, opmerkingen en bewijsmaterialen blijven behouden. De oorspronkelijke status Bezig in een bronexport is historische broninformatie; de actuele dashboardstatus van beide tests is Getest.

## Test 17 — Visual Layering & Color

Open `tests/17-visual-layering/`. Eén grote preview combineert werkelijk gelijktijdige lagen. De compacte lijst biedt zichtbaarheid, Solo en sleepvolgorde; de geselecteerde laag, eigen audio-gain/smoothing en interactiereactie staan onder uitklapbare instellingen. Vijf visuele startcomposities en vijf kleurpaletten zijn experimenteel en volledig aanpasbaar. Eigen composities worden automatisch lokaal opgeslagen; bewaar interessante varianten met een naam en exporteer ze als JSON.

De acht scenario’s duren samen 171 seconden: twee lagen (16 s), drie (18 s), vier (20 s), vier blend modes (24 s), vijf kleurpaletten (25 s), onafhankelijke audio vanaf 8:12 in Breath (20 s), interactie per laag (24 s) en geleidelijke transformatie (24 s). De actieve instructie staat boven het beeld. Beoordeel na afloop onder Uitgevoerde scenario’s en vul daar korte opmerkingen in. Een scenario vervangt je eigen compositie niet permanent.

Begin met de automatische reeks op Medium. Herhaal alleen de interessante of zwaarste scenario’s op Full HD. Bekijk kleurbehoud, gelijktijdige herkenbaarheid, spreiding, ritmische reacties en natuurlijke interactie. Bewaar de beste composities en screenshots; exporteer vervolgens alle resultaten. Resultaten, observaties en conclusie blijven leeg totdat de gebruiker ze aanlevert.

Techniek: maximaal acht lagen, één WebGL-context en drie herbruikbare buffers; geen extra thumbnail-rendering. Verborgen lagen worden niet getekend. De originele effect- en audioalgoritmes zijn ongewijzigd. Frame-intervallen zijn softwaremetingen, geen GPU-belasting. Fysieke projecties, langdurige multilayerstabiliteit en echte interactie moeten afzonderlijk onderzocht worden.

Hernummering: de zes fysieke hoofdpagina’s heten nu 2.1–2.6. Projector Setup is gekoppeld onder 2.1 en behoudt een eigen pagina en opslagrecord. De zeven opslagsleutels en bewijsmaterialen blijven behouden. De fysieke mappen en projectlinks zijn inmiddels naar de juiste 2.x-nummers hernoemd. De algemene export bevat 24 records: 17 digitale tests, zes fysieke hoofdpagina’s en de opstellingssubpagina.

Controles: `node tests/layers/verify.mjs` controleert configuratievalidatie, onafhankelijke audiokoppelingen, smoothing/events, Solo/zichtbaarheid/volgorde, geleidelijke interactie, tijdelijke scenario’s en opslagidentiteiten. De bestaande `node tests/experience/verify.mjs` blijft de eerdere audio-/scenariomodules controleren. De nieuwe compositor is ook in afzonderlijke headless Chrome gecontroleerd op gelijktijdige draw calls, vier blendberekeningen en lokale compositieopslag. Headless/SwiftShader is uitsluitend softwarevalidatie; daaruit worden geen praktijkprestaties of artistieke conclusies afgeleid.

Het overzicht groepeert digitale tests nu automatisch: Nog te onderzoeken (ook Bezig) en Geteste technische experimenten. Fysieke tests blijven apart ingeklapt. Als alle digitale tests Getest zijn, verschijnt ‘Alle tests zijn getest.’ De indeling ververst ook bij terugkeer naar het overzicht.

De acht automatische laagscenario’s zijn in de aparte headless softwarecontrole afgerond zonder geregistreerde technische fouten; beoordelingen bleven Niet getest en notities leeg. De vier blend modes zijn ook met bekende pixelwaarden gecontroleerd. De technische samenvatting staat in `tests/layers/checks.json`. Dit is geen goedgekeurd onderzoeksresultaat. Fullscreen en de volledige muis-/toetsenbordflow vragen nog controle in de gewone browser: de headless Mac-sessie liep bij deze UI-stappen vast. Er zijn geen headless-FPS als praktijkresultaten toegevoegd.

## Test 17 — aangepaste presets

De vijf bestaande presets zijn aangepast en Particle Fields en Energy Confluence zijn toegevoegd. Nieuwe laagtypes Energy field, Energy particles en Energy glow vullen de oorspronkelijke zes visuals aan. Thermalrood en donkerblauw dragen de composities; geel blijft een beperkt accent. Zichtbaarheid kan nu per laag aan audio gekoppeld worden. Gloed, lokale vervorming en kleur kunnen gelijktijdig op interactie reageren, zonder het hele beeld te draaien.

Kies een preset en klik **Laden** om de nieuwe versie te bekijken. Je bestaande editorcompositie en bewaarde varianten worden niet automatisch overschreven. Vergelijk vooral Thermal Energy, Particle Fields en Energy Confluence, eerst met Breath en daarna met handmatige interactie. De oorspronkelijke acht scenario’s, opslag en exports blijven beschikbaar. De eerdere technische checks hebben betrekking op de vorige versie; deze wijzigingen vragen opnieuw jouw visuele beoordeling. Er zijn geen nieuwe onderzoeksresultaten ingevuld.

De aangepaste shaders zijn technisch gecontroleerd in een aparte headless Chrome-sessie met de bestaande Breath-analyse: alle zeven presets geven beeld, veranderen bij interactie en behouden hun laagconfiguratie bij een opslagronde. Dit is softwarevalidatie; de visuele kwaliteit en ritmische werking moeten opnieuw door de gebruiker beoordeeld worden.

## Final Experience — V1 beschikbaar

V1 staat boven de technische tests onder **Final Experience — versies** en opent op `experience/v1/`. Het is geen Test 18. De afgeronde digitale technische tests 01–17 en hun resultaten blijven behouden; fysieke voorbereidingen 2.1–2.6 blijven Nog te testen.

V1 combineert de bestaande audioanalyse, onafhankelijke lagen, kleuren, keyframes, instelbare triggers en de echte stabiele Test 05-detectiemodule. De drie projectiemodi zijn voorlopig previews. Zie `FINAL-EXPERIENCE-STATUS.md` voor starten, architectuur, softwarecontroles en nog uit te voeren fysieke/artistieke validatie. Er zijn geen nieuwe fysieke testresultaten ingevuld.

De fysieke mappen volgen nu hun zichtbare nummering: `2.1-dual-projection`, `2.1-projector-setup`, `2.2-projection-masking`, `2.3-fabrics`, `2.4-light-smoke`, `2.5-soundscape-space`, `2.6-physical-integration`. Alle werkende projectverwijzingen zijn bijgewerkt. De oorspronkelijke opslagidentiteiten en historische bronexports zijn ongewijzigd.
