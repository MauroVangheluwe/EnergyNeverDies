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

Zie `FINAL-EXPERIENCE-STATUS.md` voor de eerdere architectuur en versiegeschiedenis.
