# Energy Never Dies — Technical Tests

## Opstarten

1. Pak het ZIP-bestand uit.
2. Open de projectmap in Visual Studio Code.
3. Installeer indien nodig de Live Server-extensie.
4. Open `index.html` via Live Server.
5. Geef de browser indien nodig toegang tot de webcam.

## Over het dashboard

Dit dashboard werd ontwikkeld om verschillende technische mogelijkheden voor mijn installatie te onderzoeken, te testen en meetbaar te maken. Het is een experimentele omgeving en geen definitief eindproduct.

Het dashboard werkt lokaal en is voorbereid voor automatische publicatie via GitHub Pages.

## Eenmalig online zetten

1. Open Source Control in VS Code en kies **Publish to GitHub**. Meld je aan en publiceer dit project als repository met branch `main`. Een publieke repository is de eenvoudigste optie voor gratis GitHub Pages; de broncode en meegeleverde assets zijn dan publiek.
2. Open de repository op GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Open **Actions → Publish Energy Never Dies → Run workflow → main**. Een eerdere run kan mislukken zolang Pages nog niet ingesteld is; voer de workflow daarna opnieuw uit.
4. Na een geslaagde run staat de website-URL bij de deployment en onder **Settings → Pages**. Normaal is dit `https://GEBRUIKERSNAAM.github.io/REPOSITORY/`.

De workflow staat al in `.github/workflows/deploy.yml`; maak op GitHub geen tweede workflow. Er zijn geen extra secrets of build-dependencies nodig. De meegeleverde audio, fonts, libraries, configuratiebestanden en bewijsbestanden worden mee gepubliceerd. `scripts/prepare-pages.py` maakt uitsluitend een publicatiekopie in `_site/`; bronbestanden en resultaten blijven intact.

## Latere updates

Bewaar je wijzigingen en gebruik in VS Code **Source Control → Stage Changes → Commit → Sync Changes / Push**. Iedere push naar `main` publiceert de nieuwe versie automatisch. Je kunt ook de terminal gebruiken:

```sh
git add .
git commit -m "Update Energy Never Dies"
git push
```

Controleer de publicatie onder **Actions**. Werk steeds in de bronbestanden, niet in `_site/`.

## Opslag en cameratoegang online

## Apart projectievenster

Klik **Open projectievenster**. Bij meerdere canvas-/camerabeelden kies je de bron naast de knop. In het nieuwe venster klik je **Fullscreen**; Escape verlaat fullscreen. Aanpassingen blijven in het oorspronkelijke venster en worden live zichtbaar. Audio en camera draaien alleen daar. Voor het dashboard of een volledige pagina kies je **Tabblad of scherm delen** en selecteer je de bron in de browserdialoog. Deze optie hangt af van browserondersteuning en vereist expliciete toestemming via die dialoog.

Dit is een digitale spiegeling van één bestaande beeldbron, geen afzonderlijke Full HD-projectoroutput. De preview behoudt de beeldverhouding en is begrensd op maximaal 30 beelden per seconde. Houd de bedieningspagina zichtbaar: verborgen tabbladen kunnen door de browser worden vertraagd. Navigeren of herladen van de bronpagina sluit de preview; open hem daarna opnieuw. Sta pop-ups toe wanneer de browser het venster blokkeert.

## Browseropslag

GitHub Pages gebruikt HTTPS, zodat de browser om cameratoegang kan vragen. Geef daarvoor toestemming. Audio start na een gebruikersactie.

localStorage en IndexedDB blijven per browser en oorsprong gescheiden. Online verschijnen je lokale notities, uploads, presets en kalibratie dus niet automatisch. Exporteer belangrijke gegevens lokaal en importeer ondersteunde configuraties online. De bestaande opslag wordt niet verplaatst of overschreven. Voor de persoonlijke V3-compositie kun je `submission-backup/energy-never-dies-v3.json` importeren. Lokale bediening blijft beschikbaar via Live Server, ook zonder internet.

## AI use

Tijdens de ontwikkeling heb ik gebruikgemaakt van ChatGPT en Codex voor technische ondersteuning, programmeren, debugging, documentatie en het meetbaar maken van experimenten.
