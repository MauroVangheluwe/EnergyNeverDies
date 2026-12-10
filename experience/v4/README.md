# Energy Never Dies — V4 Production Edition

V4 staat los van V1–V3 en de technische tests; die blijven ongewijzigd.

## Opstarten

**Eenmalig, met internet:** open Terminal in de projectmap en voer `npm install` uit.
Daarna werkt alles zonder internet.

- Dubbelklik `Start Energy Never Dies.command` in de projectmap. Of gebruik Terminal: `npm run dev`
  en open http://127.0.0.1:5502/experience/v4/.
- Op de avond zelf: `./"Start Energy Never Dies.command" show`. Dat maakt een build en start `vite preview`,
  zonder hot reload, zodat de pagina nooit vanzelf herlaadt.
- Chrome start met een eigen profiel (`~/Library/Application Support/EnergyNeverDies-Chrome`). Camera-,
  pop-up- en vensterrechten blijven daardoor bewaard na een herstart.

Waarom Vite en niet Live Server: Live Server herlaadt de pagina bij elke bestandswijziging. De server zelf
verandert de render-FPS nauwelijks; die winst komt uit de nieuwe renderarchitectuur.

## Pagina's

| Pagina | Doel |
| --- | --- |
| `control.html` | Dashboard: projectie openen, geluid, beeld, lagen, kleuren, Human Energy, plasmabol, projectiemodus, presets, logboek |
| `output.html` | De projectie zelf (één venster over beide projectoren). Wordt geopend vanuit het dashboard |
| `lab.html` | Detection Lab: camera-instellingen, ROI, methodes M0–M5 naast elkaar, spatie-markering, ROI-clips, CSV |
| `projection-test.html` | Schermen detecteren, één venster over beide projectoren, modi en spiegeling per projector |

## Detection Lab — werkwijze op locatie

1. Installeer Dell Display and Peripheral Manager en zet uit: AI-auto-framing, HDR, auto-lichtcorrectie,
   autofocus en automatische witbalans.
2. Start de camera in het lab. Kijk onder *Camera-instellingen* wat Chrome werkelijk laat instellen en
   exporteer de capabilities-JSON als bewijs.
3. Zet de belichting zo laag dat de stralen net niet oversturen ("overbelicht" moet bij aanraking onder ~5% blijven).
4. Sleep de cirkel op de bol, scroll voor de straal en Shift + scroll voor de centrale uitsluiting. Kalibreer zonder aanraking.
5. Houd de spatiebalk ingedrukt zolang je écht aanraakt. Elke kaart telt herkende aanrakingen, vals alarm en
   reactietijd.
6. Neem per lichtsituatie een ROI-clip op (alleen de bol, de rest zwart) en exporteer de CSV.
   Clips kun je later opnieuw inladen om de methodes op identieke beelden te vergelijken.

Testscenario's: daglicht, schemering, donker, projectoren aan, uplighters, personen achter de bol, witte en
donkere kleding, hand dichtbij zonder aanraking, korte en lange aanraking, meerdere aanrakingen.

## Hoe de V4-visualisatie werkt

- **Eén renderer, drie passes per frame**, ongeacht het aantal projectoren: (1) vonken met lichtsporen op halve resolutie, (2) de volledige scène in één shader (achtergrondveld, stroming, elektriciteit, vonken, Human Energy), (3) per projector enkel kopiëren, spiegelen of draaien. V1–V3 deden per laag 3 à 4 volle schermpasses en stuurden het beeld via `captureStream()` naar een tweede venster.
- **Interne resolutie** (Kwaliteit Hoog / Normaal / Licht = 100 / 75 / 50% van Full HD per projector) is de belangrijkste performanceknop.
- **Audio** wordt gestreamd met één `<audio>`-element in plaats van volledig gedecodeerd (V1–V3: ±0,4–0,65 GB). De visuals volgen de vooraf berekende analyse `analysis/breath-v4.json` (kenmerken per 50 ms, onsets, acht passages).
- **Mapping:** subbass → het veld zwelt op · bass → korte pulsatie · middentonen → stroming · onsets → vonken lichten op (max. 3 per seconde) · onsetdichtheid → aantal vonken en turbulentie · luidheid → globale helderheid (zwak, met begrensde snelheid) · passage → kleurtemperatuur, laagbalans en snelheid, met overgangen van 14 s.
- **Human Energy:** aanraking → wit licht en draaiende vervorming rond het contactpunt, de oranje stroming kleurt wit, vonken worden aangetrokken. Sterker naarmate het contact langer duurt (tot ~4 s); dooft uit na loslaten (instelbaar, standaard 5 s).
- **Detectie** gebruikt dezelfde worker en cirkel als het Detection Lab, kalibreert automatisch bij de start en telt pas mee na een geslaagde kalibratie. Zonder camera loopt alles gewoon verder.
- **Waakhonden:** de audio herstart als ze onverwacht stopt; het dashboard opent de projectie opnieuw als ze gesloten wordt en herlaadt ze als ze 8 s niet reageert.
- **Logboek:** aanrakingen (tijdstip, duur, bron), beelden/s per minuut, camerastatus, kalibraties, fouten. Export als CSV of JSON vanuit het dashboard.

## Bestanden

- `detection/features.mjs`: beeldkenmerken (puur rekenwerk)
- `detection/methods.mjs`: beslislogica, adaptieve baseline en hysterese. M0 gebruikt de ongewijzigde Test 05-detector.
- `detection/worker.mjs`: alle analyse buiten de hoofdthread
- `camera-controls.mjs`: toont enkel de camera-instellingen die Chrome rapporteert
- `output-layout.mjs`: projectiemodi en spiegeling per output (gedeeld door projectietest, dashboard en output)
- `engine/renderer.mjs`, `engine/shaders.mjs`: de renderer en de shaders
- `engine/breath.mjs`: inlezen van de analyse, passages en overgangen
- `engine/human.mjs`: Human Energy-envelope
- `engine/detection-client.mjs`: camera en detectie in de output
- `engine/settings.mjs`, `engine/log.mjs`: instellingen, presets en logboek
- `analysis/build_breath_v4.py`: maakt `breath-v4.json` opnieuw aan uit het mp3-bestand
- `analysis/`: Python-analyse van Breath (`analyze_breath.py`) en de resultaten (`breath-analysis.json`)
- `presets/demo02.json`: export van preset Demo2 (kleurreferentie)

## Wat getest is en wat niet

- Getest: headless Chrome met een gesimuleerde camera. De pagina's laden zonder fouten, de analyse loopt
  aan ±15 Hz met ~2 ms per frame in de worker, en de projectiemodi en spiegeling renderen correct.
- Getest: een synthetische simulatie van de detectielogica (gegenereerde stralen, lichtwissels).
  Dat is **geen** bewijs van betrouwbaarheid met de echte bol.
- Getest: headless Chrome met software-rendering (geen GPU). Dashboard en projectie praten met elkaar, de
  instellingen worden toegepast, zoeken in Breath, test-aanraking en logboek werken, en de build slaagt.
  De gemeten 20–28 beelden/s komen van software-rendering en zeggen **niets** over de MacBook-GPU.
- Nog niet getest: echte FPS op de M2 Pro, de echte Dell WB7022 en plasmabol, licht op Transfo, de
  Optoma-projectoren, het overspannen van twee schermen met één venster, en een duurtest van 5 uur.
  Ook de artistieke afstelling van de visuals moet nog met jouw ogen op de doeken gebeuren.
