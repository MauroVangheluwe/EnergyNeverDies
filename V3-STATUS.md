# V3 — compacte laagbediening

De expliciet gevraagde uitbreiding voegt de tab **Lagen** toe aan V3. V1, V2, technische tests, detectoren en de oorspronkelijke audioanalyse zijn hiervoor niet gewijzigd.

## Bediening

1. Open V3 met je bestaande V1-bron of geïmporteerde configuratie.
2. Kies **Lagen** en selecteer een bestaande laag.
3. Kies het visualtype en pas kleur, zichtbaarheid, intensiteit, grootte of snelheid aan. Een bestaande webcamlaag blijft een cameralaag.
4. Kies bij **Reageert op** een audiobron. Kies vervolgens één parameter en de audio-invloed. De live-uitlezing toont bronwaarde, bijdrage, eindwaarde en eventueel een bereikte maximumwaarde.
5. **Oorspronkelijke koppelingen** hergebruikt de bewaarde mappings; **Geen audiokoppeling** schakelt audio voor die laag uit. **Laag herstellen** verwijdert alle editoroverrides van de geselecteerde laag.
6. Gebruik **Opslaan als nieuw** of **Opslaan** voor je eigen named preset; de beschermde Original wordt niet overschreven. JSON-export/import neemt de laagedits mee.

De audiobronnen zijn frequentiebanden en bestaande analysewaarden, geen gescheiden instrumenttracks. Audio blijft de primaire bron en bestaande interactietriggers blijven actief.

## Techniek en opslag

- `experience/v3/layer-controls.mjs`: compacte UI, validatie, renderoverrides en live-uitlezing.
- De overrides staan in `_v3.layerEdits`, per bestaand laag-ID, binnen de bestaande `end-experience-v3`-opslag. De oorspronkelijke `config.layers` en Original behouden hun inhoud.
- `visualConfig()` past ze uitsluitend op de renderkopie toe. Alleen handmatig aangepaste parameters krijgen voorrang op hun eigen tijdlijnkeyframes; de bronkeyframes worden niet verwijderd. Een hoofdkleur zet de renderkleurmodus van deze laag op fixed.
- Een eenvoudige koppeling vervangt de renderkopie van de mappings voor deze laag en gebruikt de bestaande Modulation. Gevoeligheid is per bron geschaald, met 80 ms smoothing, 60 ms attack en 300 ms release. Dit zijn demonstratiekeuzes, geen gevalideerde optimale waarden.
- Geen tweede analyser, renderer, timer of animatielus. De live-uitlezing volgt de bestaande UI-cadans van 400 ms.
- Oude configuraties zonder laagedits blijven ongewijzigd renderen. Imports controleren types, kleuren, numerieke waarden en toegestane bron-/doelkeuzes.

## Softwarecontroles en beperkingen

De bestaande V3-verificatie slaagt, inclusief 450 frames V1-modulatiepariteit zonder overrides. Aanvullende softwarefixtures controleren onafhankelijke laagaanpassingen, werkelijke modulatie, kleur-/tijdlijnvoorrang, livewaarden, audio uit/herstel, beschermde Original, named presets/autosave/export-import en ongeldige imports. Een eerste herstelvergelijking onderscheidde een lege metadata-objectwaarde van ontbrekende metadata; volledig laagherstel verwijdert nu ook die lege container en de hercontrole slaagt. De editorcallbacks zijn afzonderlijk gecontroleerd met een DOM-fixture.

Een visuele browsercontrole kon niet worden uitgevoerd: de browserconnector vraagt een netwerkpolicy/app-update. Geen fysieke FPS-, camera- of artistieke resultaten geclaimd. De gebruiker heeft deze uitbreiding expliciet goedgekeurd voor publicatie. De bestaande V3-verificatie, syntax, diff en publicatiekopie zijn vóór de push opnieuw gecontroleerd. De publicatie bevat geen browserpresets van de gebruiker en schrijft de online named presets niet automatisch over.

## Begeleide afstelling en ruimteprofielen — V1, V2 en V3

In het camerapaneel van V1 (Plasma Detection), V2 (Interaction) en V3 (Plasma Detection) staat **Afstellen: Huidige methode / Begeleide afstelling**. De huidige methode blijft ongewijzigd; de begeleide afstelling is de vaste tweede optie. De laatst gekozen methode wordt per browser onthouden.

**Begeleide afstelling**
1. Voorbereiding: belichting (automatisch of vastzetten als de camera dat ondersteunt) en pixelselectie.
2. Meet zonder aanraking, met ruimtelicht en projectie in gebruikstoestand.
3. Markeer echte aanrakingen (knop of spatie), minstens drie keer, minstens 20 stabiele meetpunten per toestand.
4. Bereken voorstel: aanraakgrens tussen p95 zonder en p20 met aanraking. Bij gedeeltelijke overlap het beste compromis met het verwachte aandeel gemiste en valse meetmomenten; verhoogt aanraking de score nauwelijks, dan geen voorstel. Live verdeling (grijs: rust, oranje: aanraking) en aandeel meetellende pixels in het paneel.
5. Aparte controle met nieuwe aanrakingen, daarna pas **Gebruik deze afstelling**. Bijstellen vraagt een nieuwe controle. **Vorige afstelling herstellen** blijft beschikbaar.

**Ruimteprofielen** (balk *Ruimte:* bovenaan het camerapaneel, in beide methodes)
- **Bewaar als ruimte** met een naam (bv. "Buda · donker") bewaart bolselectie, pixeldrempel, detectiegrenzen, kalibratie, camera en belichting. Dezelfde naam werkt het profiel bij.
- **Laden** zet die afstelling terug in de huidige versie; **Vorige afstelling terugzetten** maakt het laden ongedaan. **Verwijderen** vraagt een tweede klik.
- Eén bibliotheek voor V1, V2 en V3 onder `end-experience-room-profiles` in deze browser (per adres: Live Server en GitHub Pages hebben elk hun eigen opslag). Bestaande V2/V3-cameraprofielen worden eenmalig gekopieerd; de originelen blijven staan.
- Bij gewijzigd licht blijft opnieuw kalibreren nodig; een profiel garandeert geen fysieke betrouwbaarheid.

Bestanden: `experience/shared/calibration-session.mjs` (berekening), `calibration-guide.mjs` + `.css` (UI), `room-profiles.mjs` (opslag). Aansluiting in `v1/app.js`, `v2/app.js` en `v3/detection-ui.js`; geen wijzigingen aan visuals, audio of detectorberekening. Softwarecontrole: `node experience/shared/calibration-verify.mjs` (gesimuleerde meetwaarden) naast de bestaande V1/V2/V3-verificaties. Laadcontrole in de browser zonder console-fouten; geen fysieke camera- of aanrakingstest uitgevoerd.

Zie `FINAL-EXPERIENCE-STATUS.md` voor de eerdere architectuur en versiegeschiedenis.
