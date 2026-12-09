# Tijdlijn-editor

Een gereedschap waarmee de redactie van RTV Oost een dossier tot een verhaal
maakt: kaarten met datum, tekst en beeld, afgespeeld als responsieve tijdlijn in
de huisstijl.

Dit is **fase 1**: een werkend prototype, nog niet bedoeld om echt mee te
publiceren.

## Wat er werkt

- **Editor** — momenten toevoegen, datum, kop, tekst en beeld invullen. De
  volgorde volgt automatisch uit de datum, tenzij de redacteur een moment in
  de lijst naar een andere plek sleept: dan geldt een eigen volgorde, en de
  datums blijven als opschrift op de as staan. Eén klik zet alles terug op
  datum. Slepen gaat met de muis, met een vinger via een greepje, of met
  Alt+pijl op het toetsenbord.
- **Editor en voorvertoning lopen mee** — kies je links een moment, dan gaat
  de voorvertoning erheen; scrol je in de voorvertoning, dan volgt de selectie
  links en daarmee het bewerkpaneel de kaart die in beeld staat.
- **Tien soorten kaarten** — titelkaart, beeld met tekst, alleen beeld, alleen
  tekst, citaat, graphic, grafiek, HTML-graphic, video en vergelijken. Om te wisselen zonder je
  werk kwijt te raken.
- **Grafiek uit cijfers** — kolommen, liggende staven, een lijn, een
  cirkeldiagram of een donut, met hooguit drie reeksen (een cirkel of donut
  laat één reeks zien: de delen van een geheel, met de klok mee vanaf
  boven; legenda ernaast of eronder, bij de donut het totaal in het gat, en een
  deel kan worden uitgelicht; de kleuren komen uit de huisstijl; meer dan acht
  delen geeft een waarschuwing). Cijfers typ je in een kleine tabel of plak je
  rechtstreeks uit Excel of Google Sheets (Nederlandse en Engelse notatie). De
  speler tekent de grafiek zelf in SVG, volgens de grafiekregels van de
  huisstijl: vlakke kleuren, alleen een as links en onder, staven vanaf nul, de
  getallen erbij en een bronregel eronder. Kleuren kiest de editor automatisch
  passend bij de achtergrond, of je kiest ze zelf; één staaf kan uitgelicht
  worden terwijl de rest gedempt blijft. De lezer ziet bij aanwijzen,
  aantikken of de pijltjestoetsen de precieze waarden; voor schermlezers staan
  alle cijfers in een verborgen tabel. De staven groeien uit de as zodra de
  kaart in beeld komt, behalve bij wie beweging heeft uitgezet. De kaart kan
  een eigen achtergrondkleur krijgen; tekst, as en reekskleuren volgen. Een
  foto erbij mag, maar hoeft niet: links of rechts naast de grafiek (op een
  telefoon erboven), of gedimd erachter. Datzelfde geldt voor een tekstblok,
  naast of onder de grafiek; naast een foto deelt het diens kolom.
- **Video** — een kaart met kop, tekst en een korte video, onder of naast de
  tekst. Twee bronnen:
  - *mp4-bestand*: hooguit 12 seconden en 8 MB. De editor controleert dat bij
    het kiezen en zegt wat er mis is. De video gaat in het document mee (net als
    de foto's), speelt stil af zodra de kaart in beeld komt, speelt één keer en
    blijft op het laatste beeld staan; een klik speelt opnieuw af of pauzeert, een
    knopje zet het geluid aan. Bij wie beweging heeft uitgezet start hij niet
    vanzelf. Buiten beeld staat hij stil.
  - *YouTube*: de redacteur plakt een gewone YouTube-link; de editor bewaart
    alleen de video-id. In de tijdlijn staat een rustig vlak met een
    afspeelknop. Pas na een klik laadt de speler (van `youtube-nocookie.com`),
    daarvoor maakt de pagina geen verbinding met YouTube. In plaats van het
    donkere vlak kan de redacteur een eigen omslagfoto uploaden (bijvoorbeeld een
    beeld uit de video); de afspeelknop staat daar dan overheen. Verlaat de lezer de
    kaart, dan verdwijnt de speler weer. Eronder staat een link om de video op
    YouTube zelf te openen. De video speelt dus *in* de kaart, niet op een
    nieuwe pagina: de lezer blijft in het verhaal.
- **Linkknop op elke kaart** — optioneel. Standaard een blauwe pil met witte
  letters ‘Lees meer’ linksonder; op een blauwe achtergrond wit met blauwe
  letters. Plek (links- of rechtsonder) en tekst zijn te kiezen; het webadres
  typt de redacteur in een veld (ook `www.…` zonder https://). De pagina opent in een nieuw tabblad.
  Een ongeldig adres geeft geen knop en een waarschuwing in de editor. Alleen
  http(s)-adressen worden geaccepteerd.
- **Regel boven de kop** — op elke kaart behalve titelkaart en beeldkaart kan
  de regel waar de datum staat de datum blijven (standaard), een eigen tekst
  worden (‘Voetbal’, ‘Schaatsen’, …) of weggelaten worden. Per tijdlijn is in te
  stellen of die regel standaard een datum toont; de datum blijft altijd de
  volgorde bepalen.
- **Tijdlijn-as** — verborgen, of zichtbaar met datums, alleen stippen, of
  nummers (bij meer dan 20 momenten blijft het bij stippen met het nummer van het
  huidige moment).
- **HTML-graphic** — een kant-en-klare interactieve graphic als één
  zelfstandig HTML-bestand. Het bestand gaat in het document mee, net als de
  foto's, en speelt af in een iframe met `sandbox="allow-scripts"` via
  `srcdoc`: de scripts draaien in een eigen, naamloze herkomst en kunnen niet
  bij de editor, de bewaarde mappen of de pagina van het artikel. Beeldvullend
  of met datum en kop van de kaart erboven; ook met een eigen achtergrond.
- **Vergelijken** — twee beelden met één tekst, twee beelden met twee teksten,
  of één beeld met twee teksten. Beide beelden krijgen altijd dezelfde maat en
  beide tekstblokken ook; is de ene tekst korter, dan blijft er onderin ruimte
  over in plaats van dat het beeld ernaast groter wordt. Elke helft kan een
  eigen gekleurd vlak krijgen, zodat het verschil ook in kleur te zien is.
  Op een telefoon komt alles onder elkaar, en dan staat elke tekst direct
  onder zijn eigen foto: foto, tekst, foto, tekst.
- **Tekstopmaak** — vet, cursief, dun, en losse woorden in een kleur: wit en
  donkerblauw om terug te keren naar gewoon, de zes merkkleuren, en de zes
  zachte tinten uit de huisstijl als nuance. Geplakte tekst uit Word komt
  binnen als kale tekst.
- **Aanwijzers op het beeld, in drie smaken** — een punt met lijn en
  tekstballon; alleen een punt (of een eigen geüploade picto) als markering;
  of een los tekstblok zonder punt en lijn. De maat van punt en picto is per
  aanwijzer in te stellen, van half tot drie keer zo groot. Anker en ballon sleep je elk vrij
  naar hun plek. Alle posities staan in fracties, dus alles klopt op elk
  schermformaat. Ditzelfde mechanisme dient straks voor een aanklikbare kaart
  van Overijssel en voor toelichtingen op een grafiek.
- **Beeld bijstellen** — brandpunt slepen, inzoomen, doorzichtigheid,
  belichting, contrast en verzadiging. De foto zelf wordt daarbij nooit
  aangeraakt; alleen de instellingen worden bewaard.
- **Verticaal scrollen met duw-overgang** — de kaarten duwen elkaar omhoog,
  zoals de overgang 'duwen' in PowerPoint. Loslaten betekent altijd op een
  hele kaart landen; het verhaal blijft nooit tussen twee kaarten in hangen.
- **Of als filmstrip** — dezelfde kaarten naast elkaar; de lezer bladert
  zijwaarts met vegen, het muiswiel, de pijlknoppen of de as. Wisselen van
  vorm is één klik in het Tijdlijn-paneel en raakt de inhoud niet aan: een
  verticale tijdlijn zet je om zonder iets opnieuw in te voeren, en net zo
  makkelijk weer terug. In deze vorm ligt de as boven of onder; op een smal
  scherm reist één datumchipje mee in plaats van alle datums naast elkaar.
- **Citaat in drie vormen** — *over de foto*: de foto wordt gedimd om de tekst
  leesbaar te houden. *In een kader*: de foto blijft vol in kleur en het citaat
  krijgt een eigen vlak dat je over de foto versleept, zodat het gezicht waar
  het over gaat vrij blijft. *Naast elkaar*: citaat en foto elk in een eigen
  kader — links, rechts, boven of onder — op een gekleurd vlak. Bij de laatste
  twee kun je een dunne lijn om de kaders zetten; de hoeken zijn licht
  afgerond. Op een telefoon komen de kaders altijd onder elkaar.
- **Tekst past altijd** — de lezer scrolt alleen door het verhaal, nooit
  binnen een kaart. Past de inhoud niet, dan wordt de tekst stapsgewijs iets
  verkleind tot hij past, met een ondergrens.
- **De as** — links, rechts, boven, onder of verborgen. Aanklikbaar, met
  voortgangsbalk en teller.
- **Kleuren uit de huisstijl** — geen vrije kleurkiezer maar een staalkaart met
  de kleuren van RTV Oost. Je kiest achtergrond, tekst en accent; de zachte
  tekstkleur en de lijn van de as worden daaruit berekend, zodat er geen
  onleesbare combinatie te maken valt. De editor toont het contrast erbij.
- **Ongedaan maken** — twintig stappen terug, en weer vooruit (Ctrl+Z /
  Ctrl+Shift+Z).
- **Bekijken** — de tijdlijn schermvullend, zoals het publiek hem straks ziet.
  Escape sluit hem weer.
- **Help** — de gebruiksaanwijzing in de editor zelf: de werkwijze, het
  publiceren, de eenmalige inrichting en de sneltoetsen.
- **Opslaan en openen** — één bestand met alles erin (Ctrl+S), of onder een
  andere naam met *Opslaan als…* (Ctrl+Shift+S). De eerste keer vraagt de
  editor waar: wijs de gedeelde werkmap aan en daarna is opslaan één klik
  rechtstreeks in die map (Chrome en Edge; anders downloaden). De naam boven
  in de balk bepaalt hoe het bestand gaat heten; sla je op zonder naam, dan
  wordt er eerst om gevraagd. Tussentijds bewaart de editor automatisch, zodat
  een dichtgeklapte laptop niets kost.
- **Exporteren voor de site** — de knop *Embed* maakt van je tijdlijn één
  HTML-bestand met alles erin: de speler, je foto's en de fonts. Dat bestand
  zet je op de webserver en haal je met een iframe in een artikel. Geen server,
  geen database, geen tweede bestand dat mee moet.
- **Kijkcijfers** — elke gepubliceerde tijdlijn meldt aan PostHog (EU) hoe vaak
  hij bekeken is en hoeveel mensen 15 seconden en 1 minuut keken. Zie
  *Kijkcijfers* hieronder.

## Een tijdlijn op de site zetten

De knop **Embed** bouwt één HTML-bestand, vernoemd naar je tijdlijn —
bijvoorbeeld `droogte-in-overijssel.html`. Daar zit alles in wat nodig is om
hem te tonen, dus hij kan los op elke webserver staan. De dialoog biedt twee
wegen:

**Zet in de tijdlijnenmap** — de eenvoudige werkwijze, zonder server of
database. ICT zet één map klaar die door de webserver wordt geserveerd en die
op de redactie-pc's bereikbaar is (bijvoorbeeld als netwerkschijf). De eerste
keer wijs je die map aan; daarna is publiceren één klik. Dezelfde tijdlijn
nog eens publiceren vervangt de oude versie. Werkt in Chrome en Edge; andere
browsers gebruiken de downloadknop.

**Download het bestand** — voor wie het zelf naar ICT stuurt, of een andere
browser gebruikt.

Vul in de dialoog één keer het adres van de tijdlijnenmap in (vraag het aan
ICT, bijvoorbeeld `https://rtvoost.nl/tijdlijnen`); de editor onthoudt het en
de embed-code is dan meteen compleet om te plakken:

1. Publiceer (of laat ICT het bestand in de map zetten).
2. Plak dit in het artikel:

```html
<iframe
  src="https://rtvoost.nl/tijdlijnen/de-wolf-in-overijssel.html"
  title="Tijdlijn: De wolf in Overijssel"
  loading="lazy"
  allow="fullscreen; autoplay"
  allowfullscreen
  style="width:100%; aspect-ratio:16/10; min-height:520px; border:0;"
></iframe>
```

De editor toont deze regels na het exporteren, met een knop om ze te kopiëren.

Een iframe groeit niet mee met zijn inhoud, en dat is hier de bedoeling: de
tijdlijn is een vak waarin de lezer scrolt, niet iets dat over de volle lengte
van het artikel uitrolt. De kaarten passen zich aan de maat van dat vak aan —
een smal vak levert vanzelf de mobiele indeling op.

Reken op ongeveer anderhalve tot twee megabyte voor een dossier van zeven
foto's. Met `loading="lazy"` laadt het bestand pas als de lezer in de buurt
komt.

Let op: wat je exporteert wordt gepubliceerd. Het voorbeelddossier bevat foto's
van derden en is testmateriaal — daar hoort eigen of gelicentieerd beeld in
voordat er iets online gaat.

## Kijkcijfers

Elke tijdlijn die via *Embed* wordt gemaakt, meet zelf hoe hij bekeken wordt.
Per bezoek gaan er hooguit drie berichten naar PostHog Cloud (EU):

| Event | Wanneer | Belangrijkste kenmerken |
| --- | --- | --- |
| `$pageview` | de tijdlijn komt voor het eerst in beeld | `tijdlijn`, `bestand`, `vorm`, `kaarten` |
| `tijdlijn_kijktijd` | na 15 en na 60 seconden kijken | idem, plus `seconden` (15 of 60) |

`tijdlijn` is de naam boven in de editor; `bestand` de bestandsnaam op de
server. Alleen echte kijktijd telt: het tabblad is zichtbaar én minstens de
helft van de tijdlijn staat in beeld (belangrijk als hij als iframe midden in
een artikel staat). Er is geen bibliotheek, geen cookie en geen opslag op het
apparaat: elk bezoek krijgt een willekeurig nummer dat nergens bewaard wordt,
en de events gaan zonder persoonsprofiel (`$process_person_profile: false`).
Een funnel *weergave → 15 s → 1 min* werkt daardoor per bezoek.

**De sleutel.** De meting heeft de *Project API key* van PostHog nodig (begint
met `phc_`). Die is publiek: hij kan alleen gegevens versturen, niet uitlezen.
Hij wordt bij het bouwen ingevuld uit de omgevingsvariabele
`VITE_POSTHOG_KEY`; de standaardwaarde staat in `src/meting/instellingen.ts`.
Zonder sleutel, of met de voorbeeldwaarde, verstuurt een tijdlijn niets en
werkt hij gewoon. Een tijdlijn die je als bestand op je eigen computer opent,
meet ook niets.

**Controleren.** Naast de editor staat `meettest.html` (bijvoorbeeld
`…vercel.app/meettest.html`): een proeftijdlijn met de naam *Meettest*. Open
hem, en in PostHog onder *Activity* verschijnt binnen een paar seconden een
`$pageview`, na 15 seconden kijken een `tijdlijn_kijktijd`.

Let op: de meting komt in het tijdlijnbestand op het moment van exporteren.
Een tijdlijn die al online stond, meet pas als hij opnieuw gepubliceerd is
met een editor waarin de sleutel staat.

## De map `voorbeelden/`

Voor het testen van de inbedding, zonder eerst zelf iets te exporteren:

- `droogte-in-overijssel.html` — het voorbeelddossier als kant-en-klaar,
  zelfstandig embed-bestand, precies wat de knop *Embed* oplevert.
- `testpagina.html` — een nagebootst artikel met de tijdlijn erin.

Zet die twee samen in één map op een webserver en open de testpagina: zo test
een beheerder de hele keten (serveren, iframe, scrollgedrag) in één keer.

## Online zetten met Vercel

De editor is een gewone statische site: geen server, geen database.
`vercel.json` staat klaar met de juiste instellingen (Vite, build naar
`dist/`, alle paden terug naar `index.html`). De enige omgevingsvariabele is
`VITE_POSTHOG_KEY` voor de kijkcijfers (zie hierboven): vul die in onder
*Settings → Environment Variables* en deploy daarna opnieuw.

1. Ga naar [vercel.com/new](https://vercel.com/new) en kies deze repository.
2. Vercel herkent Vite zelf; de instellingen uit `vercel.json` worden gebruikt.
   Er hoeft niets ingevuld te worden.
3. Klik op **Deploy**.

Vanaf dan levert elke push naar `main` een nieuwe versie op, en krijgt elke
pull request een eigen voorbeeldlink.

Let op: de editor bewaart tijdlijnen als bestand op je eigen computer, niet op
de server. Iedereen die de link opent, begint met een leeg document. Voor een
gedeelde bibliotheek is de database nodig die we later met een ICT-collega
bouwen.

## Openen zonder iets te installeren

Download `dist-singlefile/index.html` en open het met een dubbelklik. Alles zit
in dat ene bestand: de fonts, het voorbeelddossier en het programma zelf. Er is
geen internetverbinding en geen installatie nodig.

## Voor de beheerder

Zelf hosten op een eigen server, met de eisen die daarbij horen: zie
[HOSTING.md](HOSTING.md).

## Zelf bouwen of doorontwikkelen

Hiervoor is [Node.js](https://nodejs.org) 20 of nieuwer nodig.

```bash
npm install
npm run dev          # editor op http://localhost:5173
npm run build        # kijk-pagina + gewone site in dist/
npm run build:viewer # alleen de kijk-pagina, in dist-viewer/
npm run build:single # één zelfstandig bestand in dist-singlefile/
npm run typecheck    # controleert de types
```

Rooktest, die controleert of de kern nog werkt:

```bash
npm install --save-dev playwright
node scripts/smoke.mjs                          # test dist-singlefile/index.html
node scripts/smoke.mjs http://localhost:5173/   # test de draaiende editor
```

## Hoe het in elkaar zit

Alles rust op één idee: een tijdlijn is een **document** — een lijst kaarten met
datums, teksten, beeld en instellingen. De vormgeving zit niet vast in dat
document maar wordt eroverheen gelegd. Daardoor kun je van vorm wisselen zonder
iets opnieuw in te voeren, en blijft een gepubliceerde tijdlijn werken ook als
de editor later wordt verbouwd.

```
src/
  model/      het document en de regels eromheen
    types.ts      hoe een tijdlijn en een kaart eruitzien
    dates.ts      datums met wisselende nauwkeurigheid, sorteren en tonen
    doc.ts        aanmaken, sorteren, inlezen van oudere bestanden
    image.ts      foto's inlezen, verkleinen en waarschuwen
    history.ts    ongedaan maken
    storage.ts    opslaan, openen, tussentijds bewaren
    contrast.ts   contrastcontrole volgens WCAG
    demo.ts       laadt het voorbeeldbestand achter de knop Voorbeeld
  player/     wat de kijker ziet
  viewer/     de kijk-pagina: alleen de speler, voor de embed
  ui/         wat de redacteur bedient
  styles/     huisstijl-tokens, editor en speler
```

### Keuzes die uitleg verdienen

**De embed is een sjabloon met een gaatje.** De kijk-pagina wordt apart
gebouwd tot één zelfstandig HTML-bestand met een leeg script-blok erin. De
editor leest dat bestand in als tekst en vult bij het exporteren het blok met
jouw tijdlijn. Daarom bouwt `npm run build` eerst de kijk-pagina en dan pas de
editor. Foto's die nog een verwijzing zijn — het voorbeelddossier — worden bij
het exporteren alsnog in het bestand opgenomen; anders zie je pas dat ze kapot
zijn als de tijdlijn online staat.

**Foto's zitten in het document.** Er is geen koppeling met de beeldbank, dus
een foto wordt als `data:`-URL in het bestand opgeslagen. Om te voorkomen dat
dat onwerkbaar wordt, verkleint de editor bij het inplakken alles wat groter is
dan 1920 pixels. Is een foto al kleiner, dan blijft hij onaangeroerd: opnieuw
coderen zou alleen kwaliteit kosten.

**Het scrollen blijft van de browser.** De duw-overgang wordt aangedreven door
de scrollpositie, niet door het scrollen over te nemen. Dat houdt
toetsenbordbediening, schermlezers en het gevoel van controle intact. Bij
bezoekers die aangeven zo min mogelijk beweging te willen zien, gaat de
overgang vanzelf uit.

**Datums mogen onvolledig zijn.** `1953`, `maart 2024` en `29 oktober, 06:30`
zijn alle drie geldig. Wat je invult is wat de kijker ziet. Vallen twee
momenten op dezelfde dag — zoals de twee artikelen van 13 maart in het
voorbeelddossier — dan krijgen ze allebei hun tijdstip erbij, zodat de as geen
twee identieke stops toont.

**Bijschrift en rechten zijn losse velden.** In de bron zaten ze aan elkaar
geplakt (`…niet waarschijnlijk.© Oost / Ingestuurd`). Hier niet.

## Het voorbeelddossier

Onder de knop *Voorbeeld* zit **Droogte in Overijssel**: acht momenten tussen 31
juli en 19 augustus, met eigen beeld van de redactie. Het staat erin om de
editor te vullen met koppen van echte lengte, twee momenten op dezelfde dag, en
kaarten die de nieuwere vormen laten zien — een citaat naast de foto, en een
vergelijking met een gekleurd vlak per helft. Wie een eigen tijdlijn begint,
gooit het weg met *Nieuw*.

### Het voorbeeld vervangen

Het voorbeeld is een gewoon tijdlijnbestand — precies wat de knop *Opslaan*
oplevert. Omwisselen gaat zo:

1. Maak in de editor de tijdlijn die het voorbeeld moet worden, met eigen beeld.
2. Klik op **Opslaan**. Je krijgt een bestand als `mijn-dossier.tijdlijn.json`.
3. Zet dat bestand in de repo op `src/assets/voorbeeld.tijdlijn.json`, over het
   bestaande heen.
4. Bouw opnieuw: `npm run build`.

Meer is het niet: geen code aanpassen, geen foto's apart klaarzetten. De foto's
zitten al in het bestand, en de knop *Voorbeeld* leest het door dezelfde
controle als elk ander bestand dat je opent.

Het bestand wordt pas opgehaald als iemand op *Voorbeeld* drukt, dus een groot
voorbeeld vertraagt het openen van de editor niet.

## Nog niet gebouwd

De drie andere tijdlijnvormen (duo-cards, magazine, headlines), links in de
lopende tekst, knoppen onder de tekst, hoofdstukken, het inklappen van lege
perioden, en video.
