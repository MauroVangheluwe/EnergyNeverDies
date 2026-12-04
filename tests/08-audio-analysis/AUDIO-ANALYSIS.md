# Audio Analysis gebruiken in volgende tests

Alles draait lokaal via de bestaande localhost-server. Selecteer een eigen MP3 of WAV. Audio en vooraf berekende waarden blijven in het geheugen tot herladen; download de JSON om de analyse te bewaren. Er wordt geen audio geüpload.

## Twee modi

- **Realtime:** Web Audio speelt het originele bestand af. Een tweede, gesynchroniseerde bron bevat het gemiddelde van de audiokanalen en voedt een AnalyserNode. De analyser staat vóór het afspeelvolume in een afzonderlijk analysepad. De gevoeligheid verandert de analyse; de volumeknop niet.
- **Pre-analysis:** de lokale moduleworker analyseert hetzelfde mono-audiomateriaal met vaste tijdstappen van 50 ms, van tijdstip 0 tot en met het einde. Deze analyse is deterministisch voor hetzelfde gedecodeerde audiomateriaal en dezelfde instellingen. De realtime sampler loopt op de browserklok en kan enkele milliseconden verschillen; exports zijn daarom de vaste basis voor herhaalbare aansturing. Instellingen wijzigen maakt de oude voorafgaande analyse ongeldig.

De samplefrequentie is die van het gedecodeerde Web Audio AudioBuffer; die staat in de export. Bestandsnaam, bestandsgrootte, type, oorspronkelijke kanaaltelling en instellingen worden mee opgeslagen. Het audiobestand zelf zit niet in JSON.

## Waarden en instellingen

`audio-analysis.mjs` bevat de herbruikbare FFT- en featurelogica, zonder DOM. FFT gebruikt een Hann-window en een radix-2 FFT. Realtime leest een recent tijdvenster uit de AnalyserNode; voorafgaande analyse gebruikt een venster dat eindigt op ieder tijdstip, met nullen vóór het begin van het bestand.

Alle zeven waarden worden begrensd tot 0–1:

| Veld | Betekenis |
| --- | --- |
| `amplitude` | RMS van de samples × gevoeligheid |
| `bass` | RMS-energie van 20 tot 250 Hz × gevoeligheid |
| `mid` | RMS-energie van 250 tot 4000 Hz × gevoeligheid |
| `treble` | RMS-energie van 4000 tot 20000 Hz, begrensd door Nyquist, × gevoeligheid |
| `spectralFlux` | L2-norm van alleen positieve veranderingen in de FFT-magnitudes × gevoeligheid |
| `peak` | Positieve verandering van de maximale sample-amplitude sinds het vorige venster × gevoeligheid |
| `onset` | Positieve spectral flux boven 1,5 × de vorige fluxbaseline, × gevoeligheid |

Bandenergie gebruikt een eenzijdig vermogensspectrum, genormaliseerd met FFT-lengte en Hann-windowvermogen. Smoothing geldt voor amplitude, bass, mid, treble en spectral flux. Bij standaard stap 50 ms: `uit = vorig × smoothing + nieuw × (1 − smoothing)`; bij andere tijdstappen wordt dezelfde tijdconstante behouden met `alpha = 1 − smoothing^(dt/0,05)`.

Peak en onset blijven ongesmoothd om impulsen zichtbaar te houden. `peakDetected` en `onsetDetected` zijn afzonderlijke booleans voor drempeloverschrijding, met wachttijden van respectievelijk 150 en 120 ms om dubbele meldingen te beperken. De onsetbaseline is een exponentieel gemiddelde met een tijdconstante van één seconde, bijgewerkt ná de detectiebeslissing. Het eerste venster na laden/seek/reset levert geen peak/onset op omdat nog geen vergelijkingsvenster bestaat. Dit is geen gegarandeerde beat-, tempo- of muziekinhoudherkenning.

Standaard: gevoeligheid 1, smoothing 0,7, peak-drempel 0,2, onset-drempel 0,06 en FFT 2048. FFT kan van 512 tot 8192 worden gekozen. Alle waarden zijn digitale analysewaarden, geen gekalibreerde geluidsdrukmeting. De gevoeligheid schaalt waarden en begrenzing kan saturatie geven.

## JSON hergebruiken

```js
import { sampleAnalysis, eventsBetween } from './audio-analysis.mjs';

// analysis is het ingelezen JSON-bestand; tijd komt van de audioklok.
const values = sampleAnalysis(analysis.frames, timeInSeconds);
const newEvents = eventsBetween(analysis.frames, previousTime, timeInSeconds);
// values.amplitude / bass / mid / treble / spectralFlux liggen tussen 0 en 1.
// Gebruik newEvents voor eenmalige peak-/onsetreacties.
```

De export bevat `schemaVersion`, `algorithmVersion`, `source`, `duration`, `sampleRate`, `analysisChannels`, `settings` en `frames`. Ieder frame heeft een tijdstip in **seconden**, de zeven waarden en beide detectiebooleans. `sampleAnalysis` interpoleert continue waarden; gebeurtenisbooleans worden met `eventsBetween` op tijdstipovergangen verwerkt. Bij een loop kan die helper ook de overgang terug naar het begin behandelen. Bij handmatig zoeken reset je zelf `previousTime` zodat geen overgeslagen gebeurtenissen worden afgespeeld.

Deze test bouwt uitsluitend analyseplots en meters. Hij koppelt nog geen creatieve visuals of installatie aan de waarden. Resultaten, observaties en conclusies worden uitsluitend door de gebruiker aangeleverd.

## Breath-preset en aangeleverde resultaten

Naast Standaard is de voorlopige preset **Breath** beschikbaar: gevoeligheid 2,600, smoothing 0,980, peak-drempel 0,168, onset-drempel 0,090 en FFT 2048. Standaard blijft behouden; Reset kiest Standaard. Een eigen wijziging toont Handmatig. Een preset selecteren verandert alleen de instellingen, niet de analyseberekeningen; een bestaande pre-analysis moet daarna opnieuw berekend worden.

Het originele aangeleverde JSON-bestand en de twee screenshots staan in `evidence/`. `node tests/08-audio-analysis/build-report.mjs` bouwt de compacte resultaatgrafiek en `report/minute-summary.json` rechtstreeks uit deze JSON. Per minuut worden amplitudewaarden gemiddeld en de bestaande `peakDetected`/`onsetDetected`-booleans geteld. Intervallen zijn links inclusief en rechts exclusief; het laatste bestandstijdstip telt bij het laatste interval. De laatste 12 seconden staan apart en worden niet naar een volle minuut omgerekend. Dit is rapportage van aangeleverde meetgegevens, geen nieuwe audioanalyse.

De drempelvergelijking telt waarden boven de aangegeven drempel in dezelfde dataset, zonder de cooldown opnieuw toe te passen. Deze aantallen zijn geen afzonderlijke praktijktests of gevalideerde beats. De overeenkomst tussen realtime en pre-analysis is nog niet afzonderlijk gevalideerd.
