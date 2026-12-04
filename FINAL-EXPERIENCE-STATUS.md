# Energy Never Dies — V1

V1 is het eerste geïntegreerde prototype, geen Test 18 en geen fysiek gevalideerde eindinstallatie. Open **Final Experience — versies → V1** op het dashboard, of `http://127.0.0.1:5500/experience/v1/`.

## Meteen gebruiken

1. Wacht tot Breath en de analyse geladen zijn en druk op **Play**. De extra transientanalyse draait in een worker; de originele analyse blijft beschikbaar.
2. Begin met de standaardcompositie. Full HD is de voorlopige standaard, met een doel van 60 FPS. Kies Medium of Low als de praktijkperformance tegenvalt.
3. Kies **Manual** en houd de knop, muis op het beeld of spatie ingedrukt. Tekstvelden gebruiken spatie gewoon als tekst. Vergelijk daarna de zeven triggerpresets onder Experience of Trigger Editor.
4. Bewerk lagen, kleuren, mappings en keyframes via de tabs. Bewaar interessante combinaties onder Presets en exporteer een V1-JSON.
5. Voor echte detectie: open Plasma Detection, start de camera, positioneer beide cirkels en kalibreer zonder aanraking (standaard 15 seconden). Een geslaagde kalibratie wordt automatisch bewaard. Kies daarna Live Plasma Detection en controleer bekende aanrakingen. Een passend opgeslagen profiel kan handmatig, of met de optionele automatische herstelinstelling, opnieuw gebruikt worden.

Het bestaande Technical Tests-dashboard, alle 17 afgeronde digitale tests en de fysieke voorbereidingen blijven beschikbaar. V1 heeft geen automatisch ingevulde onderzoeksresultaten.

## Architectuur en hergebruik

| Onderdeel | Implementatie |
| --- | --- |
| Centrale bediening en compacte editors | `experience/v1/app.js`, `index.html`, `v1.css` |
| Configuratieschema en startcompositie | `model.mjs` |
| Centrale audioklok en passage-loops | `audio.js`, met bestaande ExperienceAudio en AudioPlayer |
| Referentieanalyse | Ongewijzigde Test 08-JSON, sampleAnalysis/eventsBetween en realtime AudioFeatureAnalyzer |
| Aanvullende transientwaarden | `transients-worker.mjs`; geen vervanging van de referentieanalyse |
| Audio-/triggermodulatie per laag | `modulation.mjs`, `trigger.mjs` |
| Handmatige, automatische en live input | `interaction.mjs` |
| Tijdlijn en interpolatie | `timeline.mjs` |
| Paletten en kleurinterpolatie | `colors.mjs` |
| Rendering, compositing en projectiepreview | `renderer.js`, als uitbreiding van de Test 17 LayerRenderer |
| Cameracapture | Bestaande `tests/camera.js` |
| Plasmadetectie en kalibratie | `detection.js`, met ongewijzigde Test 05-detector en beeldanalyse |
| Performance | Bestaande FrameMetrics, korte benchmark en expliciete fouten-/visibilityregistratie |
| Presets en lokale opslag | `storage.mjs` |

Er zijn geen nieuwe externe dependencies of CDN's. De oorspronkelijke Canvas- en WebGL-tests zijn niet inhoudelijk aangepast. Rendering gebruikt één WebGL-context met hergebruikte buffers. Glow gebruikt een kleine nabewerking; trails bewaren alleen voor relevante actieve lagen een eigen texture. Verborgen lagen worden overgeslagen en ongebruikte trailtextures vrijgegeven.

## Visuele basis

De standaard heeft zes verschillende functies: Ambient Energy, Organic Energy, Moving Energy, Electric Energy, Energy Transformation en Human Energy. De laatste laag begint onzichtbaar en kan lokaal ontstaan door interactie. De soundscape blijft de primaire bron. De V1-startcompositie is een proefontwerp, geen goedgekeurde art direction.

De bestaande zes WebGL-visuals, velden, particles, gloed en optionele live plasmabeelden zijn beschikbaar. Lagen kunnen toegevoegd, gedupliceerd, verwijderd, versleept, verborgen en solo bekeken worden. Per type worden relevante instellingen getoond. De editor heeft geen vaste laaglimiet; meer lagen geven een performancewaarschuwing. Controleer de werkelijke prestaties voordat je een zware combinatie gebruikt.

Normal, Additive, Screen en Lighten worden echt gecombineerd. Gematigde standaard-opacity, Screen en een zachte eindcompressie beperken overbelichting; hoge additive waarden kunnen nog steeds kleuren laten verzadigen.

Het standaardpalet is Energy Contrast: **#1345CF, #FF4A1C, #FFD52B**. Alle kleuren, paletten, gradients en tijdelijke interactiekleuren blijven aanpasbaar.

## Audio, ritme en tijdlijn

Eén AudioContext-klok stuurt playback, analyse, keyframes en automatische simulatie. De camera gebruikt een eigen begrensde analysescheduler, omdat detectie ook bij gepauzeerde audio moet blijven werken. Dit is geen tweede experience-tijdlijn.

De originele analyse heeft zeven waarden en wordt standaard vooraf geladen. Realtime blijft beschikbaar. Iedere laag heeft eigen gain, threshold, invert, min/max, smoothing en attack/release. Mappingwaarden worden bij de basis- of tijdlijnwaarde opgeteld. Een opacitybasis van 0 maakt het mogelijk een laag uitsluitend via audio zichtbaar te maken. Peaks en onsets gebruiken nieuwe events; seek reset de cursor en speelt geen overgeslagen gebeurtenissen af.

De ongewijzigde referentie bevat tussen **8:00 en 8:48** 960 punten, 50 peak-events en 18 onset-events. Dit staat rechtstreeks berekend in `experience/v1/audio-reference-report.json`; dit zijn geen gevalideerde beats.

V1 berekent daarnaast in een worker ongesmoothde bandveranderingen en spectral flux op 25 ms-intervallen, FFT 2048. Gain, threshold en cooldown bepalen een aparte rhythm-envelope voor elektrische details. Dit is **transientgevoelige analyse**, geen bewezen drumdetectie. Het origineel blijft intact. De fijnere ritmische werking moet auditief en visueel beoordeeld worden.

De volledige tijdlijn duurt 672 seconden. De starttijdlijn gebruikt gemeten audioverhoudingen per venster voor onafhankelijke opacitytracks. Kleurverloop en de compositiekeuzes blijven experimenteel. Keyframes zijn per laag en parameter te bewerken, verslepen, toevoegen en verwijderen. Numerieke waarden en kleuren interpoleren vloeiend. De start- en eindwaarden sluiten aan voor de standaardloop; eigen keyframes kunnen alsnog een sprong veroorzaken. Passage-loops gebruiken dezelfde grenzen voor het hoorbare en het analysepad.

## Detectie en bezoekersinteractie

De stabiele Test 05-methode is daadwerkelijk aangesloten: twee overlappende sectorverdelingen, onafhankelijk verstelbare uitsluitingscirkel, helderheid als ondersteuning, dezelfde normalisatie, minimale standaardafwijkingen, concentratiepoorten, smoothing, hysterese en timers. De oorspronkelijke detector en analysebestanden zijn ongewijzigd.

Startparameters: 220, gevoeligheid als referentie 90, activatie 1,95, release 1,65, smoothing 180 ms, activatieduur 300 ms, releaseduur 200 ms en kalibratie 15 s. De drempels zijn onafhankelijk; gevoeligheid overschrijft ze niet. Dit zijn eerdere startinstellingen, geen universele optimumwaarden. Er is bewust geen onbewezen adaptieve baseline toegevoegd.

Cirkels, camera of detectie-instellingen wijzigen vereist herkalibratie. Opgeslagen baselines worden uitsluitend op expliciete keuze gebruikt en alleen bij dezelfde camera, resolutie, selectie en helderheidsdrempel. Camera-uitval of een ongeldig signaal veroorzaakt geen actieve live trigger; audio en visuals blijven doorgaan. Dezelfde camera kan opnieuw gestart worden, gevolgd door kalibratie.

De interface toont detectiescore, concentratie, helderheid, richting, cameraresolutie, gerapporteerde camera-FPS en ontvangen videoframes/s wanneer de browser die kan meten. Analyse loopt maximaal ongeveer 10 Hz op maximaal 640 pixels breed. De grafiek toont de echte score en drempels. Indicatieve signaalsterkte is geen gekalibreerde detectiekans; richting is een schatting uit de energiestralen en niet automatisch de exacte vingerpositie. Bij ontbrekende richting blijft binaire interactie beschikbaar.

De begeleide meting scheidt training en validatie. Werkelijke aanrakingen worden handmatig gemarkeerd. Meetgegevens worden apart lokaal bewaard en zijn als JSON te exporteren. Accuracy, precision en recall zijn per geldig analysemoment. Gemiste/extra contacten en reactietijden worden indicatief via eventmatching berekend, niet als fysieke schermlatentie. Een drempelvoorstel gebruikt uitsluitend trainingspunten met voldoende scheiding; toepassing gebeurt pas via Voorstel accepteren. Daarna is een aparte validatiemeting nodig.

Manual, Automatic Simulation en Live Plasma Detection gebruiken één inputmanager. Lang vasthouden is één contact. Reacties kunnen per laag touch, hold, move of release volgen, met eigen hoeveelheid, grenzen, attack, hold, decay, release en smoothing. Zeven triggerpresets verschillen in doelparameters; de standaard combineert Energy Injection met lokale vervorming van bestaande energie. Handmatige wijzigingen worden als Handmatig aangegeven.

De optionele webcamlaag gebruikt echte beeldpixels, masking, zachte brightness filtering, aanpasbare randzachtheid, optionele centrale uitsluiting, kleur, glow, trails en vervorming. De filterdrempel staat los van de detectiedrempel. Er worden geen camerabeelden automatisch opgeslagen. De beeldtexture wordt op het analysetempo vernieuwd; deze optionele laag vraagt nog verdere beoordeling op vloeiendheid en achtergrondverwijdering.

## Projectie en performance

Identical herhaalt de compositie, Mirrored spiegelt het tweede vlak en Continuous verdeelt één brede compositie. De gecombineerde preview gebruikt **één** renderbudget: Full HD betekent hier 1920 × 1080 totaal. Dit zijn nog geen twee afzonderlijke Full HD-outputs. De kleur- en layoutrendering kan later door aparte outputvensters gebruikt worden, maar die zijn nu niet gebouwd.

Low, Medium en Full HD, 30/60/native FPS, actuele lagen/resolutie, frametijden, P95 en intervallen boven 25 ms zijn beschikbaar. Fouten en mogelijke browser-throttling worden apart gemeld. GPU-belasting en GPU-timing worden niet verzonnen of uit FPS afgeleid. Optionele kwaliteitsverlaging grijpt na aanhoudend lage gemeten FPS in en meldt dat. Veilige compositie en rendererherstel zijn expliciete terugvalacties.

## Opslag en presets

V1 gebruikt `end-experience-v1`; begeleide metingen gebruiken `end-experience-v1-measurements`. Er wordt niets naar testopslag verplaatst. Presets kunnen de hele experience, een compositie, paletten, audiomappings, tijdlijn, triggers of expliciet opgeslagen kalibratie bevatten. Opslaan, laden, hernoemen, dupliceren, verwijderen, JSON-import/export, standaardherstel en een expliciet bewaarde werkende configuratie zijn beschikbaar. Het configuratieschema is versie 1.

Audio en analyse blijven losse bestanden. Exports noemen de benodigde standaardbestanden of eigen bestandsmetadata. Herlaad eigen bestanden na een nieuwe browsersessie. Bewaar ook een externe JSON-kopie; browseropslag is geen volledige projectback-up.

## Uitgevoerde controles

- `node experience/v1/verify.mjs`: schema, roundtrip, onafhankelijke audio, visibility/Solo, keyframes/kleur, triggerconfiguraties en envelopes, originele detector/vasthouden/loslaten, validatiematen, gescheiden opslag, audioklok, passage-loops en seek zonder oude events.
- De bestaande `tests/layers/verify.mjs` en `tests/experience/verify.mjs` blijven slagen.
- Aparte headless Chrome met SwiftShader: audio en beide analyses geladen, tien panelen geopend, meerdere lagen echt getekend, drie projectiemodi vergeleken, een Full HD-render uitgevoerd, handmatige touch/release, presetopslag en een 15-seconden softwarebenchmark gecontroleerd.
- Synthetische camera: starten/stoppen, videoframe-FPS, analyse en veilige live-fallback gecontroleerd. Dit was geen echte webcam of plasmabol.
- Aanvullend 2, 4 en 6 lagen met acht readback-gesynchroniseerde softwareframes gecontroleerd. Deze tijden zijn geen rAF- of M2 Pro GPU-benchmark en worden niet als installatieperformance gepresenteerd.
- Technische bronregistraties staan in `experience/v1/checks/`. Ze zijn geen nieuwe onderzoeksresultaten van Test 17.

## Nog te valideren en volgende stappen

- Werkelijke Full HD-performance met zes of meer lagen op de MacBook-GPU; de headless software-renderer is hiervoor niet representatief.
- Volledige V1-playback van 11:12, langere loops, stabiliteit en exacte auditieve synchronisatie.
- Fullscreen in de gewone browser. Het gebruikt de bestaande Fullscreen API; de headless Mac-omgeving is hiervoor niet betrouwbaar gebleken.
- Echte Dell-webcam, plasmabol, detectie-/richtingbetrouwbaarheid, camerapositie, lichtomstandigheden en de bruikbaarheid van voorgestelde drempels.
- Artistieke beoordeling van de kleuren, ritmische reacties, vrijgekomen zichtbaarheid en natuurlijke triggerreacties.
- Fysieke doeken/projectoren, masking/mapping en twee eigen outputvensters volgen later.

Begin met Play en de standaardcompositie, vergelijk daarna de triggerpresets. Bewaar je keuzes voordat je live detectie of een langere performanceproef doet. Nieuwe V2- of latere versies komen als aparte entries onder Final Experience — versies; V1 is geen genummerde technische test.


## Update — detectie, triggercontinuïteit en kalibratie

Deze wijziging is beperkt tot V1-camera, detectie en triggerverwerking. De oorspronkelijke Test 05-detector en alle eerdere tests blijven ongewijzigd. Audio, tijdlijn, kleuren, compositie en opgeslagen presets zijn niet aangepast. De opgegeven werkende waarden (0,95 / 0,65; smoothing 120 ms; activatie 150 ms; release 200 ms; kalibratie 15 s) zijn **niet automatisch toegepast**. De bestaande opslag wordt gewoon geladen. De echte browseropslag kon tijdens deze ronde niet worden uitgelezen: automatische browsergoedkeuring was niet beschikbaar wegens een gebruikslimiet. In Detection & Interaction Debug staan zowel de actieve detectorparameters als de werkelijk door V1 gelezen opgeslagen detectieparameters.

### Camera en verwerking

- De oude 10 Hz-analyse en de FPS-teller hadden al afzonderlijke schedulers. Een gemelde 6 FPS is dus niet bewezen een gevolg van de 10 Hz-limiet. `requestVideoFrameCallback` meet compositorpresentaties, geen rechtstreeks USB-cameratransport. Verborgen video, hoofdthreadbelasting en de browsercompositor blijven mogelijke oorzaken; er is geen fysieke oorzaak vastgesteld.
- De videobron staat niet meer op `display:none` en staat buiten het verborgen detectiepaneel. Dit vermijdt één mogelijke oorzaak van callback-throttling. Unieke compositorframes (`presentedFrames`), callbackfrequentie, de aparte videoframeteller, ingestelde camera-FPS, analyse-Hz en render-FPS worden afzonderlijk getoond. Decodering/compositorpresentatie zijn geen directe meting van alle fysieke cameraframes.
- Eén begrensde analysescheduler verwerkt nieuwe frametellers en heeft geen backlog. Hij gebruikt de videoframeteller als die beschikbaar is, anders nieuwe `mediaTime` uit de videocallback; alleen zonder beide APIs gebruikt hij een expliciet als geschat gelabelde `currentTime`-fallback. Er is één stream, één analysescheduler en één bestaande renderloop. Callback en scheduler kunnen hetzelfde frame niet dubbel analyseren.
- Keuze tussen 10, 15, 20 en 30 Hz; zonder bestaande keuze blijft 10 Hz behouden. Werkelijke frequentie hangt af van nieuwe frames, tabbladzichtbaarheid en beschikbare hoofdthreadtijd. Interne analyse blijft maximaal 640 pixels breed. De ingestelde cameraprofielresolutie blijft behouden; 640 × 360 en 1280 × 720 zijn expliciete lichtere opties, geen stilzwijgende wijziging van de camera.
- De detectiepreview wordt alleen in het zichtbare detectiepaneel en maximaal 10 keer per seconde getekend. Zijn pixelmasker blijft exact dezelfde selectie als de analyse. Annotatie van het centrale masker gebeurt alleen waar nodig. De optionele webcamvisual-textuur wordt uitsluitend verwerkt als een zichtbare webcamlaag bestaat.

### Detector en triggers

- De bestaande helderheidsanalyse, beide overlappende sectorverdelingen, concentratiescore, normalisatie, hysterese en timers blijven de standaard. Een V1-adapter voegt uitsluitend optionele afzonderlijke concentratiepoorten en release-smoothing toe, beide standaard uit. De eerdere stabiele parameterknop blijft beschikbaar als expliciete fallback.
- Debug toont de echte score, concentratie, activatie- en releasevoorwaarden en timers. Een ontbrekend, oud of onderbroken beeld kan geen geldig live contact opleveren. De renderloop controleert de actualiteit van het signaal ook zelf.
- Een betrouwbare richting wordt circulair gesmoothd, met correcte 359°/0°-overgang. Een tijdelijk onduidelijke sector houdt de laatste betrouwbare richting maximaal één seconde vast; daarna blijft binaire interactie beschikbaar. De renderer interpoleert richtingsupdates, houdt de laatste renderpositie vast en vermijdt een plotselinge sprong naar nul.
- Gevonden risico: de directionele triggerfactor werd buiten de envelope toegepast en kon bij −π/π abrupt van teken wisselen. Deze projectie wordt nu ontvouwen en geïnterpoleerd; ook confidence-afhankelijke projecties worden gesmoothd. Gewone niet-directionele triggers houden hun bestaande envelope en instelmogelijkheden.
- Gevonden risico: een tijdelijk onzichtbare laag verloor zijn trailbuffer en moest die bij terugkeer opnieuw aanmaken. Bestaande lagen behouden nu hun buffer; de geschiedenis vervaagt op basis van de verstreken tijd, zodat oude sporen niet abrupt terugkomen. Verwijderde lagen en resolutiewijzigingen ruimen buffers nog steeds op. Touch/hold/release initialiseert geen particles, shaders of de animatiefase opnieuw. Debug telt shaderbuilds en textuurallocaties zodat resterende problemen gericht onderzocht kunnen worden.
- Eén lang contact levert één touch-event en één release-event op. Debug registreert invoerbron, contactstatus, beide eventtellers, tijdstippen, ruwe/detector/render-richting, verwerkingstijd, frametime, actieve lagen en fouten. De gemeten softwaretijd loopt van detectie/invoer tot de CPU-renderaanroep; dit is **geen fysieke input-to-screen latency** en geen GPU-uitvoeringstijd.

### Kalibratieworkflow

- Runtimeparameters (drempels, smoothing, timers, rotatie/spiegelen en richtingssmoothing), visual-/triggerwijzigingen en tab-/vensterwissels verwijderen de baseline niet. Onderbrekingen resetten alleen het signaal, contact en pending timers. Bij hervatten wordt het oude frame overgeslagen en wordt op een nieuw camerasignaal gewacht. Een onderbroken nieuwe kalibratie bewaart de eerdere geslaagde baseline.
- Wijzigingen van camera, resolutie, selectie, pixelthreshold, detectiemethode, kleurfilter of camera-exposure behouden de baseline, maar tonen **Herkalibratie aanbevolen**. Live detectie wacht op de expliciete keuze: opnieuw kalibreren of **Doorgaan met bestaande baseline**. Na doorgaan blijft zichtbaar dat de baseline afwijkt. Een latere gewone drempelwijziging vraagt deze keuze niet opnieuw.
- Geslaagde kalibratie wordt automatisch opgeslagen in de bestaande V1-configuratie, inclusief tijdstip en fingerprint van camera, resolutie en beeldanalyse. Handmatig bewaren, herstellen en verwijderen blijven beschikbaar. Een afwijkend of oud profiel wordt nooit automatisch als passend aangemerkt; handmatig herstel vraagt dan om herkalibratie of expliciet doorgaan. Een incompatibele baseline wordt ook bij opnieuw bewaren niet stilzwijgend compatibel gemaakt.
- Optioneel automatisch herstel geldt uitsluitend voor een compatibele opgeslagen kalibratie en start de webcam niet zonder gebruikersactie. Kalibratiekeuzes: 5, 10, 15 en 30 seconden en een eigen duur; 15 seconden blijft de standaard. Korter kan minder representatief zijn. Alleen de gebruiker kan beoordelen of een oudere, technisch passende baseline nog bij de fysieke lichtomstandigheden hoort.
- Statussen: Camera niet beschikbaar, Niet gekalibreerd, Kalibratie bezig, Gekalibreerd, Bewaarde kalibratie actief en Herkalibratie aanbevolen. Datum en compatibiliteit staan bij de bediening.

### Gerichte controles en resterende validatie

Uitgevoerd met gesimuleerde camera, DOM, opslag en WebGL-testdubbel: `detection-check.mjs`, `detection-runtime-check.mjs`, `detection-workflow-check.mjs` en `trigger-render-check.mjs`. Ze controleren originele detector-/pixelpariteit, HSV/Combined, camera-constraints/reset, één touch/hold/release, circulaire richting, doorlopende animatiefase, behoud van compositie/instellingen, baselinekeuzes, autosave/herstel/verwijderen, 10/15/20/30 Hz zonder dubbele frames, verborgen preview en hergebruik van shaders/trailbuffers. JavaScript-syntax en de relevante HTML-id’s zijn gecontroleerd. De gesimuleerde 30 compositorframes bij 6 callbacks is een controle van de teller, **geen fysieke meting**.

Nog zelf testen: begin met de bestaande werkende instellingen en vergelijk eerst 10 versus 20 Hz. Vergelijk daarna eventueel 30 Hz en een lagere cameraresolutie. Controleer één vinger, lang vasthouden, loslaten en een tabwissel. Pas pas daarna één smoothing-/timerparameter tegelijk aan; experimentele concentratiepoorten en afzonderlijke release-smoothing staan standaard uit. Vergelijk dezelfde triggerpreset in Manual en Live, met Debug open. De exacte oorzaak van 6 ontvangen FPS, de volledige fysieke triggerglitches, camerabetrouwbaarheid en zichtbare latency zijn nog niet op echte hardware vastgesteld. Er zijn geen fysieke resultaten toegevoegd.

## Vervolgversie V2

V2 is afzonderlijk beschikbaar op `experience/v2/`, met vier hoofdpanelen, beschermde presets, een ingerichte experience en optionele Live Plasma Energy. V1-bestanden en historische resultaten zijn behouden. Zie [V2-STATUS.md](V2-STATUS.md) voor de nieuwe bediening, werkelijk uitgevoerde controles en de resterende fysieke validatie.

## Gedeelde camera-afstelling met V2

Op expliciet vervolgverzoek delen V1 en V2 nu hun actieve camera-/detectieprofiel en passende kalibratie via `experience/shared/camera-profile.mjs`. De camera-controller is gemeenschappelijk en laat één actieve camera-eigenaar toe. Bij de eerste opening wordt de opgeslagen werkende V2-configuratie als bron gebruikt. V1 ondersteunt dezelfde bronresolutie als V2; visuele presets nemen geen oude camera-afstelling meer ongemerkt over. V1-visuals, audio en onderzoeksresultaten blijven behouden. Zie V2-STATUS.md voor gebruik en de uitgevoerde softwarecontroles.

## Fullscreen en camera

V1 deelt nu de presentatiemodule met V2. De canvas vult het scherm zonder de oude 32:9-letterbox. Fullscreen wordt op de hele pagina aangevraagd, zodat de interne camerabron beschikbaar blijft voor live detectie. Er wordt geen nieuwe camera gestart of kalibratie verwijderd; Escape herstelt de editor. Viewportvulling en doorgaande synthetische videoframes zijn gecontroleerd; native fullscreen en de echte plasmabol moeten in gewone Chrome bevestigd worden.


## Performancecorrectie online V1–V3 · 4 december 2026

Op expliciete vraag na gemeld haperen met en zonder projectievenster: V1–V3 delen nu een deadlinegebaseerde FPS-begrenzer. De eerdere lus verplaatste het tijdschema na ieder getekend frame, waardoor kleine timingvariaties tot onnodig overslaan konden leiden. De vervanging bewaart de cadans, haalt gemiste frames niet met extra renders in en reset bij zichtbaarheid-/FPS-wijzigingen. Audioklok, analyse, detector, laaginhoud, presets en opslagidentiteiten zijn niet gewijzigd.

Reproduceerbare softwarecontrole met ±0,7 ms variatie: bij 60-Hz-callbacks en doel 60 FPS accepteerde de oude begrenzer 30 renderaanroepen/s en de nieuwe 60. Bij 144 Hz was dit 48 versus 60. Ook 30-FPS-limieten, 120-Hz-callbacks, onderbrekingen en wisselen van limiet zijn gecontroleerd. Dit zijn synthetische schedulercontroles, geen gemeten GPU-, scherm- of fysieke resultaten. De bestaande V3-verificatie (450 frames modulatiepariteit, presets, input en helderheid) slaagt. Syntax, publicatiekopie en diff zijn gecontroleerd.

Het projectievenster gebruikt canvas.captureStream() zonder de eerdere vaste 30-FPS-limiet en volgt wijzigingen van het broncanvas. Er blijft extra compositie-/capturewerk; daadwerkelijke prestaties hangen af van browser, resolutie en hardware.

Een standaard ingeklapte live-performanceweergave toont per experience de recente rendercadans, p95-frame-intervallen, p95-CPU-werk, resolutie, actieve lagen, camera-analysefrequentie, verborgen-tabmomenten en (waar ondersteund) lange hoofdtaken. Een BroadcastChannel meldt andere zichtbare experiencepagina’s op dezelfde oorsprong; dit is geen inventaris van andere websites, browsers of alle GPU-processen. Diagnostiek schrijft geen browseropslag of onderzoeksresultaten. CPU-aanroeptijd is geen GPU-tijd.

De online V3-appcode kwam vóór deze wijziging qua SHA-256 overeen met de lokale appcode. Lokaal en online hebben afzonderlijke instellingen. Gebruik voor verdere vergelijking dezelfde geëxporteerde preset, kwaliteit, FPS, camera en passage; sluit ongebruikte experiences. De browserautomatisering liep bij het openen van de online pagina vast. Daarom is geen gecontroleerde online/lokale browserbenchmark uitgevoerd en wordt geen volledige oplossing of bewezen 60 FPS geclaimd.


## Lokale camera-previewcorrectie · wacht op beoordeling

Na gemeld schokkerig camerabeeld zijn in V1–V3 de ruwe preview en analyse gescheiden. Voorheen tekenden beide previewcanvassen alleen tijdens analyse, met een extra wachttijd van minimaal 100 ms: maximaal 10 updates/s en soms lager bij ongunstige timing. De gedeelde CameraPreview tekent nu rechtstreeks vanaf dezelfde videobron bij unieke nieuwe videoframes, met de bestaande cirkeloverlays. Browsers zonder requestVideoFrameCallback gebruiken de bestaande pollinglus. Geen extra pixeluitlezing, tweede stream of detectorpass voor de ruwe preview. De filterpreview blijft gekoppeld aan echte analyseframes, met maximaal 30 updates/s. Een opgeslagen analysefrequentie van 10 Hz blijft 10 Hz; deze instelling wordt niet verhoogd. Verborgen previews en Present tekenen geen extra camerapreview.

Captureconstraints, camera-exposure, beeldanalyse, detectors, thresholds, kalibratiesignatuur en opslagidentiteiten zijn ongewijzigd. De diagnostiek onderscheidt nu gerapporteerde camera-FPS, gedecodeerde FPS, zichtbare preview-FPS en analyse-Hz.

Gecontroleerd: synthetische 30-FPS-videoframes (geen dubbele previewdraws), verborgen/niet gereed, overlayrefresh en reset; bestaande V1-runtime-/workflowchecks voor detectie, opslag/kalibratie, unieke frames en 10/15/20/30 Hz; bestaande V3-verificatie; syntax, publicatiekopie en diff. Een eerste workflowcheck wees op ontbrekende document.body in de softwarefixture; de zichtbaarheidscontrole is net als de bestaande code defensief gemaakt en de check slaagt daarna. Geen fysieke camera- of soepelheidsmeting uitgevoerd. Wijzigingen blijven lokaal, zonder commit/push/publicatie, tot expliciete goedkeuring van de gebruiker.


## Lokale V2-audiokoppelingdiagnostiek · wacht op beoordeling

Na gemeld ontbreken van zichtbare audioreactie: V2 toont onder iedere audiokoppeling de actuele bronwaarde, de werkelijk gefilterde bijdrage uit de bestaande Modulation en de uiteindelijke parameterwaarde uit de renderstates. Updates volgen de bestaande UI-cadans; geen extra analyse, modulatie of renderloop. Meldingen onderscheiden uitgeschakelde koppeling/laag/audio, nul globale invloed, Solo, drempel, pauze en bereikte parametergrenzen. Advanced-titels worden na wijzigen van bron/doel direct bijgewerkt. Detector, audiowaarden, mappingberekeningen, presets en opslag zijn niet gewijzigd.

Een softwaredoorloop met de bestaande Breath-JSON en nagebouwde screenshotinstellingen (niet de actuele gebruikerspreset) leverde intensiteit 0,44–0,754 en vervorming 0,35–0,595 op. Dit toont uitsluitend dat deze codeweg waarden kan doorgeven; het bewijst geen zichtbaar effect of oorzaak in de browser van de gebruiker. De diagnostische formaat-/redencontroles en de bestaande V2-softwarechecks slagen. Geen gecontroleerde visuele browservalidatie uitgevoerd. Deze wijziging blijft lokaal; geen commit of publicatie zonder expliciete toestemming.


## Lokale V2-hoofdkleurcorrectie · wacht op beoordeling

Warmteveld heeft vaste oranje kleurkeyframes. De bestaande laagkleurpicker wijzigde uitsluitend de basiswaarde, die door Modulation bij het volgende frame weer door de tijdlijnkleur werd vervangen. Dit is met een softwarefixture gereproduceerd. Een handmatig gekozen hoofdkleur zet in V2 nu uitsluitend colorTimeline op false; de renderkopie slaat dan alleen kleurkeyframes over. Originele keyframes, opacity-tijdlijn, mappings, triggers en V1-modules blijven behouden. Paletten & kleurverloop bevat Kleur uit tijdlijn om deze invloed opnieuw in te schakelen. De hoofdkleurpicker, Kleur 1, Hex 1 en Palet op alle lagen volgen dezelfde regel. Oudere presets zonder deze nieuwe keuze behouden hun bestaande gedrag. Audiokleur en interactieve kleurreacties blijven onafhankelijk werkzaam.

Softwarecontrole: oorspronkelijke oranje overschrijving, handmatig blauw, behoud van opacity/keyframes en herstel van de kleurentijdlijn slagen in V2 en V1-compatibiliteitsmodus. De eerste kleurassertie onderscheidde hoofd-/kleine letters in equivalente hexkleuren; de vergelijking is genormaliseerd en opnieuw geslaagd. Bestaande V2-checks, syntax en publicatiekopie slagen. Geen fysieke of visuele browservalidatie. Alleen lokaal; geen commit of publicatie zonder akkoord.


### Publicatie van bovenstaande lokale correcties

De gebruiker heeft na de kleurcorrectie expliciet opdracht gegeven om de lokale camera-previewcorrectie, V2-audiokoppelingdiagnostiek en V2-hoofdkleurcorrectie te pushen. De eerder vermelde wachtstatus is daarmee opgeheven voor deze wijzigingen. V2-softwarechecks, camera-workflowcheck, syntax, diff en publicatiekopie zijn vóór de push opnieuw gecontroleerd. Dit voegt geen fysieke onderzoeksresultaten toe.


## Lokale V3-laageditor · expliciet gevraagde demonstratie-uitbreiding

De gebruiker heeft na de codeanalyse expliciet gevraagd om V3 per laag eenvoudige visual- en audiobediening te geven. De tab Lagen toont één bestaande laag tegelijk, met visualtype, zichtbaarheid, hoofdkleur, opacity, intensiteit, grootte en snelheid. Eén audiobron kan één parameter beïnvloeden met instelbare invloed; oorspronkelijke mappings en volledig laagherstel blijven beschikbaar. Audiobronnen zijn frequentie-/analysewaarden, geen gescheiden instrumenttracks.

De uitvoering zit uitsluitend in V3 en slaat renderoverrides op onder _v3.layerEdits binnen de bestaande V3-opslag. Brongegevens, Original, oudere presets, V1/V2 en onderzoeksresultaten worden niet overschreven. Bestaande Modulation, renderer, analyse en UI-cadans worden hergebruikt. Een handmatig aangepaste eigenschap krijgt alleen voor die eigenschap voorrang boven de bronkeyframes. Importvalidatie en named-preset/export-import zijn met softwarefixtures gecontroleerd; de bestaande V3-checks slagen. Geen visuele browservalidatie door een connectorfout, geen fysieke performanceclaim. Bedieningsuitleg en beperkingen staan in V3-STATUS.md. Publicatie wacht op expliciete toestemming.

De gebruiker heeft de hierboven beschreven V3-laageditor vervolgens expliciet goedgekeurd voor push en GitHub Actions-publicatie. De eerdere lokale wachtstatus vervalt daarmee voor deze uitbreiding; bestaande online named presets blijven onder dezelfde opslagidentiteit bewaard.
