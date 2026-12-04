# Energy Never Dies — V2

Demonstratieprototype voor vrijdag 4 december 2026. **[Open V2](http://127.0.0.1:5500/experience/v2/)** of kies V2 onder Final Experience — versies. V1 en alle technische tests blijven beschikbaar. Dit is geen fysiek gevalideerde eindinstallatie.

## Meteen starten

1. Open V2, wacht op Breath en druk **Play**. De standaardexperience heet **V2 — Energy Never Dies** en bevat de volledige tijdlijn van 672 seconden. Extra transientanalyse draait op de achtergrond.
2. Gebruik **Manual** met de knop, muis op het beeld of spatie om aanraken, vasthouden en loslaten te vergelijken. Automatic Simulation gebruikt de audioklok. Live Plasma Detection vraagt een gestarte camera en een bruikbare kalibratie.
3. **Present** toont alleen het beeld. Escape keert terug. Als native fullscreen geweigerd wordt, bedekt Present de browserinhoud; de browserbalk kan dan zichtbaar blijven. Loop blijft werken als die ingeschakeld is.

## Bediening en bewaren

- **Visuals:** lagen, kleuren, type, opacity, intensiteit, grootte, snelheid, dichtheid en blend mode. Sleep de lagen of gebruik ↑/↓; toevoegen, solo, dupliceren en verwijderen zijn beschikbaar. Overige parameters staan onder Advanced.
- **Sound:** globale audio-invloed, ritmische gevoeligheid, audiokoppelingen per laag en de volledige bewerkbare tijdlijn. Elke mapping behoudt eigen gain, smoothing, attack, release en threshold.
- **Interaction:** triggerreacties en camera. De globale attack-/release-sliders schalen individuele tijden tijdens de verwerking; ze overschrijven de afzonderlijke reacties niet. Energy Injection combineert een snelle toevoeging, blijvende bewegende energie en verspreiding/kleurtransformatie bij loslaten. De zeven triggerpresets blijven beschikbaar.
- **Settings:** kwaliteit, FPS-limiet, drie digitale projectiemodi, performance, import/export en specifieke presets onder Advanced.

De bovenste selector laadt een preset onmiddellijk. **Opslaan** werkt uitsluitend de geselecteerde gebruikerspreset bij. **Opslaan als nieuw** vraagt alleen een naam. Automatische opslag bewaart de werksessie, maar wijzigt geen bewust opgeslagen preset. Naam, wijzigingsstatus en laatste bewaartijd staan bovenaan. Standaardpresets zijn beschermd.

Volledige presets bewaren lagen, kleuren, volgorde, mappings, keyframes, triggers, kwaliteit, projectiemodus en detectie-instellingen. Bij normaal laden blijft het actieve cameraprofiel met zijn kalibratie behouden. Alleen **Ook cameraprofiel laden** onder Settings → Advanced laadt dat profiel mee; de detectie controleert daarna de compatibiliteit. Import van een volledige V1-configuratie behoudt de werkelijk aanwezige detectiewaarden en baseline. Import voegt presets toe zonder bestaande presets stilzwijgend te vervangen. Vorige werksessie, expliciet laatst werkende configuratie, hernoemen, dupliceren, verwijderen en JSON-import/export staan onder Advanced. Exporteer belangrijke keuzes als extra back-up.

## Visuele basis en hergebruik

V2 hergebruikt de V1-WebGL/layer-renderer, audioklok, Test 08-analyse, transientworker, interactiemanager, detector en de recente workflow voor kalibratie en triggercontinuïteit. V2 heeft eigen UI-, model-, opslag- en modulatie-adapters. De detector/cameracontroller zijn alleen gekopieerd waar de afzonderlijke opslag en live-pixeluitvoer dat vereisen. V1-bestanden zijn niet aangepast.

De standaard gebruikt zes lagen: Warmteveld, Vloeibare energie, Vrije energie, Organische transformatie, Elektrische details en Bezoekersenergie. Oranje **#FF4A1C** vormt de basis, met blauw **#1345CF** en beperkt geel **#FFD52B**. Velden, particles en hun sporen krijgen meer ruimte; elektrische lijnen verschijnen vooral op ritmische impulsen of contact. De transformatielaag verschijnt en verdwijnt zelfstandig. De particlefunctie uit de bestaande shader gebruikt in V2 maximaal 64 in plaats van 36 elementen; dit is geen nieuwe engine.

`breath-profile.mjs` bevat werkelijk berekende gemiddelden uit de bestaande JSON in tijdvensters, met extra punten tussen 8:00 en 8:48. Die passage bevat in de bron 50 peaks en 18 onsets. Deze bronlabels zijn geen nieuw gevalideerde beatdetectie. Keyframes en aanvullende transientkoppelingen sturen de evolutie; kleurverloop en compositie blijven ontwerpkeuzes. Het einde sluit visueel aan op het begin voor Loop.

Alternatieven: **V2 — Thermal Fields** en **V2 — Live Plasma Fusion**. Alle instellingen blijven bewerkbaar.

## Optioneel: Live Plasma Energy

Voeg de laag toe onder Visuals of laad Live Plasma Fusion. De laag gebruikt het bestaande geselecteerde pixelmasker uit dezelfde camera-analyse; de centrale kern, cirkels en overlays worden niet meegestuurd. Mogelijkheden: echte kleuren, geïsoleerde stralen, energiepalet en particles waarvan de bronpunten uit de geselecteerde pixels komen. Grootte, positie, spreiding, vervorming, glow, trails, audio en triggers blijven instelbaar. Alleen tijdens aanraking kan de laag geleidelijk laten verschijnen en na loslaten uitdoven.

Opeenvolgende beelden worden geïnterpoleerd; bronpunten bewegen vloeiender en de bestaande trailbuffers blijven behouden. Zonder nieuw bruikbaar camerabeeld wordt de optionele laag overgeslagen en spelen de generatieve visuals en soundscape verder. Geen tweede camera of tweede detectiepass. Een live mask kan nog reflecties of handen bevatten die aan de gekozen filters voldoen.

## Camera en kalibratie

Nieuw V2-profiel, **experimentele startwaarden**:

| Instelling | Waarde |
| --- | --- |
| Methode / camera | Brightness / 1280 × 720 |
| Gevraagde analysefrequentie | maximaal 30 Hz, begrensd door nieuwe frames |
| Activatie / loslaatdrempel | 2,05 / 1,45 |
| Smoothing | 150 ms |
| Activatie / loslaattijd | 200 / 300 ms |
| Richtingssmoothing | 250 ms |
| Kalibratie | 15 seconden |
| Afzonderlijke poorten / release-smoothing | Uit |

Een nieuw profiel gebruikt de bestaande softwaredefault 220 voor helderheid. Bij V1-import wordt de aanwezige werkelijke threshold overgenomen. De visuele attack van 180 ms en release van 1600 ms staan los van de detectietimers.

Kalibratie wordt na succes automatisch bewaard. Herstellen, automatisch herstel, verwijderen en eigen duur blijven beschikbaar. Tab-/vensterwissels en runtimeparameters verwijderen de baseline niet. Bij gewijzigde camera, resolutie, selectie, pixelthreshold of exposure blijft de vorige baseline bewaard en kies je opnieuw kalibreren of expliciet doorgaan. Gewijzigde fysieke verlichting moet je zelf signaleren en opnieuw controleren. De oorspronkelijke stabiele Test 05-parameters blijven een expliciete fallback.

Opslag: `end-experience-v2`, `end-experience-v2-measurements` en `end-v2-camera-device`. V1-opslag wordt niet beschreven.

## Werkelijk uitgevoerd en nog controleren

- Node-controles: presets, bescherming tegen overschrijven, autosave, opnieuw laden, V1-import, volledige tijdlijn, touch/hold/release, niet-destructieve globale timing en live-pixels zonder kern/omgeving.
- Bestaande detectie-/triggercontroles hergebruikt; de kalibratie-/schedulercontrole ook tegen de V2-adapter uitgevoerd met gesimuleerde camera en opslag.
- Korte browsercontrole in apart tijdelijk Chrome-profiel: automatische asset-/transientlading, Play, zoeken naar 8:10, vier panelen, handmatig contact en presetopslag. V1-opslagsentinel bleef intact.
- WebGL/SwiftShader: zes gecombineerde lagen, drie projectiemodi, de vier live-plasmamodi met synthetische pixels en een Full HD-render zonder geregistreerde JavaScript- of GL-fouten.
- Present-fallback en Escape gecontroleerd. Native fullscreen werd headless niet toegekend; controleer dit in gewone Chrome. Technische registraties staan in `experience/v2/checks/`. Alle V1-bestanden bleven volgens SHA-256 ongewijzigd.

Geen fysieke camera-, projector- of input-to-screenmetingen uitgevoerd. De volledige 11:12 is in deze ronde niet integraal afgespeeld. Headless software-rendering bewijst geen 60 FPS op de MacBook. Morgen controleren: volledige playback/Loop, Full HD met camera, echte éénvingercontacten en langdurig vasthouden, betrouwbaarheid na herkalibratie, zichtbaar verschil tussen touch/hold/release, ritmische passage 8:00–8:48, Live Plasma Energy en de kleuren op de echte doeken. Gebruik zo nodig Medium; Manual blijft de directe fallback. Fysieke veiligheid en projectoropstelling worden afzonderlijk gevalideerd.

## Optionele preset — Energy Never Dies Refined

**Correctie van de gebruiker:** de recent gemelde heldere stille passages, beperkte adem-/windinvloed, voornamelijk rode hold en lange release waren observaties van **V1**, niet V2. Deze worden daarom niet als V2-testresultaten beschouwd. V2 heeft al extra particles, vervorming, elektrische details en een afzonderlijke release. Visuele problemen in V2 zijn hiermee nog niet bevestigd.

De oorspronkelijke V2-standaard en bestaande presets blijven behouden. De nuttige aanvullende instellingen staan uitsluitend in de nieuwe volledige, beschermde preset **V2 — Energy Never Dies Refined**. Kies deze bovenaan; laden behoudt standaard je actieve camera-instellingen en kalibratie. Gebruik Opslaan als nieuw voor een eigen variant. Refined wordt niet automatisch geladen en overschrijft geen bestaande preset.

### Wat Refined aanvullend doet

- **Sound → Audio-reactieve helderheid:** minimale/maximale helderheid, invloed op helderheid, gevoeligheid en reactiesnelheid. De factor vermenigvuldigt de laagkleur bij het samenvoegen, ná de trailberekening. Ook oude lichtsporen worden daardoor donkerder bij stilte; een hoge basisintensiteit omzeilt de regeling niet. Bestaande individuele audiokoppelingen blijven actief.
- De referentie komt uit de echte 13.441 analyseframes: amplitude-p95 **0,309344**, maximum **0,351398**. De regeling verwacht dus geen amplitude die vanzelf tot 1 loopt. Refined begint met minimum **0,015**, maximum **1,35**, invloed **1**, gevoeligheid **1** en reactiesnelheid **180 ms**. Advanced bevat referentie, stiltegrens en contrastcurve (standaard **2,4**). Minimum 0 maakt volledige stilte zwart. Afspeelvolume beïnvloedt deze analysewaarden niet.
- **Audio-invloed op bezoekersenergie:** standaard **0,1**. Bij 0 blijft de interactieve energie onafhankelijk van de audiohelderheid zichtbaar; bij 1 volgt ze dezelfde regeling als de overige lagen.
- **Ademende beweging & stroming:** optionele, langzaam gesmoothde koppelingen van amplitude/mid naar grootte en spreiding, en treble/spectral flux naar stroming, richting, turbulentie, vervorming en snelheid. Zwakke banden worden op hun eigen werkelijke p95-bereik geschaald. Dit zijn experimentele bewegingsproxies, **geen herkenning van ademhaling of wind**. Er zijn geen passages automatisch benoemd; de bestaande tijdlijn en keyframes blijven beschikbaar voor gerichte passages.
- **Energy Injection in Refined:** meer bewegende particles, extra blauwe energieclusters, groei, vervorming en elektrische details tijdens contact. Geen nieuwe kleurtrigger die de hele compositie rood maakt. De extra veldlaag gebruikt de bestaande shader en buffers, heeft geen eigen trails en wordt bij opacity 0 niet gerenderd.
- **Visuele attack 150 ms / release 750 ms:** alleen voor de nieuwe preset. In de oude envelope stapelen een aflopende doelwaarde en een releasefilter zich op. De Refined-hold gebruikt één effectieve uitdoofcurve; release-effecten bouwen kort op en verdwijnen begrensd. De globale uitdooftijd correspondeert bij de nieuwe standaard ongeveer met 95% afbouw van interactieve helderheid. De factor wordt ook na trails toegepast, zodat die geen lange restgloed afdwingen. Aangepaste individuele instellingen blijven bewaard; bestaande presets behouden hun eerdere envelope. Fysieke detectietimers zijn niet gewijzigd.

### Korte controles

- 360 gesimuleerde frames van de oorspronkelijke V2-standaard vergeleken met de eerdere modulatie: identieke laagwaarden, animatiefase en touch/hold/release; helderheidsfactor 1. Dit bewijst gedragsbehoud in de software, geen visuele beoordeling op projectiedoeken.
- De bestaande opslag-/importcontrole aangevuld: Refined laadt zonder benoemde presets, threshold of kalibratie te vervangen.
- Bij de nieuwe instellingen levert amplitude 0 met minimum 0 een factor 0 op; amplitude 0,0914 ongeveer **0,087**, amplitude 0,3093 **1,35**. Dit zijn berekende softwarefactoren, geen fysieke lichtmetingen.
- Gesimuleerde hold blijft bij stilte zichtbaar en bewegend. Na 750 ms release is meer dan 94% van de interactieve helderheid afgebouwd. Shader-/buffercontinuïteit gecontroleerd met de bestaande WebGL-testdubbel. V1, V2-detectie en cameracontroller zijn volgens SHA-256 ongewijzigd.
- Geen uitgebreide nieuwe browser- of fysieke tests uitgevoerd. Vergelijk eerst de oorspronkelijke V2 met Refined voordat je beslist welke instellingen beter werken. Beoordeel daarna stille/luide passages, ademende beweging, stroming en korte/lange aanrakingen. Er zijn geen nieuwe onderzoeksconclusies ingevuld.

## Gerichte update — V1-compatibiliteit, live plasma en cameraprofielen

### Gevonden verschillen

V2 had een aangepaste particle-shader: 64 in plaats van 36 particles en een andere normalisatie van de dichtheid. Bovendien kon V2 globale triggertijden schalen en gebruikte de optionele webcamlaag een ander beeldmasker dan V1. Alleen dezelfde laagparameters importeren garandeerde daardoor nog geen gelijk beeld.

V1-import activeert nu expliciete **V1-compatibiliteit**: de ongewijzigde V1-renderer, V1-modulatie/envelopes en het oorspronkelijke V1-webcamfilter worden hergebruikt. Lagen, volgorde, visualtypes, kleuren, numerieke waarden, blends, mappings, keyframes, triggers, kwaliteit en projectiemodus blijven behouden. Nieuwe helderheids-/bewegingsmodulaties staan bij import uit. De bestaande V2-standaard en Refined blijven beschikbaar. Voor eerder geïmporteerde V2-bestanden waarvan de afkomst niet bekend is, kun je onder Settings **V1-weergave behouden** inschakelen; er worden geen presets automatisch gemigreerd of overschreven.

Importeer de volledige V1-export onder Settings → Advanced en laad daarna eventueel je favoriete benoemde preset uit die export. Ook een afzonderlijk experience-preset met `payload` wordt ondersteund. Schakel V1-weergave alleen bewust uit als je V2-rendering of de nieuwe live-plasmamodi wilt gebruiken. Een rendererwissel gebeurt uitsluitend bij die expliciete preset-/compatibiliteitswissel, niet bij touch/hold/release.

De detectie gebruikt in beide versies dezelfde `V1Detector`, pixelanalyse en concentratieberekening. Wel verschilden de software-startwaarden: V1 begon met activatie/release 1,95/1,65, smoothing 180 ms en tijden 300/200 ms; V2 met 2,05/1,45, 150 ms en 200/300 ms, plus een voorgestelde 720p-camera en maximaal 30 Hz. **Dit zijn codedefaults, niet de persoonlijk opgeslagen werkende waarden.** Het uitlezen van de echte Chrome-opslag liep in deze ronde vast op time-outs. De nieuwe importdialoog leest de werkelijk aanwezige V1-records lokaal en toont hun waarden naast de huidige V2-waarden; er zijn geen ontbrekende waarden verzonnen.

### Live Plasma Energy

Nieuwe live-lagen en Live Plasma Fusion starten subtieler: opacity 0,30, intensiteit 0,70, glow 0,18, trails 0,72 en vervorming 0,12. Het energiepalet blijft aanpasbaar. De subtiele stijl begrenst opgetelde particle-energie, verlaagt de vervorming en laat particles slechts kort rond hun echte bronpunt bewegen. De bronpunten komen nu uit vaste beeldvakken, telkens op een werkelijk geselecteerde lichtpixel; dat beperkt grote sprongen wanneer de pixelverdeling verandert. Beeld- en bronpuntinterpolatie blijven actief.

Bestaande opgeslagen laagwaarden worden niet overschreven. Gebruik bij een bestaande live-laag de knop **Subtiele live-instelling** om bewust de nieuwe instelling toe te passen. De vier live-modi blijven beschikbaar. Nieuwe subtiele lagen staan standaard op **Alleen tijdens aanraking** en kunnen via de bestaande release-instellingen terugvloeien. Zonder bruikbaar camerabeeld blijft de generatieve experience functioneren. In V1-compatibiliteit blijft de oorspronkelijke webcamweergave gelden; schakel voor V2-live-modi de V1-weergave uit.

### Kortere cameraworkflow

Onder Interaction staan nu **Camera starten**, **Kalibreren**, **Bewaarde kalibratie herstellen**, **Cameraprofiel opslaan/laden**, **V1-cameraprofiel importeren** en **Begeleide controle**.

- Bewaar meerdere benoemde profielen per locatie/lichtsituatie. Elk nieuw profiel bewaart alle detectieparameters, beide cirkels, aanwezige baseline/fingerprint, bekende camera-identiteit, beschikbare camera-instellingen en bekende werkelijke bronresolutie. Profielen worden als nieuwe records in de bestaande V2-opslag toegevoegd.
- V1-import biedt de huidige V1-instellingen en opgeslagen V1-experience-/kalibratieprofielen uit dezelfde browser/oorsprong aan. Je kunt ook een V1-JSON kiezen. Alleen het cameraprofiel wordt geladen; visuals, tijdlijn en animatiefase blijven behouden. V1-opslag wordt uitsluitend gelezen.
- Bij laden worden de gekozen camera en beschikbare instellingen toegepast. De baseline wordt pas met de actieve camera en werkelijke beeldanalyse vergeleken. Een afwijkend of oud profiel geeft een waarschuwing en vereist herkalibratie of expliciet doorgaan. Zonder bruikbare baseline blijft kalibreren nodig. Een technisch passende baseline is geen bewijs dat fysieke verlichting onveranderd is.
- **Eenvoudig bijstellen** biedt Gevoeligheid, Stabiliteit en Reactiesnelheid als relatieve voorstellen. Gevoeligheid schaalt activatie/release en eventuele expliciete concentratiepoorten samen; stabiliteit schaalt smoothing; reactiesnelheid schaalt de twee timers. De actuele en voorgestelde waarden staan erbij. Sliders alleen veranderen niets: gebruik **Voorstel toepassen**. **Bijstelling ongedaan maken** herstelt de laatst toegepaste runtimewaarden. Alle technische instellingen blijven onder Advanced.
- De optionele begeleide controle hergebruikt Training, handmatige spatiemarkeringen, Stop, Bereken voorstel en een afzonderlijke Validatie. Voorstellen gebruiken alleen passende meetpunten uit de laatste sessie en worden nooit vanzelf toegepast. Een voorstel waarvan camera-instellingen, baseline of detectorparameters intussen veranderden, wordt geweigerd.

Tab-/vensterwissels en runtimewijzigingen behouden de bestaande kalibratieworkflow. Een andere lichtsituatie kun je direct opnieuw kalibreren en onder een nieuwe profielnaam bewaren.

### Gerichte controles

De bestaande softwarecontroles zijn hergebruikt en gericht aangevuld: V1-import met aangepaste parameters en exacte modulatie-framepariteit; meerdere profielrecords zonder overschrijven; behoud van baselinegegevens; omkeerbare voorstellen; profielherstel na camerastart; huidige kalender-/schedulerworkflow met een gesimuleerde camera; shader-/trailbuffercontinuïteit met de bestaande WebGL-testdubbel; syntax en relevante HTML-id’s. V1-bestanden zijn volgens SHA-256 ongewijzigd. Geen uitgebreide browser- of fysieke tests uitgevoerd. Persoonlijke opgeslagen waarden konden niet onafhankelijk via de browser worden bevestigd; visuele verbetering en fysieke detectienauwkeurigheid moeten nog met echte input beoordeeld worden.

## Eén cameraconfiguratie voor V1 en V2

Op verzoek is de camera-afstelling nu gedeeld. De detectorberekening was al gelijk; aparte werkprofielen, cameravoorkeuren, resolutie-instellingen en eventueel twee gelijktijdige streams konden de werking tussen versies verschillend maken. V1 ondersteunt nu ook dezelfde vastgelegde bronresolutie als V2. Deze beperkte V1-camera-aanpassing vervangt de eerdere afspraak om V1 volledig ongewijzigd te houden; visuals, audio en onderzoeksresultaten zijn niet aangepast.

Bij de eerste opening wordt het werkelijk opgeslagen huidige V2-profiel als uitgangspunt genomen. Beide versies gebruiken daarna hetzelfde actieve profiel in `end-experience-shared-camera`: thresholds, smoothing, timers, concentratievoorwaarden, beide cirkels, cameravoorkeur, bronresolutie en beschikbare baseline. De vroegere eigen werkconfiguratie blijft als `cameraBeforeShared` bewaard; benoemde presets worden niet overschreven.

**Gebruik:** vernieuw beide pagina's. Start de camera in de gewenste versie. Een passende opgeslagen baseline wordt hersteld; een ongeschikte baseline blijft geblokkeerd totdat je opnieuw kalibreert of expliciet doorgaat. Bij ander licht of een andere opstelling stel je één versie af en kalibreer je daar één keer; de andere versie neemt de nieuwe waarden en baseline over. Gebruik dezelfde browser, host en poort. Een gewone visuele preset laat de actieve camera-afstelling ongemoeid. Een expliciet geladen cameraprofiel wordt wel de gedeelde afstelling.

De nieuwe statusregel toont dat het profiel gedeeld is, met bronversie en tijdstip. **Gedeeld profiel herstellen** haalt het opnieuw op. Er kan maar één experience tegelijk de camera aansturen: Camera starten in V1 neemt die over van V2 en omgekeerd. De andere versie behoudt de kalibratie en blijft zonder live camera verder werken. Zo voorkomen we concurrerende camera-instellingen en onnodige dubbele analyse.

Gericht met gesimuleerde opslag/camera gecontroleerd: V2 als eerste bron; gelijke parameters en baseline in beide versies; bijwerken in beide richtingen; geen overschrijven door een verouderde tab of visuele preset; compatibiliteitsherstel; behouden presets; exclusieve camera-overname. De bestaande V1/V2-detector- en workflowcontroles slagen. Geen fysieke verbetering van vingerherkenning gemeten of gegarandeerd: de hardware moet daadwerkelijk hetzelfde beeld leveren en de lichtsituatie moet nog bij de kalibratie passen.

## Fullscreen vullen en live camera behouden

V1 en V2 gebruiken nu dezelfde presentatiemodule (`experience/shared/presentation.mjs` en `.css`). De vaste previewverhouding van 32:9 geldt niet meer in Present: de canvas vult de volledige viewport met `object-fit: cover`. Daardoor zijn er geen extra CSS-letterboxranden; op een scherm met een andere verhouding kan een klein deel van de buitenkant worden bijgesneden. Renderkwaliteit, projectiemodus en shaderbuffers blijven ongewijzigd.

Fullscreen wordt op de documentroot aangevraagd. De camerabron stond eerder buiten de fullscreen-preview en kon daardoor door de browser niet meer worden gepresenteerd. Nu blijft de bron als vrijwel onzichtbaar intern videovlak binnen de fullscreen-pagina actief; de grote webcam-preview en technische overlays verschijnen niet in het projectiebeeld. Indien de video gepauzeerd is, wordt alleen playback hervat. De camera wordt niet opnieuw gestart en de kalibratie/inputmodus veranderen niet. Onzichtbare detectiepreviews worden tijdens Present niet getekend; analyse blijft doorlopen. Escape keert terug.

Gerichte controles: native/fallback/Escape in een DOM-testdubbel; bestaande V1/V2-detectieworkflows; korte headless browsercheck met de echte stylesheets en een synthetische videostream. In beide versies lagen stage en canvas exact op 0,0 met afmetingen 1440 × 900. De videostream bleef live en leverde tijdens circa 700 ms presentatie 21 respectievelijk 22 nieuwe callbacks. Dit is geen fysieke webcam- of plasmabolmeting. Native fullscreen werd headless niet toegekend; de fallback is werkelijk gecontroleerd. Registratie: `experience/v2/checks/presentation-fill-and-camera.json`.
