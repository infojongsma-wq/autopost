/**
 * De gebruiksaanwijzing achter de Help-knop.
 *
 * Alles wat eerder als aanwijzing door de schermen zelf zwierf — hoe de
 * eenmalige inrichting werkt, wat je aan de beheerder vraagt — staat hier bij
 * elkaar. De schermen houden alleen nog uitleg die over de knop zelf gaat.
 */
export function HulpInhoud() {
  return (
    <div className="hulp">
      <section>
        <h3>Zo werkt het</h3>
        <p>
          Een tijdlijn is een stapel <strong>momenten</strong>. Elk moment is een
          kaart met een datum, een kop, tekst en beeld; de volgorde volgt vanzelf
          uit de datums, tenzij je hem zelf bepaalt (zie hieronder). Links voeg
          je momenten toe en kies je welke je bewerkt, in het midden zie je
          meteen het resultaat, rechts staan drie panelen:
          <strong> Inhoud</strong> (wat er op de kaart staat), <strong>Kaart</strong>{' '}
          (kleuren van deze ene kaart) en <strong>Tijdlijn</strong> (vorm, as en
          kleuren van het geheel).
        </p>
        <p>
          Via <em>Soort kaart</em> wissel je tussen titelkaart, beeld met tekst,
          citaat, graphic, grafiek, vergelijken en meer — zonder je invulwerk
          kwijt te raken. Ook van vorm wisselen (verticaal of filmstrip) verandert
          niets aan de inhoud.
        </p>
        <p>
          Scrol je in de voorvertoning naar een andere kaart, dan springt de
          selectie links mee en kun je meteen bewerken wat je voor je ziet. Andersom
          werkt het ook: klik links een moment aan en de voorvertoning gaat erheen.
        </p>
      </section>

      <section>
        <h3>De volgorde zelf bepalen</h3>
        <p>
          Sleep een moment in de lijst links naar een andere plek. Vanaf dan
          bepaal jij de volgorde en niet de datum: elk moment staat waar je het
          neerzet, en de datums blijven gewoon op de as staan. Bovenaan de lijst
          staat dan <em>Eigen volgorde</em>, met een knop <strong>Op datum zetten</strong>{' '}
          om alles weer op volgorde van datum te zetten. Dezelfde keuze staat in
          het paneel <strong>Tijdlijn</strong> onder <em>Volgorde</em>.
        </p>
        <p>
          Slepen kan met de muis op het hele moment, op een tablet via het
          greepje links van het moment, en met het toetsenbord: zet de focus op
          een moment en druk <kbd>Alt</kbd> met <kbd>↑</kbd> of <kbd>↓</kbd>. Een
          nieuw moment komt bij een eigen volgorde direct na het moment dat je
          geselecteerd had. De titelkaart staat altijd bovenaan.
        </p>
      </section>

      <section>
        <h3>Grafieken</h3>
        <p>
          Er zijn drie soorten. Een <strong>graphic</strong> is een afbeelding,
          bijvoorbeeld een infographic die de vormgeving al gemaakt heeft. Een{' '}
          <strong>HTML-graphic</strong> is een kant-en-klare interactieve graphic
          als HTML-bestand (zie hieronder). Een <strong>grafiek</strong> maak je
          in de editor zelf: je voert de cijfers
          in en de tijdlijn tekent hem, in de huisstijl en in de kleuren van de
          tijdlijn. De lezer kan met de muis of een vinger een staaf of punt
          aanwijzen en ziet dan de precieze waarde; de staven groeien uit de as
          zodra de kaart in beeld komt.
        </p>
        <p>
          Kies bij <em>Soort kaart</em> voor <strong>Grafiek</strong> en dan
          kolommen (voor jaren of maanden), staven (voor namen, zoals gemeenten),
          een lijn (voor een verloop), een <strong>cirkel</strong> of een{' '}
          <strong>donut</strong> (voor de delen van een geheel, zoals een
          verkiezingsuitslag). Heb je de cijfers in Excel of Google
          Sheets? Selecteer de cellen, kopieer, klik in de tabel en plak: de
          eerste kolom wordt de labels, de eerste rij de namen van de reeksen.
          Hooguit drie reeksen per grafiek, zoals de huisstijl voorschrijft.
        </p>
        <p>
          Een cirkel of donut gebruikt één kolom met cijfers: elk label is een
          deel, met zijn aandeel in het geheel erbij. Het eerste deel begint
          bovenaan; de delen lopen met de klok mee, in de volgorde van de tabel.
          Een getal van nul of lager krijgt geen deel. Meer dan acht delen zijn
          lastig te onderscheiden: vat de kleinste samen onder ‘Overig’. Bij een
          donut staat het totaal in het gat; wijs je een deel aan, dan staat
          daar dat deel. De kleuren kiest de editor zelf, passend bij de
          achtergrond; met <em>Uitlichten</em> krijgt één deel de volle kleur.
        </p>
        <p>
          Vul altijd de <strong>bron</strong> in; die komt rechtsonder als
          ‘Bron: …’. Met <em>Uitlichten</em> zet je één staaf in de volle kleur
          en de rest gedempt — handig om te laten zien waar het om gaat. Onder{' '}
          <em>Achtergrond van de kaart</em> geef je de grafiek een eigen kleur;
          tekst, as en de kleuren van de staven passen zich daar vanzelf op aan.
        </p>
        <p>
          Een foto bij de grafiek is niet verplicht. Voeg je er een toe onder{' '}
          <em>Foto (niet verplicht)</em>, dan kies je de plek: links of rechts
          naast de grafiek in een eigen kader (op een telefoon komt hij erboven),
          of achter de grafiek, gedimd zodat de cijfers leesbaar blijven.
          Brandpunt, uitsnede, rechten en aanwijzers werken net als bij andere
          foto's. Met <em>Verwijder</em> is de foto weer weg.
        </p>
        <p>
          Naast de korte <em>Inleiding</em> boven de grafiek kun je een{' '}
          <strong>tekstblok</strong> toevoegen, voor uitleg of een conclusie. Kies
          links of rechts naast de grafiek, of onder de grafiek. Staat er al een
          foto naast, dan komt het tekstblok onder die foto. Is de tekst te lang,
          dan wordt hij iets kleiner gezet; op een telefoon komt het blok onder
          de grafiek. Leeg laten betekent: geen tekstblok.
        </p>
        <p>
          <strong>HTML-graphic:</strong> kies bij <em>Soort kaart</em> voor{' '}
          <strong>HTML-graphic</strong> en kies het bestand, of sleep het op het
          vak. Het moet één zelfstandig bestand zijn met alles erin (lettertypes,
          beelden, scripts), zoals de interactieve graphics van de vormgeving.
          Het bestand gaat in de tijdlijn zelf mee; je hoeft het niet apart te
          bewaren of te uploaden. De graphic draait afgeschermd en kan niets in
          de editor of op de site aanraken. <em>Beeldvullend</em> geeft hem de
          hele kaart; <em>Met datum en kop</em> zet die van de kaart erboven.
          Haalt de graphic iets van internet, dan meldt de editor dat: zulke
          onderdelen werken alleen zolang die bron bestaat. De graphic laadt pas
          als zijn kaart in beeld komt, zodat de lezer een eventuele intro ziet.
          In de filmstrip klikt de lezer eerst één keer op de graphic om hem te
          bedienen; zo blijft het muiswiel daarboven gewoon kaarten bladeren.
        </p>
      </section>

      <section>
        <h3>Video</h3>
        <p>
          Kies bij <em>Soort kaart</em> voor <strong>Video</strong>. Je kunt er een
          kop en tekst bij zetten, en de video onder of naast de tekst plaatsen.
        </p>
        <ul>
          <li>
            <strong>Video (mp4)</strong>: hooguit 12 seconden en 8 MB. Is het
            bestand te lang of te zwaar, dan zegt de editor dat meteen; knip hem
            dan in bij het exporteren. De video speelt één keer en blijft op het
            laatste beeld staan. Het geluid staat standaard uit; de lezer kan het
            met het knopje aanzetten.
          </li>
          <li>
            <strong>YouTube</strong>: plak de gewone link van de video. In de
            tijdlijn staat een afspeelknop; pas als de lezer klikt, laadt YouTube.
            Je kunt daar een eigen <em>omslagfoto</em> onder zetten, bijvoorbeeld
            een beeld uit de video: die foto staat op de kaart met de afspeelknop
            eroverheen.
            Zo blijft de tijdlijn snel en wordt er niets geladen van mensen die de
            video niet bekijken. De video speelt in de kaart zelf, zodat de lezer
            in het verhaal blijft; onder de video staat ook een link om hem op
            YouTube te openen. Werkt het afspelen in de voorvertoning niet (fout
            153), probeer het dan in de gepubliceerde tijdlijn: YouTube weigert
            soms bestanden die rechtstreeks van de computer geopend worden.
          </li>
        </ul>
      </section>

      <section>
        <h3>Linkknop</h3>
        <p>
          Elke kaart kan een knop krijgen onder <em>Linkknop</em> in het
          Inhoud-paneel. Vul het webadres in (bijvoorbeeld een artikel op
          rtvoost.nl); de pagina opent in een nieuw tabblad. Standaard staat de
          knop linksonder met de tekst ‘Lees meer’. Je kunt hem rechtsonder zetten
          en de tekst veranderen. Laat het webadres leeg als je geen knop wilt.
        </p>
      </section>

      <section>
        <h3>De regel boven de kop en de tijdlijn</h3>
        <p>
          Boven de kop staat standaard de datum. Per kaart kies je bij{' '}
          <em>Boven de kop</em> iets anders: een eigen tekst (bij een
          sportdossier bijvoorbeeld ‘Voetbal’, ‘Schaatsen’ of ‘Wielrennen’), de
          datum, of niets. Voor de hele tijdlijn kies je bij <em>Tijdlijn</em> of
          de datum standaard boven de kop staat, en wat bij de punten van de
          tijdlijn staat: datums, alleen stippen of nummers. De tijdlijn kun je
          ook helemaal verbergen. De datum blijft altijd de volgorde bepalen,
          ook als je hem nergens laat zien.
        </p>
      </section>

      <section>
        <h3>Opslaan en verder werken</h3>
        <p>
          <strong>Opslaan</strong> maakt één bestand (<code>naam.tijdlijn.json</code>)
          met alles erin, ook de foto's. De eerste keer vraagt de editor waar je
          wilt opslaan: wijs de gedeelde <strong>werkmap</strong> van de redactie
          aan, en daarna is opslaan één klik rechtstreeks in die map. Met{' '}
          <strong>Openen</strong> werk jij of een collega er later aan verder.
          Liever gewoon downloaden? Dat kan ook, desgewenst voortaan altijd; in
          het venster <em>Opslaan als…</em> staat waar het opslaan nu heen gaat
          en kun je het wijzigen.
        </p>
        <p>
          Tussendoor bewaart de editor automatisch in de browser, zodat een
          dichtgeklapte laptop niets kost — maar het bestand is de echte kopie.
        </p>
        <p>
          Let op: werken twee mensen tegelijk aan hetzelfde bestand, dan wint
          degene die het laatst opslaat. Spreek af wie het dossier heeft.
        </p>
      </section>

      <section>
        <h3>Publiceren</h3>
        <p>
          Klik op <strong>Embed</strong> en dan <strong>Zet in de tijdlijnenmap</strong>.
          Daarna <strong>Kopieer de code</strong> en plak die in het artikel.
          Dezelfde tijdlijn nog eens publiceren vervangt de oude versie — zo werk
          je ook een gepubliceerd dossier bij.
        </p>
        <p>
          <strong>Eenmalig instellen</strong> (per computer): wijs bij de eerste
          keer publiceren de tijdlijnenmap aan die de beheerder heeft klaargezet,
          en vul het webadres van die map in (vraag het de beheerder,
          bijvoorbeeld <code>https://rtvoost.nl/tijdlijnen</code>). De editor
          onthoudt allebei; daarna is publiceren één klik en is de plak-code
          meteen compleet.
        </p>
        <p>
          Rechtstreeks in de map zetten werkt in Chrome en Edge. In andere
          browsers gebruik je <em>Download het bestand</em> en zet je (of de
          beheerder) het zelf in de map.
        </p>
        <p>
          <strong>Kijkcijfers.</strong> Een gepubliceerde tijdlijn telt hoe vaak
          hij bekeken is, en hoeveel mensen 15 seconden en 1 minuut keken. Dat
          zie je in PostHog, per tijdlijn onder zijn naam. Alleen echte kijktijd
          telt: het tabblad is open én de tijdlijn staat in beeld. Er worden
          geen cookies gebruikt en er wordt niets op het apparaat van de lezer
          bewaard. De editor zelf en de voorvertoning meten niets. Een tijdlijn
          die al online stond, meet pas na opnieuw publiceren.
        </p>
      </section>

      <section>
        <h3>Sneltoetsen</h3>
        <table>
          <tbody>
            <tr><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>Opslaan</td></tr>
            <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd></td><td>Opslaan als…</td></tr>
            <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>Ongedaan maken (tot 20 stappen)</td></tr>
            <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd></td><td>Opnieuw</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Venster of voorvertoning sluiten</td></tr>
            <tr><td><kbd>←</kbd> <kbd>→</kbd> / <kbd>↑</kbd> <kbd>↓</kbd></td><td>Door de tijdlijn bladeren (in de speler)</td></tr>
            <tr><td><kbd>Home</kbd> / <kbd>End</kbd></td><td>Naar het begin of einde van de tijdlijn</td></tr>
            <tr><td><kbd>Alt</kbd>+<kbd>↑</kbd> / <kbd>↓</kbd></td><td>Geselecteerd moment een plek omhoog of omlaag (in de lijst)</td></tr>
            <tr><td><kbd>Enter</kbd></td><td>Naar de cel eronder (in de cijfertabel van een grafiek)</td></tr>
          </tbody>
        </table>
      </section>

      <section>
        <h3>Goed om te weten</h3>
        <ul>
          <li>
            Aanwijzers op een foto (punt, picto of tekstballon) versleep je in het
            kleine fotootje in het Inhoud-paneel; anker en ballon kunnen elk een
            eigen plek krijgen.
          </li>
          <li>
            Alles wat je plaatst staat in fracties van het beeld, dus het klopt op
            elk schermformaat — de knoppen Desktop, Tablet en Mobiel boven de
            voorvertoning laten dat zien.
          </li>
          <li>
            Het voorbeelddossier achter <em>Voorbeeld</em> is oefenmateriaal. Een
            eigen tijdlijn begin je met <em>Nieuw</em>.
          </li>
          <li>
            Voor de beheerder: de technische inrichting (server, mappen, adres)
            staat beschreven in <code>HOSTING.md</code> in de projectmap.
          </li>
        </ul>
      </section>
    </div>
  )
}
