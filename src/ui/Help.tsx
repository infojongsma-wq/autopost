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
          uit de datums. Links voeg je momenten toe en kies je welke je bewerkt,
          in het midden zie je meteen het resultaat, rechts staan drie panelen:
          <strong> Inhoud</strong> (wat er op de kaart staat), <strong>Kaart</strong>{' '}
          (kleuren van deze ene kaart) en <strong>Tijdlijn</strong> (vorm, as en
          kleuren van het geheel).
        </p>
        <p>
          Via <em>Soort kaart</em> wissel je tussen titelkaart, beeld met tekst,
          citaat, graphic, vergelijken en meer — zonder je invulwerk kwijt te
          raken. Ook van vorm wisselen (verticaal of filmstrip) verandert niets
          aan de inhoud.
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
