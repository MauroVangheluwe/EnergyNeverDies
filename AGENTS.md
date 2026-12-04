# Energy Never Dies — werkafspraken

## Rol en werkwijze

- Dit lokale VS Code-project bevat de technische tests voor de bachelorproef Energy Never Dies voor Devine Howest.
- Technische tests bespreken, resultaten analyseren en beslissingen nemen gebeurt in een aparte ChatGPT-conversatie. Implementeer hier de instructies van de gebruiker.
- Pas bestanden rechtstreeks aan in de lokale projectmap.
- Communiceer kort en duidelijk in het Nederlands.
- We werken test per test. Voeg enkel tests toe wanneer de gebruiker daar expliciet om vraagt.
- Behoud alle voorgaande tests en resultaten.
- Iedere test bevat een onderzoeksvraag, een werkend experiment, observaties, conclusies en eventueel screenshots.
- Documenteer bij uitgebreidere tests ook het testproces, mislukte pogingen en belangrijke aanpassingen. Gebruik daarvoor uitsluitend de bevindingen die de gebruiker aanlevert; verzin geen processtappen, mislukkingen of resultaten.
- Verzin nooit fysieke testresultaten.

## Resultaten en bewijsmateriaal — permanente afspraken

- Vul nooit zelfstandig resultaten, observaties of conclusies in.
- Houd alle aangeleverde observaties en conclusies in eenvoudig, natuurlijk Nederlands, passend bij een Devine-student. Behoud de inhoud en betekenis van wat de gebruiker aanlevert; verzin nooit zelf resultaten.
- Laat deze velden standaard leeg bij iedere nieuwe test.
- Markeer nieuwe tests standaard als 'Nog te testen'.
- Voeg geen fictieve meetgegevens of screenshots toe.
- Formuleer geen conclusies op basis van aannames of verwachte resultaten.
- Verwerk uitsluitend resultaten, observaties, conclusies en bewijsmateriaal die de gebruiker expliciet aanlevert.
- Markeer een test pas als 'Getest' wanneer de gebruiker dat bevestigt. Het starten of stoppen van een experiment wijzigt de teststatus niet automatisch naar 'Getest'.
- Behoud de expliciet aangeleverde en goedgekeurde resultaten, screenshots en status 'Getest' van Test 01.
- Deze afspraken gelden voor alle volgende tests en wijzigingen aan bestaande tests.

## Vormgeving en techniek

- Gebruik HTML, CSS en JavaScript.
- Behoud de bestaande dashboardstijl: Archivo, IBM Plex Mono, zwart, wit en #FF4A1C.
- Behoud de bestaande buttonanimaties en hover-effecten.
- Hou het dashboard eenvoudig en overzichtelijk.
- Maak toekomstige tests altijd minimalistisch, visueel en begrijpelijk. Toon alleen wat nodig is om het experiment te bedienen en resultaten te vergelijken.
- Complexe berekeningen mogen achterliggend gebeuren; de gebruiker hoeft die niet voortdurend te zien. Plaats formules, algoritmes en andere technische uitleg in één standaard ingeklapte sectie ‘Technische details’.

## Gedeeld testsjabloon — permanente structuurregels

- Gebruik voor elke huidige en toekomstige test dezelfde basisstructuur, in deze volgorde:
  1. Terugknop, testnummer, compacte titel en één korte onderzoeksvraag.
  2. Het interactieve experiment met uitsluitend noodzakelijke bedieningselementen.
  3. Eventuele meetwaarden en grafieken, zo compact mogelijk bij het experiment.
  4. Standaard ingeklapte ‘Instellingen’ voor uitsluitend secundaire parameters, indien aanwezig. Veelgebruikte instellingen blijven zichtbaar bij het experiment.
  5. Resultaten: observaties, conclusie en eventueel expliciet aangeleverd visueel bewijsmateriaal.
  6. Standaard ingeklapte ‘Technische details’, indien relevant.
- Gebruik `tests/template.html` als herbruikbare basis en `tests/test-page.css` voor gedeelde layoutcomponenten. Voeg geen test toe zonder expliciete opdracht.
- Gebruik aanzienlijk kleinere paginatitels en weinig verticale witruimte. Vermijd gigantische secties, onnodige tussenkoppen en uitgebreide instructies.
- Probeer het volledige interactieve experiment op één laptopscherm zichtbaar te maken, zonder scrollen waar haalbaar; behoud leesbaarheid en een bruikbare mobiele layout.
- Plaats camerabeeld, filter, meetwaarden, grafiek en meetknoppen zo dicht mogelijk bij elkaar. Verberg minder belangrijke instellingen en technische informatie.
- Behoud de originele buttonanimaties, hover-effecten en visuele identiteit. Gebruik gedeelde CSS en herbruikbare componenten; beperk testspecifieke CSS tot het noodzakelijke.
- Behoud bestaande functionaliteit, lokale opslag, goedgekeurde resultaten en originele bewijsafbeeldingen. Vul nooit zelfstandig resultaten in.

## Algemene UX- en UI-afspraken — permanent

- Gebruik voor alle tests dezelfde maximale contentbreedte, marges, titelformaten en tussenruimtes uit `tests/test-page.css`.
- Plaats de cameraselectie altijd onmiddellijk naast één knop die wisselt tussen ‘Start camera’ en ‘Stop camera’; nooit onder instellingen.
- Gebruik `tests/camera.js` voor gedeelde camerabediening. Onthoud de laatste camera voor alle tests en maak wisselen tijdens gebruik mogelijk. Beëindig bij een camerawissel een eventuele lopende meetsessie met een expliciete marker en behoud alle verzamelde meetgegevens.
- Plaats veelgebruikte instellingen zichtbaar bij het experiment. Bij Test 02 staat de helderheidsdrempel direct onder het zwart-witfilter.
- Gebruik `tests/test-page.js` voor vorige test / overzicht / volgende test (waar beschikbaar), status rechtsboven bij de titel, automatisch groeiende tekstvelden zonder interne scrollbar en automatisch opslaan tijdens het typen.
- Plaats veelgebruikte meetknoppen boven de grafieken. Houd grafieken compact maar leesbaar en beperk onnodige tussenkoppen en verticale witruimte.
- Gebruik `tests/evidence.js` om rechtstreeks foto's, screenshots en video's met optioneel bijschrift toe te voegen, lokaal persistent op te slaan en te verwijderen. Afbeeldingen zijn aanklikbaar voor een grotere weergave.
- Gebruik de gedeelde sleepgreep in de bewijsgalerij om afbeeldingen, video’s en andere bewijsbestanden horizontaal of verticaal te ordenen. Toon de invoegpositie tijdens slepen en bewaar de volgorde in dezelfde IndexedDB-items-array, zonder beschrijvingen, Blob-bestanden of metadata te verliezen. Start slepen alleen via de greep; bijschriften, verwijderen en videobediening blijven onafhankelijk werken. Hergebruik bestaande DOM-/media-elementen bij verplaatsen. Pijltoetsen op de greep verplaatsen een item één plaats.
- Bewaar uploads en bijschriften per test in IndexedDB. Behoud originele aangeleverde bestanden op schijf; verwijderen uit de galerij verwijdert die originelen niet. Maak duidelijk wanneer lokale opslag mislukt.
- Bewaar notities onder de bestaande localStorage-sleutels; behoud eerdere notities en status. Gebruik dezelfde lokale oorsprong (browser, host en poort) om opslag terug te vinden.
- Maak downloadknoppen ondergeschikt en klap technische details standaard in.
- Nieuwe tests gebruiken het gedeelde HTML-sjabloon, CSS en JavaScript zonder frameworks of onnodige dependencies. Voeg alleen tests toe op expliciete vraag.
- Controleer na wijzigingen beide bestaande tests, inclusief camera, meetbediening, opslag en bewijsmateriaal. Vul nooit zelfstandig resultaten, observaties of conclusies in.

## Technische richting

- De installatie is volledig codegebaseerd.
- Gebruik HTML, CSS en JavaScript voor het dashboard.
- Gebruik de Canvas API voor webcamdetectie en beeldanalyse.
- Gebruik Three.js, WebGL en GLSL voor generatieve visuals.
- Gebruik de Web Audio API voor audioanalyse.
- Combineer een vooraf bepaalde tijdlijn met audioreactiviteit.
- Voorzie twee afzonderlijke, gesynchroniseerde Full HD-projectieoutputs (1920 × 1080 per output).
- Bedien de installatie via één centraal controlepaneel op de MacBook.
- Alles moet lokaal en offline kunnen functioneren. Bewaar benodigde libraries, lettertypen, audio en andere assets lokaal; vermijd afhankelijkheid van externe diensten of CDN's tijdens gebruik.
- Vermijd onnodige dependencies en gebruik waar mogelijk ingebouwde browser-API's.
- TouchDesigner is volledig geschrapt uit de technische workflow. TouchDesigner en OSC behoren niet tot de kernscope.

## Projectcontext

- Installatie: Energy Never Dies.
- Locatie: Transfo Zwevegem.
- Testmoment: 4 december 2026.
- Evenement: 12 december 2026.
- Primaire energiebron: soundscape Breath.
- Secundaire energiebron: bezoekersinteractie via een plasmabol.
- Hardware: MacBook M2 Pro, Dell WB7022-webcam, DreamLand-plasmabol van 15 cm en twee Optoma ZH406ST-projectoren.
- Software: VS Code en een lokale browseromgeving voor de codegebaseerde installatie.
- Geen ESP32, Arduino, WLED of DMX-integratie.

## Bestaande projectstructuur

- `index.html`: dashboard.
- `style.css`: gedeelde vormgeving, buttonanimaties en hover-effecten.
- `dashboard.js`: weergave van tests en lokaal opgeslagen teststatussen.
- `tests.js`: testregister.
- `README.md`: lokale opstartinstructies en uitleg over opslag en exports.
- `tests/01-webcam/index.html`: onderzoeksvraag, webcam-experiment en invoer voor resultaten van Test 01.
- `tests/01-webcam/webcam.js`: camerabediening, screenshots, lokale opslag en export van notities.
- Resultaten en status worden per browser en serveradres in localStorage opgeslagen; downloads van notities en screenshots dienen als duurzaam bewijsmateriaal. Behoud bestaande opslag en resultaten bij wijzigingen.

## Bekende fysieke resultaten

- Test 01 — Webcam & positionering is volgens de gebruiker al fysiek uitgevoerd.
- De webcam registreert de energiestralen duidelijk, inclusief de dominante witte straal bij aanraking.
- Dit resultaat is door de gebruiker aangeleverd. Leid hier geen bijkomende fysieke meetwaarden of resultaten uit af.

## Huidige opdrachtgrens

Het gedeelde testsjabloon is toegepast op Test 01 en Test 02. Voeg geen nieuwe tests toe zonder expliciete instructie.

## Gedeelde generatieve tests 09–13

- `tests/generative/` bevat één Canvas-engine (1920 × 1080), gedeelde bediening, audiobrug en interactie-ingang voor vijf afzonderlijke testpagina’s. Gebruik deze modules opnieuw; voeg geen dubbele renderers of analysemethoden toe.
- `audio.js` hergebruikt de ongewijzigde AudioPlayer, AudioFeatureAnalyzer, sampleAnalysis en eventsBetween uit Test 08. De audioklok bepaalt de tijdlijn. Bij zoeken reset de eventcursor; peaks/onsets veroorzaken uitsluitend op nieuwe gebeurtenissen een puls.
- `window.energyInteraction.setContact(true/false, 'detector')` is de toekomstige ingang voor Test 05; er is nog geen fysieke detectie gekoppeld. Muis, spatie en knop delen dezelfde ingang, met afzonderlijke vasthoudstatus per bron.
- Instellingen, audiokoppelingen, energiepunten en scènes bewaren per test in `end-generative-XX` (localStorage). Audio en ingeladen analyse-JSON blijven in het geheugen. Bewijsmateriaal gebruikt de bestaande gedeelde IndexedDB-galerij met sleepvolgorde.
- Houd rekening met de ruimte van 5,5 × 5 × 3,5 m, twee waarschijnlijk symmetrische V-doeken met opening voor het logo en de centrale plasmabol. Bronnen zijn verplaatsbaar en visuals kunnen spiegelen; bouw geen dubbele projectie, Plasma Simulator, Spatial Layout Simulator of Test 14 zonder opdracht.
- Nieuwe tests beginnen met lege resultaten en status Nog te testen. Tests 09 (Particles) en 10 (Organic Visuals) zijn door de gebruiker als Getest bevestigd. Vul uitsluitend expliciet aangeleverde bevindingen in.

### Hernummering na verwijderen Energy Flows

- Energy Flows is als afzonderlijke test verwijderd. Behoud flows als visualtype in de gedeelde engine voor audio, tijdlijn en interactie.
- Huidige nummering: 09 Particles, 10 Organic Visuals (voorheen 11), 11 Audio-Reactive Visuals (voorheen 12), 12 Timeline (voorheen 13), 13 Interactive Visuals (voorheen 14).
- `storageId` in het testregister en `data-storage-id` op de hernummerde pagina’s behouden de oorspronkelijke opslagnummers 11–14. Notities, status, generatieve instellingen en IndexedDB-bewijs blijven onder die oorspronkelijke sleutels staan. Gebruik het zichtbare testnummer voor titels, navigatie en downloads; verplaats of overschrijf deze opslag niet op basis van de nieuwe nummering.

## Digitale afrondingsfase en locatievoorbereiding — december 2026

- Expliciet gevraagde uitbreiding: 12 Timeline, 13 Interactive Visuals, 14 Generative Visual Experience, 15 Integrated Digital Experience, 16 Performance & Stability en voorbereidende fysieke tests (nu 2.1–2.6, oorspronkelijk 17–23). De eerdere beperking op Test 14 is hiermee vervallen. Bouw geen verdere tests of aparte simulators zonder opdracht.
- Dashboard: 01–11 technische experimenten; 12–17 digitale tests; 2.1–2.6 ingeklapt onder materiaalafhankelijke voorbereiding voor Transfo Intiem. De fysieke mappen zijn inmiddels op expliciet verzoek hernoemd naar 2.x; de opslagidentiteiten blijven behouden.
- `tests/experience/` is de nieuwe gedeelde scenariolaag en WebGL/GLSL-module, naast de ongewijzigde oude Canvas-engine in `tests/generative/`. De uitgebreide oorspronkelijke bediening van 12/13 blijft in hun `advanced.html` staan. Originele generatieve instellingen worden niet overschreven.
- Breath staat lokaal in `assets/audio/breath.mp3`; de bestaande Test 08-JSON wordt hergebruikt. Eén `AudioContext.currentTime` stuurt de ervaring, scènes en simulaties. Zonder geladen audio moet de interface dit expliciet vermelden; analysewaarden worden nooit verzonnen.
- Calm, Building, Intense, Release en de scenarioposities zijn experimentele demonstratiekeuzes, geen gevalideerde muzikale segmentanalyse. Audio blijft de basis; contact veroorzaakt tijdelijke vervorming en keert geleidelijk terug.
- Bewaar scenario’s, instellingen, beoordelingen en meetregistratie per test in `end-suite-XX`. Bewaar fysieke checklists en vrije meetvelden in `end-physical-XX`. Digitale tests 14–17 gebruiken storageId `digital-XX` en de fysieke voorbereidingen behouden `physical-17` t.e.m. `physical-23`, zodat oude bewijsrecords 13/14 niet botsen met de hernummerde tests.
- Een scenario mag automatisch tijd, frametijden, FPS, instellingen en technische gebeurtenissen registreren. Beoordelingen blijven `Niet getest` en observaties/conclusies leeg totdat de gebruiker ze aanlevert. Een automatisch afgelopen scenario maakt een test nooit Getest.
- Reactietijden zijn uitsluitend input-tot-CPU-renderaanroep. rAF-FPS is geen GPU-, projector- of fysieke latentiemeting. Een interval boven 25 ms is een expliciete technische indicator, geen bewezen hardwareframedrop. Leg verborgen tabbladen, foutmeldingen en mogelijke throttling vast. Geheugen alleen via een beschikbare betrouwbare API; vul anders geen getal in.
- `window.energyExperienceInput.setContact(active, {source:'detector'})` is het optionele toekomstige aansluitpunt bij bron `adapter`. Er is geen Test 05-camera verbonden en het bestaande detectiealgoritme blijft onaangeroerd. Label automatische/handmatige simulatie en een niet verbonden adapter duidelijk.
- Twee vlakken in Test 15/16 zijn uitsluitend digitale previews. Geen echte dual-projection, projectorcalibratie, Plasma Simulator of Spatial Layout Simulator.
- `tests/export-results.js` exporteert alle resultaattekst, scenario’s, beoordelingen, instellingen en bewijsmanifesten naar JSON/Markdown. Afzonderlijke bewijsbestanden blijven origineel op schijf en in IndexedDB; tekstexports bevatten geen binaire bijlagen.
- De gedeelde bewijsgalerij biedt optioneel `addFiles()` aan de scenariolaag, zodat screenshots direct persistent toegevoegd kunnen worden. Bestaande uploads, bijschriften en sleepvolgorde blijven behouden.
- Fysieke tests 2.1–2.6 bevatten uitsluitend praktische voorbereiding, lege meetvelden en bestaande notitie-/bewijsondersteuning. Controleer bij fysieke uitvoering bevestiging, brandveiligheid, vocht, ventilatie, bezoekersdoorgang en toestemming van de locatieverantwoordelijke.

## Ontwerpvereisten op basis van Test 12 — voor Test 13, 14 en 15

De gebruiker stelt vast dat de handmatige simulatie weinig merkbare invloed heeft, particles soms in één lijn verzamelen en het beeldoppervlak onvoldoende benut wordt. Neem bij verdere ontwikkeling van Test 13, 14 en 15 deze eisen mee:

- Combineer meerdere gelijktijdige visuele lagen.
- Laat iedere laag onafhankelijk op de soundscape reageren.
- Zorg voor voldoende ruimtelijke spreiding van energie.
- Vermijd onbedoeld grote zwarte zones.
- Vermijd particles die permanent samenkomen in één lijn of punt.
- Maak bezoekersinteractie duidelijk merkbaar, zonder de bestaande visuele ervaring volledig te verstoren.
- Gebruik natuurlijke transformaties in plaats van enkel fade-ins en fade-outs.

Deze eisen zijn gedocumenteerde ontwerprichtingen op basis van aangeleverde bevindingen, geen reeds gerealiseerde of gevalideerde verbeteringen. Pas de functionaliteit alleen aan op expliciete opdracht.

## Uitgevoerde scenario’s wissen

- Voorzie bij huidige en toekomstige digitale tests met scenarioregistratie de knop ‘Wis uitgevoerde scenario’s’, via de gedeelde scenariolaag.
- Wis alleen de opgeslagen scenarioregistraties, bijbehorende beoordelingen en korte opmerkingen van de betreffende test. Behoud instellingen, algemene observaties/conclusies, bewijsmateriaal en alle andere tests.
- Schakel wissen uit tijdens het voorbereiden of uitvoeren van een meting en wanneer de lijst leeg is. Wis nooit automatisch bij herladen.

## Bevindingen Test 14 — richting voor het uiteindelijke prototype

- Test 14 is door de gebruiker als Getest bevestigd. De zes WebGL-visuals zijn elk 20 seconden getest met Breath-pre-analysis, Medium en 1280 × 720. Full HD en meerdere gelijktijdige lagen zijn hiermee nog niet gevalideerd.
- Energy Transformation is voorlopig de favoriete richting: lijnen veranderen in velden en reageren goed op de soundscape. Ook Plasma Filaments, Fluid Energy en Energy Waves zijn interessant.
- Living Structures en Energy Trails kunnen aanvullende lagen zijn en hoeven niet constant zichtbaar te blijven.
- Onderzoek meerdere gelijktijdige visuele lagen die elk onafhankelijk op eigenschappen van de soundscape reageren.
- Ontwikkel verschillende interactiereacties passend bij de actieve lagen; de huidige reacties voelen te gelijkaardig aan en kunnen voorspelbaar worden.
- Dit zijn aangeleverde bevindingen en ontwerprichtingen. Wijzig visuals of interactielogica pas op expliciete opdracht.

## Bevindingen Test 15 — eerste digitaal prototype

Test 15 is door de gebruiker als Getest bevestigd, als eerste digitaal prototype. De volledige soundscape, langdurige stabiliteit, echte plasmabolinteractie en fysieke projecties zijn nog niet gevalideerd. Neem bij verdere ontwikkeling deze aangeleverde ontwerpvereisten mee:

- Behoud de nieuwe WebGL-visuals als basis.
- Combineer meerdere onafhankelijk audio-reactieve visuele lagen.
- Vermijd abrupte verschuivingen van het volledige beeld.
- Maak bezoekersinteractie natuurlijk, geleidelijk en duidelijk zichtbaar.
- Laat de soundscape de primaire energiebron blijven.
- Laat de bezoekersinteractie de bestaande energie beïnvloeden, met geleidelijke veranderingen van richting en structuur.

Dit zijn ontwerprichtingen op basis van de aangeleverde bevindingen. Wijzig de functionaliteit alleen op expliciete opdracht.

## Bevindingen Test 16 — aandachtspunt voor Test 17 en de installatie

- Test 16 is door de gebruiker als Getest bevestigd. De volledige soundscape is volgens de gebruiker afgespeeld. In de beschikbare exports zijn alleen de vijf korte benchmarks teruggevonden; vul geen ontbrekende automatische metingen van de volledige afspeelbeurt in.
- Full HD is voorlopig geschikt op de MacBook M2 Pro, met Medium en Low als alternatieven. Meerdere gelijktijdige visuele lagen, echte plasmabolinteractie en twee fysieke projectoren moeten nog verder getest worden.
- Rond driekwart van Breath hebben de drums volgens de gebruiker relatief weinig invloed op de visuals. Neem dit mee als aandachtspunt voor Test 17 en het uiteindelijke prototype.
- Onderzoek later specifiek de invloed van smoothing, frequenties, peakdetectie en onsetdetectie op die passage. Veronderstel niet vooraf welke instelling de oorzaak of oplossing is.
- Voorzie bij verdere ontwikkeling afzonderlijke visuele lagen die op ritmische impulsen kunnen reageren, zonder dat de volledige visual telkens verandert. De soundscape blijft de primaire energiebron.
- Dit zijn aangeleverde bevindingen en vervolgvragen. Wijzig bestaande functionaliteit alleen op expliciete opdracht.

## Test 17 — herbruikbare visuele lagen en fysieke hernummering

- Test 17 is Visual Layering & Color, met `storageId: digital-17`, `end-suite-17` voor compositie, eigen presets en scenario’s. De gebruiker heeft deze test inmiddels als Getest afgerond; de definitieve bevindingen staan onder de administratieve afronding hieronder.
- `tests/layers/` hergebruikt de zes GLSL-effectfuncties, ExperienceAudio (met sampleAnalysis/eventsBetween), AudioModulator, ContactInput en Recorder uit de eerdere tests. Wijzig die eerdere algoritmes niet voor deze test.
- Render zichtbare lagen werkelijk gelijktijdig: één WebGL-context, één laagbuffer en twee hergebruikte compositiebuffers. Normal, Additive, Screen en Lighten worden per laag toegepast. Solo en verborgen lagen beperken het renderwerk. Geen extra thumbnail-renders; maximaal acht lagen.
- Iedere laag heeft eigen instellingen, kleur/palet, audio-gain/smoothing en geleidelijke interactiereactie. Gebruik nieuwe peak-/onsetgebeurtenissen, nooit herhaald de geïnterpoleerde detectieboolean. Een vaste faseverschuiving per laag voorkomt identieke overlappende patronen; die staat in compositie-exports.
- Energy Contrast is het experimentele startpunt. Ook Thermal, Electrical, Living en Transformation blijven aanpasbare proefcomposities. Geen van deze keuzes is een gevalideerd optimaal ontwerp.
- Scenario’s gebruiken tijdelijke composities en herstellen na afloop de eigen editorcompositie. Bewaar eigen composities lokaal en als afzonderlijke versie-1-JSON. Importeer uitsluitend gevalideerde configuratiegegevens; geen uitvoerbare code.
- Scenariometingen blijven gescheiden van beoordelingen. Technische headless-/SwiftShader-controles zijn geen fysieke FPS-metingen of artistieke resultaten en horen niet in de resultaatvelden.
- De zes fysieke hoofdnummers zijn 2.1 Dual Projection & Projector Setup, 2.2 Projection Masking, 2.3 Fabrics, 2.4 Light & Smoke, 2.5 Soundscape in Space en 2.6 Physical Integration.
- Projector Setup blijft een gekoppelde subpagina van 2.1, geregistreerd in `supplementalTests` als `2.1-setup`. Alle zeven oorspronkelijke fysieke opslagrecords blijven intact en worden geëxporteerd.
- Houd fysieke `storageId`-waarden physical-17 t.e.m. physical-23 intact. `physicalKey` en `data-physical-key` blijven het oude nummer voor `end-physical-XX`. Wijzig geen browseropslag of IndexedDB-records om de zichtbare nummering te volgen. Werk projectverwijzingen bij als mappen op expliciet verzoek hernoemd worden; behoud historische bronexports en opslagidentiteiten.
- Geen definitieve tijdlijn, fysieke projectiefunctionaliteit of echte plasmabolkoppeling ingebouwd. De soundscape blijft primair; bezoekers beïnvloeden de bestaande energie geleidelijk.

## Dashboardstatus automatisch groeperen

- Vervang vaste digitale groepen door ‘Nog te onderzoeken’ voor digitale tests die nog niet op Getest staan, en een groep met geteste digitale experimenten. Bezig blijft bij het lopende onderzoek zichtbaar.
- Fysieke tests blijven uitsluitend in de aparte ingeklapte groep. Ze tellen niet mee bij de melding ‘Alle tests zijn getest.’ wanneer alle digitale tests afgerond zijn.
- Werk deze indeling ook bij terugkeer naar het overzicht en bij statuswijzigingen in een ander tabblad bij. Wijzig hiervoor geen opgeslagen status of resultaten.

## Vervolgbevindingen Test 17 — variatie, kleur en interactie

- De gebruiker ziet beats terug in de visuals, maar wil dat deze frequenter en duidelijker doorwerken. Thermal Energy werkt volgens de gebruiker het sterkst, maar lijnen domineren. Electrical is te blauw; Contrast bestaat te veel uit lijnen; Living toont te weinig en Transformation verandert te weinig. De trigger voelt te zwak en te veel als dezelfde lijnrotatie.
- Voorkeur: thermalrood en donkerblauw samen, met slechts een klein geel accent. Gebruik geel spaarzaam en voorkom dat alle lagen even sterk of voortdurend zichtbaar zijn.
- Combineer velden, particles, gloed, organische vervorming en beperkte lijnaccenten. Laat onafhankelijke amplitude-, bass-, mid-, treble-, flux-, peak- en onsetkoppelingen ook zichtbaarheid, vorm en structuur veranderen.
- Maak bestaande ritmische impulsen zichtbaarder met gerichte gain en kortere visuele smoothing; verander daarvoor niet de oorspronkelijke Test 08-analyse of verzin extra beats. Continue bass-/fluxkoppelingen kunnen ook tussen gedetecteerde gebeurtenissen zichtbaar reageren.
- Test 17 heeft aanvullend Energy field, Energy particles en Energy glow als laagtypes, en de experimentele presets Particle Fields en Energy Confluence. Deze uitbreidingen zitten uitsluitend in `tests/layers/`; eerdere tests blijven ongewijzigd.
- De samengestelde interactiereactie combineert lokale vervorming, gloed, kleurverschuiving en intensiteit. Meerdere lagen mogen tegelijk reageren, met geleidelijke opbouw en terugkeer; vermijd globale beeldrotaties en abrupte verschuivingen.
- Bewaar bestaande composities, scenario’s en bewijsmaterialen. Nieuwe presets worden via Laden gekozen; overschrijf opgeslagen gebruikersinstellingen niet automatisch. Oudere compositie-JSON blijft geldig.
- Dit zijn aangeleverde bevindingen en experimentele implementatiekeuzes, geen bewezen verbeterde onderzoeksresultaten. Deze ontwikkelronde is later administratief afgerond op basis van expliciet aangeleverde resultaten.

## Digitale testfase 01–17 afgerond — richting voor de Final Experience

- Tests 01–17 zijn door de gebruiker als Getest bevestigd. Test 17 is de belangrijkste visuele en technische basis voor de toekomstige Final Experience. De fysieke voorbereidingen 2.1–2.6 blijven Nog te testen wanneer materiaal beschikbaar is; Projector Setup blijft een subpagina van 2.1.
- Thermal Energy is volgens de gebruiker de meest overtuigende compositie. Layering werkt, maar lijnen domineren nog, lagen veranderen onvoldoende onafhankelijk, sommige composities blijven te lang hetzelfde en interactie heeft onvoldoende impact.
- Combineer meerdere onafhankelijke lagen met meer particles, fields en organische structuren. Laat lagen op basis van audio en tijdlijn onafhankelijk ontstaan en verdwijnen; niet alles hoeft voortdurend zichtbaar te zijn.
- Zorg voor kleurvariatie. Gebruik voor de toekomstige Final Experience Energy Contrast als standaardpalet: #1345CF, #FF4A1C en #FFD52B. Dit documenteert de vervolgrichting en wijzigt de bestaande testpaletten of opgeslagen composities niet.
- Verbeter de reactie op drums en ritmische impulsen. Maak triggerreacties volledig instelbaar per laag en laat ze meerdere lagen beïnvloeden. Vermijd onnatuurlijke rotaties en abrupte bewegingen; interactie moet duidelijk merkbaar zijn zonder de bestaande ervaring te onderbreken.
- De zeven bronmetingen van Test 17 zijn uit de echte browseropslag geëxporteerd naar `tests/17-visual-layering/evidence/test-17-oorspronkelijke-export.json`. Behoud deze export ongewijzigd, inclusief oorspronkelijke ruwe notities, beoordelingen, instellingen en bewijsmanifest. Bij vier lagen is 32,149 s verborgen tabbladtijd geregistreerd: presenteer de lage gemiddelde FPS niet als gecontroleerde GPU-vergelijking.
- Deze afronding is uitsluitend documentatie. Bouw nog geen Final Experience en voer geen nieuwe visuele verbeteringen door zonder een volgende expliciete opdracht.

## Final Experience — versies en V1

- De gebruiker heeft V1 expliciet gevraagd. De eerdere grens ‘nog geen Final Experience’ is daarmee opgeheven voor deze opdracht. Bouw geen volgende versie, nieuwe genummerde test of fysieke outputfunctionaliteit zonder vervolgopdracht.
- Toon Final Experience — versies boven de technische tests. `versions.js` registreert nu alleen V1 op `experience/v1/`. V1 is geen Test 18; volgende versies krijgen een eigen entry en passende updates.
- De V1-modules hergebruiken de ongewijzigde Test 17-renderer/effecten, Test 08-audioanalyse, camerabediening en exacte stabiele Test 05-detector. V1-uitbreidingen staan in `experience/v1/`; pas oude tests niet inhoudelijk aan voor nieuwe experiencefuncties.
- Eén AudioContext-klok stuurt audio, tijdlijn en simulatie. Camera-analyse loopt onafhankelijk en begrensd. Nieuwe peak-/onsetgebeurtenissen worden uitsluitend eenmaal afgewerkt. De extra transientanalyse is geen gevalideerde drumdetectie en overschrijft de oorspronkelijke analyse niet.
- V1 bewaart configuraties in `end-experience-v1` en metingen in `end-experience-v1-measurements`. Audio blijft een los bestand. Oude localStorage-/IndexedDB-records blijven intact. Kalibratie wordt uitsluitend op verzoek bewaard en niet ongecontroleerd bij een nieuwe camera hergebruikt.
- De standaard gebruikt Energy Contrast (#1345CF, #FF4A1C, #FFD52B), meerdere onafhankelijke lagen en instelbare interactie. De volledige starttijdlijn is experimenteel, geen definitief artistiek ontwerp.
- Drie projectiemodi zijn digitale previews van één render, geen twee gevalideerde Full HD-outputs. Claim geen fysieke performance of detectienauwkeurigheid uit headless/SwiftShader- of synthetische cameracontroles.
- De fysieke mappen heten nu `2.1-dual-projection`, `2.1-projector-setup` (subpagina), `2.2-projection-masking`, `2.3-fabrics`, `2.4-light-smoke`, `2.5-soundscape-space` en `2.6-physical-integration`. Oude fout genummerde mappen zijn hernoemd; projectlinks en het testregister volgen de nieuwe paden. Historische JSON-exports blijven ongewijzigd. `physicalKey` en `storageId` blijven de oude opslagidentiteiten houden.
- Architectuur, startinstructies, uitgevoerde softwarecontroles en beperkingen staan in `FINAL-EXPERIENCE-STATUS.md`. Documenteer toekomstige versie-updates daar en in de versie-entry zonder oude onderzoeksresultaten te wijzigen.

## Final Experience V2 — demonstratieprototype

- V2 is expliciet gevraagd voor het testmoment van 4 december 2026. Dashboard-entry: `experience/v2/`. Behoud V1 en Test 01–17/fysieke voorbereidingen volledig. Bouw geen V3 of nieuwe genummerde tests zonder opdracht.
- V2 hergebruikt V1-audio, renderer, detector en triggercontinuïteit. Wijzig V1 niet voor V2-uitbreidingen; gebruik de adapters onder `experience/v2/`. Geen nieuwe externe dependencies of fysieke projectorvensters.
- V2-opslag is uitsluitend `end-experience-v2`, `end-experience-v2-measurements` en `end-v2-camera-device`. Importeer V1-configuraties zonder de V1-opslag te beschrijven en behoud de aanwezige detectieparameters/thresholds. Bewaarde named presets veranderen niet door autosave. Standaardpresets zijn beschermd; imports behouden bestaande presets.
- Vier onderdelen: Visuals, Sound, Interaction en Settings. Presetkeuze, bewaren, playback, input en trigger blijven bovenaan. Complexe parameters onder Advanced; korte labels, eenheden en numerieke feedback bij sliders.
- Standaard: V2 — Energy Never Dies, oranje met blauw en beperkt geel (#FF4A1C / #1345CF / #FFD52B), meerdere onafhankelijke lagen en een volledige 672-seconden tijdlijn op basis van de bestaande analyse. Meer velden/particles, minder dominante lijnen. Touch, hold en release hebben afzonderlijke vloeiende reacties; verander geen levenscyclus of animatiefase bij contact. Globale triggertijden schalen individuele tijden zonder ze te overschrijven.
- Nieuwe V2-detectiewaarden zijn experimenteel: 1280 × 720, maximaal 30 Hz, activatie 2,05, release 1,45, smoothing 150 ms, activatie 200 ms, release 300 ms, richtingssmoothing 250 ms en kalibratie 15 s. Afzonderlijke concentratiepoorten en release-smoothing uit. Overschrijf deze waarden nooit over geïmporteerde instellingen zonder gebruikersactie.
- Een geslaagde kalibratie wordt op expliciete workflowopdracht automatisch bewaard. Behoud de baseline bij tabwissels en runtimewijzigingen; beeldwijzigingen vereisen een zichtbare keuze tussen herkalibreren en doorgaan. Automatisch herstellen mag uitsluitend bij compatibele camera/beeldanalyse. Fysieke lichtveranderingen blijven handmatig te valideren.
- Live Plasma Energy is optioneel en gebruikt exact hetzelfde geselecteerde cameramasker, zonder overlays/centrale kern en zonder tweede detectiepass. De bron van live-particles zijn echte geselecteerde pixels. Geen camera: generatieve experience blijft werken. Presenteer synthetische shadercontroles niet als fysieke plasmabolvalidatie.
- Architectuur, bediening, uitgevoerde controles en beperkingen staan beknopt in `V2-STATUS.md`. Geen bewezen 60 FPS, muzikale synchronisatie, fysieke detectie of dual-projector-validatie claimen zonder echte metingen.

## Gedeelde camera V1/V2 — expliciete vervolgopdracht

- De gebruiker wil de werkende V2-camera één keer per lichtsituatie afstellen en vervolgens in V1 én V2 gebruiken. Hiervoor zijn beperkte camera-/profielkoppelingen in V1 expliciet toegestaan; wijzig geen V1-visuals, audio of historische resultaten.
- `experience/shared/camera-profile.mjs` bewaart het actieve profiel in `end-experience-shared-camera`, aanvankelijk uit de werkelijk opgeslagen V2-werksessie. Delen omvat beeldparameters, runtimeparameters, cirkels, camera en baseline. Bewaar individuele benoemde presets en de oude werkafstelling; visuele presetkeuze mag de gedeelde camera niet ongemerkt vervangen.
- Beide experiences gebruiken `experience/shared/camera.js`, met een gemeenschappelijke cameravoorkeur en één actieve stream-eigenaar. Starten in de andere versie stopt de eerdere stream met behoud van kalibratie. Technische tests blijven hun eigen controller gebruiken.
- Hergebruik een baseline uitsluitend als de echte camera-/beeldfingerprint overeenkomt. Bij gewijzigde verlichting eenmaal opnieuw kalibreren en delen; claim geen fysieke betrouwbaarheid op basis van softwaretests.

- V1/V2 Present gebruikt `experience/shared/presentation.mjs` en `.css`: fullscreen op de documentroot, volledige viewportvulling en een intern composited videobronvlak. Zet niet alleen de visual-stage fullscreen als de camera erbuiten staat. Behoud camerastream, kalibratie en inputmodus; teken verborgen detectiepreviews niet tijdens Present. `cover` mag de buitenrand bij afwijkende schermverhoudingen licht bijsnijden.

## Final Experience V3 — demonstratiebediening

- V3 is expliciet gevraagd op `experience/v3/`. Behoud V1/V2, onderzoeksresultaten en Research Summary. De V3-interface heeft alleen globale visuele/triggerbediening; uitsluitend Plasma Detection behoudt uitgebreide technische instellingen.
- Gebruik de werkelijk actuele V1-werksessie als beschermde `Energy Never Dies — Original`, met dezelfde V1-rendering en neutrale globale factoren. Ontbreekt de bron, vraag een JSON-import in de interface; gebruik geen verzonnen of standaardcompositie als vervanging. Een eenmaal vastgelegde Original wordt niet stilzwijgend vervangen.
- V3 bewaart afzonderlijk onder `end-experience-v3`, `end-experience-v3-measurements` en `end-v3-camera-device`. Named presets worden niet door autosave overschreven; visuele presetwissels behouden de actieve camera/baseline. V1/V2-opslag wordt alleen gelezen. De cameralease blijft gedeeld voor één actieve stream.
- Behoud de oorspronkelijke lagen, mappings, tijdlijn en triggers achterliggend. Live Plasma Energy is optioneel en gebruikt dezelfde camera-analyse; wijzigingen aan gedeelde V1/V2-modules zijn voor V3 niet toegestaan. Bediening, uitgevoerde softwarecontroles en beperkingen staan in `V3-STATUS.md`.

## Begeleide afstelling en ruimteprofielen — expliciete vervolgopdracht

- De gebruiker vroeg de begeleide afstelling als vaste tweede methode naast de huidige cameramethode in V1, V2 en V3. Gedeelde code staat in `experience/shared/` (`calibration-session.mjs`, `calibration-guide.mjs`/`.css`, `room-profiles.mjs`); V1/V2/V3 sluiten enkel aan, zonder wijzigingen aan visuals, audio of detectorberekening.
- Ruimteprofielen (afstelling per ruimte/belichting) staan in één gedeelde bibliotheek `end-experience-room-profiles`. Kopieer bestaande cameraprofielen, verwijder of overschrijf geen originele V2/V3-profielen. Laden blijft ongedaan te maken.
- Een voorstel wordt pas actief na een aparte controle en de keuze van de gebruiker. Claim geen fysieke betrouwbaarheid op basis van softwaretests. Details in `V3-STATUS.md`.

