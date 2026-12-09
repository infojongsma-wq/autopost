import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Card, HtmlGraphic, Media, Theme } from '../model/types'
import { formatDate } from '../model/dates'
import { platteTekst, sanitizeRich } from '../model/richtext'
import { afgeleid, OOST_BLAUW, rgba, tekstVoor } from '../model/palette'
import { contrastRatio } from '../model/contrast'
import { mediaStyle, creditLine } from './media'
import { Grafiek } from './Grafiek'
import { bovenregelTekst, kaartThema } from '../model/doc'
import { knopTekst, leesLink } from '../model/link'
import { VideoSpeler, YouTubeSpeler } from './VideoSpeler'

interface Props {
  card: Card
  theme: Theme
  /** Toont het tijdstip; wordt bepaald door de as, zodat kaart en as
   *  hetzelfde vertellen. */
  showTime: boolean
  /** Staat de kaart (deels) in beeld? Een HTML-graphic laadt pas dan: zo
   *  speelt zijn intro voor de lezer, en kan een verborgen graphic niets doen. */
  inBeeld?: boolean
  /** Staat boven de kop standaard de datum? Een kaart kan dat zelf overrulen. */
  datumInKaart?: boolean
}

/**
 * Eén kaart, in de vorm die bij zijn type hoort.
 *
 * Elk type vult dezelfde ruimte maar verdeelt hem anders. De kaart weet niets
 * van scrollen of van de as — dat zit in de speler eromheen.
 */
export function CardView({ card, theme, showTime, inBeeld = true, datumInKaart = true }: Props) {
  // Wat er boven de kop staat: de datum, een eigen woord of niets.
  const datum = bovenregelTekst(card, formatDate(card.date, showTime), datumInKaart)

  const kaart = (() => {
    switch (card.type) {
      case 'title':
        return <TitleCard card={card} theme={theme} />
      case 'image':
        return <ImageOnlyCard card={card} theme={theme} />
      case 'text':
        return <TextCard card={card} theme={theme} datum={datum} />
      case 'quote':
        return <QuoteCard card={card} theme={theme} datum={datum} />
      case 'graphic':
        return <GraphicCard card={card} theme={theme} datum={datum} />
      case 'compare':
        return <CompareCard card={card} theme={theme} datum={datum} />
      case 'chart':
        return <ChartCard card={card} theme={theme} datum={datum} />
      case 'html':
        return <HtmlCard card={card} theme={theme} datum={datum} inBeeld={inBeeld} />
      case 'video':
        return <VideoCard card={card} theme={theme} datum={datum} inBeeld={inBeeld} />
      case 'image-text':
      default:
        return <ImageTextCard card={card} theme={theme} datum={datum} />
    }
  })()

  return <MetKnop card={card} theme={theme}>{kaart}</MetKnop>
}

/**
 * De linkknop onderaan een kaart, op elke soort kaart.
 *
 * Staat er geen (geldig) adres, dan blijft de kaart ongemoeid. Anders komt er
 * een rij onderaan vrij te staan, zodat de knop nooit over de tekst valt. Een
 * pil in Oost Blauw met witte letters; op een blauw vlak omgekeerd, want blauw
 * op blauw is niet te zien. Opent in een nieuw tabblad: de tijdlijn staat vaak
 * in een kader in een artikel, en daar zou een gewone link het hele artikel
 * vervangen.
 */
function MetKnop({ card, theme, children }: { card: Card; theme: Theme; children: ReactNode }) {
  const href = leesLink(card.linkUrl)
  if (!href) return <>{children}</>
  const blauwLeest = contrastRatio(OOST_BLAUW, kaartThema(card, theme).background) >= 3
  return (
    <div className="pc-slot heeft-knop">
      {children}
      <a
        className={`pc-knop is-${card.linkPlek} ${blauwLeest ? '' : 'is-omgekeerd'}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {knopTekst(card.linkTekst)}
        <span className="sr-only"> (opent in een nieuw tabblad)</span>
      </a>
    </div>
  )
}

/**
 * De binnenkolom van een kaart. De lezer scrolt alleen door het verhaal, nooit
 * binnen een kaart — dus geen eigen scrollbalkje. Past de inhoud niet, dan
 * wordt de tekst stap voor stap iets kleiner tot hij past, zoals een titeldia
 * in PowerPoint, met een ondergrens zodat het leesbaar blijft.
 */
function Inner({
  className = '',
  base = 'pc-inner',
  style,
  children,
}: {
  className?: string
  /** De grondklasse van het vlak dat moet passen. Standaard de hele kaart,
   *  maar bij een citaat in een kader is het kader zelf het vlak met een vaste
   *  maat — daar moet de tekst zich naar voegen, niet naar de kaart. */
  base?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const pas = () => {
      el.style.setProperty('--fit', '1')
      let f = 1
      while (el.scrollHeight > el.clientHeight + 1 && f > 0.68) {
        f = Math.max(0.68, Math.round((f - 0.05) * 100) / 100)
        el.style.setProperty('--fit', String(f))
      }
      // Past het ook op de kleinste maat niet, dan loopt het einde zacht weg
      // (zie de stijlbladen) in plaats van midden door een regel te breken.
      el.toggleAttribute('data-afgekapt', el.scrollHeight > el.clientHeight + 1)
    }
    pas()
    // Hermeten bij elk ander kaderformaat. De hele kaart verandert niet van
    // maat door --fit, dus daar lust dit niet. Een blok dat zich naar zijn
    // inhoud voegt — het tekstblok bij een grafiek — wordt na het verkleinen
    // zelf kleiner en merkt dan niet dat zijn vak groeit; daarom wordt dat vak
    // ook in de gaten gehouden.
    const observer = new ResizeObserver(pas)
    observer.observe(el)
    if (base !== 'pc-inner' && el.parentElement) observer.observe(el.parentElement)
    return () => observer.disconnect()
  })

  return (
    <div ref={ref} className={`${base} ${className}`.trim()} style={style}>
      {children}
    </div>
  )
}

function TitleCard({ card, theme }: { card: Card; theme: Theme }) {
  return (
    <article className="pc pc-title">
      {card.media && <Beeld media={card.media} theme={theme} veil="strong" />}
      <Inner className="pc-center">
        {/* Leeg label betekent: geen blokje. Eerder viel het hier terug op
            'Dossier', waardoor het onmogelijk was het weg te laten. */}
        {card.badge && (
          <span
            className="pc-badge"
            style={{ background: theme.accent, color: afgeleid(theme).onAccent }}
          >
            {card.badge}
          </span>
        )}
        <Kop card={card} niveau={1} />
        {card.subtitle && <p className="pc-standfirst">{card.subtitle}</p>}
        <p className="pc-hint" aria-hidden="true">
          Scrol om te beginnen
        </p>
      </Inner>
    </article>
  )
}

function ImageTextCard({
  card,
  theme,
  datum,
}: {
  card: Card
  theme: Theme
  datum: string
}) {
  const naast = card.textPlacement === 'beside'
  const onder = card.textPlacement === 'below'

  if (!card.media) {
    return <TextCard card={card} theme={theme} datum={datum} />
  }

  return (
    <article className={`pc pc-imagetext ${naast ? 'is-beside' : onder ? 'is-below' : 'is-over'}`}>
      <Beeld
        media={card.media}
        theme={theme}
        veil={onder || naast ? 'none' : 'soft'}
        ingekaderd={onder || naast}
      />
      <Inner>
        <Meta datum={datum} theme={theme} />
        <Kop card={card} />
        <Body html={card.body} kleur={card.bodyColor} />
        <Credit card={card} />
      </Inner>
    </article>
  )
}

function ImageOnlyCard({ card, theme }: { card: Card; theme: Theme }) {
  if (!card.media) return <Empty theme={theme} />
  return (
    <article className="pc pc-imageonly">
      <Beeld media={card.media} theme={theme} veil="none" />
      {creditLine(card.media) && (
        <div className="pc-inner pc-bottom">
          <Credit card={card} />
        </div>
      )}
    </article>
  )
}

function TextCard({ card, theme, datum }: { card: Card; theme: Theme; datum: string }) {
  return (
    <article className="pc pc-text">
      <Inner className="pc-middle">
        <Meta datum={datum} theme={theme} />
        <Kop card={card} />
        <Body html={card.body} lead kleur={card.bodyColor} />
      </Inner>
    </article>
  )
}

/**
 * Het citaat in drie vormen.
 *
 * - `over`  — de foto wordt gedimd, de tekst staat er los overheen.
 * - `kader` — de foto blijft vol in kleur en het citaat krijgt een eigen vlak
 *             dat je over de foto kunt verschuiven. Nodig omdat een citaat
 *             midden op de kaart nu juist het gezicht kan bedekken waar het
 *             over gaat.
 * - `naast` — citaat en foto staan elk in een eigen kader op een gekleurd
 *             vlak. De foto is dan geen achtergrond meer maar zelfstandig
 *             beeld, dus hij wordt niet gedimd en niet bijgesneden tot
 *             kaartformaat.
 */
function QuoteCard({ card, theme, datum }: { card: Card; theme: Theme; datum: string }) {
  // In een kader ligt de tekst niet op de tijdlijnkleur maar op de kleur van
  // het kader. Tekst én accent moeten dat volgen, anders staat het
  // aanhalingsteken in Oost Blauw op een blauw kader — onzichtbaar.
  const vlakThema: Theme = {
    ...theme,
    text: tekstVoor(card.quoteFrameColor),
    accent: accentOp(theme.accent, card.quoteFrameColor),
  }
  const inhoud = (
    <QuoteInhoud
      card={card}
      theme={card.quoteStyle === 'over' ? theme : vlakThema}
      datum={datum}
    />
  )

  if (card.quoteStyle === 'naast') {
    const lijn = lijnKleur(card, card.quoteBackdrop)
    return (
      <article
        className="pc pc-quote is-naast"
        style={{ background: card.quoteBackdrop, color: tekstVoor(card.quoteBackdrop) }}
      >
        <div className={`pc-quoteduo is-${card.quoteSide}`}>
          <div className="pc-quotefoto" style={omlijning(lijn)}>
            <MediaVak media={card.media} theme={theme} />
          </div>
          <Inner
            base="pc-quotepanel"
            style={{
              background: card.quoteFrameColor,
              color: tekstVoor(card.quoteFrameColor),
              ...omlijning(lijn),
            }}
          >
            {inhoud}
          </Inner>
        </div>
      </article>
    )
  }

  if (card.quoteStyle === 'kader') {
    const lijn = lijnKleur(card, card.quoteFrameColor)
    return (
      <article className="pc pc-quote is-kader">
        {card.media && <Beeld media={card.media} theme={theme} veil="none" />}
        <div className="pc-quotearea">
          <Inner
            base="pc-quotepanel"
            style={{
              background: card.quoteFrameColor,
              color: tekstVoor(card.quoteFrameColor),
              ...omlijning(lijn),
              ...kaderPlek(card.quoteBoxX, card.quoteBoxY),
            }}
          >
            {inhoud}
          </Inner>
        </div>
      </article>
    )
  }

  return (
    <article className="pc pc-quote">
      {card.media && <Beeld media={card.media} theme={theme} veil="strong" />}
      <Inner className="pc-middle">{inhoud}</Inner>
    </article>
  )
}

/**
 * De plek van het citaatkader, als fractie van het vrije vlak.
 *
 * De truc: verschuif het kader met dezelfde fractie als waarop je het zet. Bij
 * 0 staat het op 0% en schuift het 0% terug — tegen de linkerrand. Bij 1 staat
 * het op 100% en schuift het zijn volle breedte terug — tegen de rechterrand.
 * Bij 0,5 precies in het midden. Daardoor blijft het kader altijd binnen de
 * kaart, wat de breedte van het scherm ook is; met een gewone middelpunt-
 * positie zou het op een telefoon half buiten beeld vallen.
 */
function kaderPlek(x: number, y: number): CSSProperties {
  return {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    transform: `translate(${x * -100}%, ${y * -100}%)`,
  }
}

/**
 * De accentkleur zoals hij op dít vlak werkt.
 *
 * Het aanhalingsteken en de datumstip staan in de accentkleur van de tijdlijn.
 * Ligt daaronder een kader met een eigen kleur, dan kan die accentkleur
 * wegvallen: Oost Blauw op een blauw kader is niet te zien. Is het verschil te
 * klein — onder 3:1, de ondergrens die WCAG voor grote tekst en grafische
 * elementen aanhoudt — dan volgen ze de tekstkleur van het kader.
 */
function accentOp(accent: string, achtergrond: string): string {
  return contrastRatio(accent, achtergrond) >= 3 ? accent : tekstVoor(achtergrond)
}

/** De lijn om de kaders; null = geen lijn. */
function lijnKleur(card: Card, achtergrond: string): string | null {
  if (!card.quoteBorder) return null
  // Geen eigen kleur gekozen? Dan de tekstkleur van het vlak eronder, gedempt.
  // Zo is de lijn op een licht én op een donker kader te zien.
  return card.quoteBorderColor ?? rgba(tekstVoor(achtergrond), 0.28)
}

function omlijning(kleur: string | null): CSSProperties {
  return kleur ? { border: `1px solid ${kleur}` } : {}
}

/** De inhoud van een citaat, gelijk in alle drie de vormen. */
function QuoteInhoud({ card, theme, datum }: { card: Card; theme: Theme; datum: string }) {
  return (
    <>
      <Meta datum={datum} theme={theme} />
      <blockquote className="pc-quotetext">
        <span className="pc-quotemark" style={{ color: theme.accent }} aria-hidden="true">
          “
        </span>
        {card.body ? (
          <span dangerouslySetInnerHTML={{ __html: sanitizeRich(card.body) }} />
        ) : (
          card.title
        )}
      </blockquote>
      {card.quoteAttribution && <p className="pc-attrib">{card.quoteAttribution}</p>}
      <Credit card={card} />
    </>
  )
}

function GraphicCard({ card, theme, datum }: { card: Card; theme: Theme; datum: string }) {
  // Beeldvullend zet de grafiek over de hele kaart, met de tekst eroverheen —
  // goed voor een infographic die zelf al een achtergrond heeft. In een kader
  // krijgt hij een gekleurd vlak eromheen, met lucht.
  const vullend = card.graphicFit === 'vullend'

  if (vullend && card.media) {
    return (
      <article className="pc pc-graphic is-vullend">
        <Beeld media={card.media} theme={theme} veil="soft" fit="contain" />
        <Inner>
          <Meta datum={datum} theme={theme} />
          <Kop card={card} niveau={3} />
          <Credit card={card} />
        </Inner>
      </article>
    )
  }

  return (
    <article className="pc pc-graphic">
      <div className="pc-inner">
        <Meta datum={datum} theme={theme} />
        <Kop card={card} niveau={3} />
        {card.media ? (
          <div
            className="pc-graphicframe has-kader"
            style={{ background: card.graphicFrameColor }}
          >
            {/* 'contain': een grafiek in een kader mag nooit bijgesneden worden. */}
            <div className="pc-mediabox">
              <img
                src={card.media.src}
                alt={card.media.alt}
                style={mediaStyle(card.media, 'contain')}
              />
              <Aanwijzers media={card.media} theme={theme} fit="contain" />
            </div>
          </div>
        ) : (
          <Empty theme={theme} />
        )}
        <Credit card={card} />
      </div>
    </article>
  )
}

/**
 * Een grafiek uit cijfers. Kop en een korte inleiding erboven, de grafiek
 * neemt de rest van de kaart, de bron staat eronder — zoals de huisstijl het
 * voorschrijft.
 */
function ChartCard({ card, theme, datum }: { card: Card; theme: Theme; datum: string }) {
  // Met een eigen achtergrond rekent alles mee: tekst, as, en de kleuren van
  // de reeksen worden gekozen tegen dít vlak, niet tegen dat van de tijdlijn.
  const t = kaartThema(card, theme)
  const { kop, tekst } = leesbaar(card, t)
  const bron = card.chart.bron.trim()
  const foto = card.media
  const plek = foto ? card.chartFotoPlek : null
  const fotoNaast = plek === 'links' || plek === 'rechts'

  // Het tekstblok staat naast of onder de grafiek. Staat er al een foto
  // naast, dan deelt het diens kolom: drie kolommen naast elkaar laten de
  // grafiek te smal over.
  const tekstPlek = card.chartTekst && platteTekst(card.chartTekst).trim() ? card.chartTekstPlek : null
  const tekstNaast = tekstPlek === 'links' || tekstPlek === 'rechts'
  const zijde = fotoNaast ? plek : tekstNaast ? tekstPlek : null
  const tekstStijl = tekst ? { color: tekst } : undefined
  const tekstblok = (waar: 'naast' | 'onder') => (
    <Inner base="pc-charttekst" className={`is-${waar}`} style={tekstStijl}>
      <div className="pc-body" dangerouslySetInnerHTML={{ __html: sanitizeRich(card.chartTekst) }} />
    </Inner>
  )

  const stijl: CSSProperties = card.backdrop ? { background: t.background, color: t.text } : {}
  if (plek === 'achter') {
    // Een vlakke, dichte sluier in de kleur van déze kaart: geen verloop zoals
    // op een titelkaart, want de getallen staan over de hele hoogte. Zo blijft
    // ook kleine tekst leesbaar op Oost Blauw of rood, boven een lichte of
    // donkere plek in de foto.
    Object.assign(stijl, {
      ['--veil-1' as string]: rgba(t.background, 0.9),
      ['--veil-2' as string]: rgba(t.background, 0.9),
    })
  }

  return (
    <article
      className={`pc pc-chartkaart ${plek === 'achter' ? 'is-foto-achter' : ''} ${zijde ? `is-zij-${zijde}` : ''}`}
      style={stijl}
    >
      {/* Zonder aanwijzers: achter een grafiek zouden ballonnen en lijnen
          dwars door de staven lopen, en aanwijzen kan er niet. */}
      {foto && plek === 'achter' && (
        <Beeld media={{ ...foto, annotations: [] }} theme={t} veil="strong" />
      )}
      <div className="pc-inner">
        {zijde && (
          <div className={`pc-chartzij ${fotoNaast ? 'heeft-foto' : ''}`}>
            {foto && fotoNaast && (
              <figure className="pc-chartfoto">
                <div className="pc-mediabox">
                  <img src={foto.src} alt={foto.alt} style={mediaStyle(foto, 'cover')} />
                  <Aanwijzers media={foto} theme={t} fit="cover" />
                </div>
                <Credit card={card} />
              </figure>
            )}
            {tekstNaast && tekstblok('naast')}
          </div>
        )}
        <div className="pc-chartkolom">
          <Meta datum={datum} theme={t} />
          <Kop card={card} niveau={3} kleur={kop} />
          {card.body && (
            <p
              className="pc-body pc-chartintro"
              style={tekstStijl}
              dangerouslySetInnerHTML={{ __html: sanitizeRich(card.body) }}
            />
          )}
          <Grafiek chart={card.chart} theme={t} />
          {tekstPlek === 'onder' && tekstblok('onder')}
          {bron && (
            <p className="pc-credit pc-chartbron">
              {/^bron\b/i.test(bron) ? bron : `Bron: ${bron}`}
            </p>
          )}
          {plek === 'achter' && <Credit card={card} />}
        </div>
      </div>
    </article>
  )
}

/**
 * Een kant-en-klare interactieve graphic, als HTML-bestand.
 *
 * Hij draait in een afgeschermd kader: scripts mogen, maar vanuit een eigen,
 * naamloze herkomst. Daardoor kan de graphic niet bij de editor, de opgeslagen
 * mappen of de pagina van het artikel, en de pagina niet laten wegspringen.
 * Een link in de graphic opent in een nieuw tabblad.
 *
 * Beeldvullend krijgt de graphic de hele kaart; zo'n bestand heeft meestal al
 * een eigen titel en bron. Met kop staan datum en kop van de kaart erboven.
 */
function HtmlCard({
  card,
  theme,
  datum,
  inBeeld,
}: {
  card: Card
  theme: Theme
  datum: string
  inBeeld: boolean
}) {
  const t = kaartThema(card, theme)
  const stijl = card.backdrop ? { background: t.background, color: t.text } : undefined
  const vullend = card.htmlFit === 'vullend'
  const inhoud = !card.html ? (
    <Empty theme={t} tekst="Nog geen HTML-bestand gekozen" />
  ) : inBeeld ? (
    <HtmlKader html={card.html} titel={card.title || card.html.naam || 'Interactieve graphic'} />
  ) : null

  // Ook beeldvullend binnen .pc-inner: die houdt ruimte vrij voor de as, zodat
  // de datums niet over de graphic heen lopen.
  return (
    <article className={`pc pc-html ${vullend ? 'is-vullend' : ''}`} style={stijl}>
      <div className="pc-inner">
        {!vullend && <Meta datum={datum} theme={t} />}
        {!vullend && card.title && <Kop card={card} niveau={3} kleur={leesbaar(card, t).kop} />}
        <div className="pc-htmlvak">{inhoud}</div>
      </div>
    </article>
  )
}

/**
 * Het afgeschermde kader zelf.
 *
 * Een graphic mag zelf de focus niet pakken: dan springt een artikelpagina
 * naar de tijdlijn, of verdwijnt wat de redacteur aan het typen was in de
 * graphic. Gaat de focus het kader in terwijl de muis er niet bij was en
 * niemand er met Tab heen ging, dan gaat hij terug naar waar hij was. Waar de
 * muis ís, ziet deze pagina niet zodra hij boven de graphic hangt — die
 * bewegingen gaan naar het kader — dus telt de laatste plek waar hij hier
 * gezien werd: vlak bij of op de graphic betekent een klik van de lezer.
 *
 * In de filmstrip ligt er een doorzichtige laag over de graphic. Het
 * muiswiel bladert daar de kaarten, maar dat signaal bereikt de tijdlijn niet
 * vanuit een ander document; de laag vangt het op. Eén klik haalt de laag weg
 * tot de kaart uit beeld gaat. In de verticale vorm is de laag er niet: daar
 * loopt het scrollen vanzelf door naar de tijdlijn.
 */
function HtmlKader({ html, titel }: { html: HtmlGraphic; titel: string }) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [bedienen, setBedienen] = useState(false)

  useEffect(() => {
    const kader = ref.current
    // De tijdlijn waar dit kader in zit: daar gaat de focus heen als het kader
    // verdwijnt terwijl het de focus had — bij bladeren vanuit de graphic.
    const tijdlijn = kader?.closest('.vp')?.querySelector<HTMLElement>('.vp-scroller, .hp-strip') ?? null
    let hadFocus = false
    let vorige: Element | null = document.activeElement
    let laatsteTab = -Infinity
    let muis: { x: number; y: number } | null = null
    const opMuis = (e: MouseEvent) => {
      muis = { x: e.clientX, y: e.clientY }
    }
    const muisBijKader = () => {
      const r = ref.current?.getBoundingClientRect()
      if (!r || !muis) return false
      const marge = 40
      return muis.x >= r.left - marge && muis.x <= r.right + marge && muis.y >= r.top - marge && muis.y <= r.bottom + marge
    }
    const opFocus = (e: FocusEvent) => {
      if (e.target !== kader) {
        vorige = e.target as Element
        hadFocus = false
      }
    }
    const opToets = (e: KeyboardEvent) => {
      if (e.key === 'Tab') laatsteTab = performance.now()
    }
    let timer = 0
    const opBlur = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (document.activeElement !== kader) return
        if (muisBijKader() || performance.now() - laatsteTab < 1000) {
          hadFocus = true
          return
        }
        if (vorige instanceof HTMLElement && vorige.isConnected && vorige !== document.body) {
          vorige.focus({ preventScroll: true })
        } else {
          ref.current?.blur()
        }
      }, 0)
    }
    document.addEventListener('focusin', opFocus)
    document.addEventListener('keydown', opToets, true)
    document.addEventListener('mousemove', opMuis, { passive: true })
    window.addEventListener('blur', opBlur)
    return () => {
      if (hadFocus || document.activeElement === kader) tijdlijn?.focus({ preventScroll: true })
      document.removeEventListener('mousemove', opMuis)
      document.removeEventListener('focusin', opFocus)
      document.removeEventListener('keydown', opToets, true)
      window.removeEventListener('blur', opBlur)
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <div className="pc-htmlkader">
      <iframe
        ref={ref}
        className="pc-htmlframe"
        title={titel}
        srcDoc={html.inhoud}
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
      />
      {!bedienen && (
        <button type="button" className="pc-htmllaag" onClick={() => setBedienen(true)}>
          <span>Klik om de graphic te bedienen</span>
        </button>
      )}
    </div>
  )
}

/**
 * Een video met kop en tekst: een korte mp4 uit het bestand zelf, of een
 * YouTube-video.
 *
 * De video staat onder de tekst, of ernaast op een breed scherm; op een smal
 * scherm past naast elkaar niet en valt hij terug op eronder. Het vak krijgt
 * de verhouding van de video zelf, dus een staande video wordt niet in een
 * liggend vlak geperst (zie .pc-videorij).
 */
function VideoCard({
  card,
  theme,
  datum,
  inBeeld,
}: {
  card: Card
  theme: Theme
  datum: string
  inBeeld: boolean
}) {
  const youtube = card.videoBron === 'youtube'
  const clip = card.video
  const heeftVideo = youtube ? !!card.youtube : !!clip
  const verhouding = !youtube && clip && clip.width > 0 && clip.height > 0 ? clip.width / clip.height : 16 / 9
  const titel = card.title || (youtube ? 'YouTube-video' : 'Video')
  const heeftTekst = !!(datum || card.title || card.body)

  return (
    <article className={`pc pc-videokaart ${card.videoPlek === 'naast' ? 'is-naast' : 'is-onder'}`}>
      {heeftTekst && (
        <Inner className="pc-videotekst">
          <Meta datum={datum} theme={theme} />
          <Kop card={card} niveau={3} />
          <Body html={card.body} kleur={card.bodyColor} />
        </Inner>
      )}
      <div
        className={`pc-videorij ${youtube && card.youtube ? 'heeft-link' : ''} ${heeftTekst ? '' : 'zonder-tekst'}`}
        style={{ ['--vr' as string]: verhouding }}
      >
        {!heeftVideo ? (
          <Empty theme={theme} tekst="Nog geen video gekozen" />
        ) : youtube ? (
          <YouTubeSpeler id={card.youtube} titel={titel} inBeeld={inBeeld} omslag={card.media} />
        ) : clip ? (
          <VideoSpeler clip={clip} titel={titel} inBeeld={inBeeld} />
        ) : null}
      </div>
    </article>
  )
}

/**
 * De kleuren van kop en tekst op een kaart met een eigen achtergrond. Een
 * eigen kleur blijft, zolang hij leesbaar is; valt hij weg — een blauwe kop op
 * een blauw vlak — dan geldt de tekstkleur van dat vlak.
 */
function leesbaar(card: Card, t: Theme): { kop: string | null; tekst: string | null } {
  const ok = (kleur: string | null, minimum: number) =>
    kleur && contrastRatio(kleur, t.background) >= minimum ? kleur : card.backdrop ? t.text : kleur
  return { kop: ok(card.headingColor, 3), tekst: ok(card.bodyColor, 4.5) }
}

/**
 * De vergelijkkaart: twee dingen naast elkaar zetten.
 *
 * Alles staat in één raster in plaats van in twee losse kolommen. Dat is het
 * verschil: kolommen bepalen ieder hun eigen hoogte, dus een langere tekst
 * links maakte de foto links kleiner dan die rechts. In een raster delen beide
 * beelden één rij en beide teksten één rij, dus zijn ze altijd even groot. Een
 * kortere tekst laat onderin ruimte over — precies wat je bij een vergelijking
 * wilt, want het oog moet de beelden kunnen vergelijken, niet de kaders.
 */
function CompareCard({ card, theme, datum }: { card: Card; theme: Theme; datum: string }) {
  const indeling = card.compareLayout

  // Met een eigen achtergrond gelden de tijdlijnkleuren hier niet meer: de
  // datumstip in Oost Blauw verdwijnt op een Oost Blauw vlak. Zelfde regel
  // als bij het citaat in een kader.
  const vlakThema: Theme = card.compareBackdrop
    ? {
        ...theme,
        background: card.compareBackdrop,
        text: tekstVoor(card.compareBackdrop),
        accent: accentOp(theme.accent, card.compareBackdrop),
      }
    : theme

  // Een leeg tekstblok houdt zijn vak in het raster. Body geeft bij lege tekst
  // niets terug; zonder deze omhulling zou het tweede tekstblok dan in het vak
  // van het eerste belanden en klopte de hele indeling niet meer.
  // Een tint achter een helft maakt het verschil ook in kleur zichtbaar. De
  // tekstkleur gaat mee, anders staat donkere tekst op een donkere tint.
  const vlak = (tint: string | null): CSSProperties | undefined =>
    tint ? { background: tint, color: tekstVoor(tint) } : undefined

  const tekstvak = (html: string, tint: string | null) => (
    <div className={`pc-comparetekst ${tint ? 'heeft-vlak' : ''}`} style={vlak(tint)}>
      <Body html={html} kleur={card.bodyColor} />
    </div>
  )

  return (
    <article
      className={`pc pc-compare is-${indeling}`}
      style={
        card.compareBackdrop
          ? { background: card.compareBackdrop, color: tekstVoor(card.compareBackdrop) }
          : undefined
      }
    >
      <Inner>
        <Meta datum={datum} theme={vlakThema} />
        <Kop card={card} niveau={3} />

        <div className="pc-comparegrid">
          {indeling === 'een-beeld-twee-tekst' ? (
            <>
              <MediaVak media={card.media} theme={vlakThema} tint={card.compareTintA} />
              {tekstvak(card.body, card.compareTintA)}
              {tekstvak(card.body2, card.compareTintB)}
            </>
          ) : (
            <>
              <MediaVak media={card.media} theme={vlakThema} tint={card.compareTintA} />
              <MediaVak media={card.media2} theme={vlakThema} tint={card.compareTintB} />
              {indeling === 'twee-beeld-twee-tekst' && (
                <>
                  {tekstvak(card.body, card.compareTintA)}
                  {tekstvak(card.body2, card.compareTintB)}
                </>
              )}
            </>
          )}
        </div>

        {indeling === 'twee-beeld-een-tekst' && (
          <Body html={card.body} kleur={card.bodyColor} />
        )}
        <Bijschriften card={card} />
      </Inner>
    </article>
  )
}

function MediaVak({
  media,
  theme,
  tint,
}: {
  media: Media | null
  theme: Theme
  /** Een gekleurd vlak om de foto heen; null = geen vlak. */
  tint?: string | null
}) {
  // Ook zonder foto blijft het vak in het raster staan. De lege melding los
  // neerzetten liet de rijverdeling kantelen: het tweede tekstblok belandde
  // dan onder de melding in plaats van onder het eerste.
  return (
    <div
      className={`pc-comparebeeld ${tint ? 'heeft-vlak' : ''} ${media ? '' : 'is-leeg'}`}
      style={tint ? { background: tint } : undefined}
    >
      {media ? (
        <div className="pc-mediabox">
          <img src={media.src} alt={media.alt} style={mediaStyle(media, 'cover')} />
          <Aanwijzers media={media} theme={theme} fit="cover" />
        </div>
      ) : (
        <Empty theme={theme} />
      )}
    </div>
  )
}

/** Beide rechtenregels van een vergelijkkaart, ontdubbeld. */
function Bijschriften({ card }: { card: Card }) {
  const regels = [card.media, card.media2]
    .filter((m): m is Media => m !== null)
    .map(creditLine)
    .filter(Boolean)
  const uniek = [...new Set(regels)]
  if (uniek.length === 0) return null
  return <p className="pc-credit">{uniek.join(' · ')}</p>
}

/**
 * De foto met zijn sluier en zijn tekstballonnen.
 *
 * De sluier wordt getint met de achtergrondkleur van het thema in plaats van
 * met zwart. Daardoor zie je een kleurwijziging meteen terug op elke kaart, ook
 * op kaarten die helemaal met beeld gevuld zijn.
 */
function Beeld({
  media,
  theme,
  veil,
  ingekaderd,
  fit = 'cover',
}: {
  media: Media
  theme: Theme
  veil: 'none' | 'soft' | 'strong'
  ingekaderd?: boolean
  fit?: 'cover' | 'contain'
}) {
  return (
    <div className={ingekaderd ? 'pc-framed' : 'pc-bleed'}>
      <img src={media.src} alt={media.alt} style={mediaStyle(media, fit)} />
      {veil !== 'none' && (
        <div className={`pc-veil ${veil === 'strong' ? 'pc-veil-strong' : ''}`} />
      )}
      <Aanwijzers media={media} theme={theme} fit={fit} />
    </div>
  )
}

/**
 * Rekent een positie in beeldfracties om naar fracties van het kader waarin de
 * afbeelding wordt getoond.
 *
 * De editor bewaart aanwijzers als fracties van de vólledige afbeelding. In de
 * speler is de foto echter bijgesneden (object-fit: cover met het brandpunt als
 * object-position, plus eventueel zoom) of juist geletterboxt (contain, bij een
 * grafiek). Zonder omrekening wijst een punt dan naast zijn onderwerp zodra het
 * kader een andere verhouding heeft dan de foto — op een telefoon vrijwel
 * altijd.
 */
function beeldNaarKader(
  ax: number,
  ay: number,
  media: Media,
  kader: { w: number; h: number },
  fit: 'cover' | 'contain',
): { x: number; y: number } {
  const { width: w, height: h } = media
  // Onbekende beeldmaten (sommige SVG's): geen omrekening mogelijk; de oude
  // benadering is dan het beste dat we hebben.
  if (!w || !h || !kader.w || !kader.h) return { x: ax, y: ay }

  const { focalX, focalY, zoom } = media.adjust
  const s = fit === 'cover' ? Math.max(kader.w / w, kader.h / h) : Math.min(kader.w / w, kader.h / h)
  // object-position: bij cover volgt die het brandpunt, bij contain het midden.
  const px = fit === 'cover' ? focalX : 0.5
  const py = fit === 'cover' ? focalY : 0.5
  let x = (ax * w * s + (kader.w - w * s) * px) / kader.w
  let y = (ay * h * s + (kader.h - h * s) * py) / kader.h

  // transform: scale(zoom) heeft zijn oorsprong in het brandpunt (media.ts).
  if (fit === 'cover' && zoom !== 1) {
    x = focalX + (x - focalX) * zoom
    y = focalY + (y - focalY) * zoom
  }
  return { x, y }
}

const klem01 = (n: number, marge = 0.02) => Math.min(1 - marge, Math.max(marge, n))

/**
 * Aanwijzers op het beeld, in drie smaken uit dezelfde bouwsteen:
 *
 * - punt (of eigen picto) met lijn en tekstballon — de klassieke aanwijzer;
 * - punt of picto zonder tekst — een markering, bijvoorbeeld op een kaart;
 * - los tekstblok zonder punt en lijn — vrij op het beeld te plaatsen.
 *
 * De laag meet zichzelf en rekent alle posities om van beeld- naar
 * kaderfracties, zodat een punt op de wolf óók op de wolf staat als de foto op
 * een telefoon smal is uitgesneden. Valt het anker daarbij buiten de zichtbare
 * uitsnede, dan verdwijnt de hele aanwijzer — het onderwerp is dan immers niet
 * in beeld. Een los tekstblok wordt juist binnen de rand geklemd.
 */
function Aanwijzers({
  media,
  theme,
  fit,
}: {
  media: Media
  theme: Theme
  fit: 'cover' | 'contain'
}) {
  const laagRef = useRef<HTMLDivElement>(null)
  const [kader, setKader] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = laagRef.current
    if (!el) return
    const meet = () => {
      const r = el.getBoundingClientRect()
      setKader((oud) => (Math.abs(oud.w - r.width) < 0.5 && Math.abs(oud.h - r.height) < 0.5 ? oud : { w: r.width, h: r.height }))
    }
    meet()
    const observer = new ResizeObserver(meet)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // De laag wordt óók zonder ballonnen opgebouwd (hij vangt geen muis en kost
  // niets). Zou hij pas verschijnen bij de eerste ballon, dan heeft de meting
  // hierboven — die maar één keer start — nooit een element gehad om te meten,
  // en blijft elke later toegevoegde ballon onzichtbaar.
  const annotations = media.annotations
  const extra = afgeleid(theme)

  return (
    <div className="an-laag" ref={laagRef}>
      {kader.w > 0 &&
        annotations.map((a, i) => {
          const anker = beeldNaarKader(a.x, a.y, media, kader, fit)
          const balRuw = beeldNaarKader(a.bx, a.by, media, kader, fit)

          if (a.line) {
            // Anker buiten de uitsnede: het onderwerp is niet in beeld.
            if (anker.x < -0.01 || anker.x > 1.01 || anker.y < -0.01 || anker.y > 1.01) {
              return null
            }
          }
          const bal = a.line
            ? balRuw
            : { x: klem01(balRuw.x, 0.04), y: klem01(balRuw.y, 0.05) }

          // Verbergen-bij-aanwijzen vraagt een punt om aan te wijzen; zonder
          // punt is er niets om op te richten en blijft het blok gewoon staan.
          const verborgen = a.reveal === 'hover' && a.line
          return (
            <div
              key={a.id}
              className={`an ${verborgen ? 'is-hover' : ''}`}
              // De maat gaat als factor mee naar de opmaak, zodat stip, kern,
              // rand en picto in één keer meeschalen.
              style={{ ['--an-schaal' as string]: a.size }}
            >
              {a.line && a.text && (
                <svg className="an-svg" aria-hidden="true">
                  <line
                    x1={`${anker.x * 100}%`}
                    y1={`${anker.y * 100}%`}
                    x2={`${bal.x * 100}%`}
                    y2={`${bal.y * 100}%`}
                    stroke={theme.accent}
                    strokeWidth="2"
                  />
                </svg>
              )}

              {a.text && (
                <span
                  className="an-ballon"
                  style={{
                    left: `${bal.x * 100}%`,
                    top: `${bal.y * 100}%`,
                    background: a.balloonColor ?? theme.background,
                    color: a.textColor ?? (a.balloonColor ? tekstVoor(a.balloonColor) : theme.text),
                    borderColor: a.balloonColor ? 'transparent' : extra.axisLine,
                  }}
                >
                  {a.text}
                </span>
              )}

              {a.line &&
                (a.icon ? (
                  <img
                    className="an-icoon"
                    src={a.icon}
                    alt=""
                    style={{ left: `${anker.x * 100}%`, top: `${anker.y * 100}%` }}
                    tabIndex={verborgen ? 0 : -1}
                    aria-label={verborgen ? a.text || `Aanwijzer ${i + 1}` : undefined}
                  />
                ) : (
                  <span
                    className="an-punt"
                    style={{
                      left: `${anker.x * 100}%`,
                      top: `${anker.y * 100}%`,
                      borderColor: a.dotColor ?? theme.accent,
                    }}
                    tabIndex={verborgen ? 0 : -1}
                    aria-label={verborgen ? a.text || `Aanwijzer ${i + 1}` : undefined}
                  >
                    <span className="an-kern" style={{ background: a.dotColor ?? theme.accent }} />
                  </span>
                ))}
            </div>
          )
        })}
    </div>
  )
}

function Body({ html, lead, kleur }: { html: string; lead?: boolean; kleur?: string | null }) {
  if (!html) return null
  return (
    <p
      className={`pc-body ${lead ? 'pc-body-lead' : ''}`}
      style={kleur ? { color: kleur } : undefined}
      dangerouslySetInnerHTML={{ __html: sanitizeRich(html) }}
    />
  )
}

/** De kop van een kaart, in de kleur van de kaart of anders die van het thema. */
function Kop({
  card,
  niveau = 2,
  kleur,
}: {
  card: Card
  niveau?: 1 | 2 | 3
  /** Een andere kleur dan die van de kaart, als die niet leesbaar is. */
  kleur?: string | null
}) {
  const k = kleur !== undefined ? kleur : card.headingColor
  const stijl = k ? { color: k } : undefined
  if (niveau === 1) return <h1 className="pc-h1" style={stijl}>{card.title || 'Naamloos dossier'}</h1>
  if (niveau === 3) return <h2 className="pc-h3" style={stijl}>{card.title}</h2>
  return <h2 className="pc-h2" style={stijl}>{card.title}</h2>
}

function Meta({ datum, theme }: { datum: string; theme: Theme }) {
  // Geen datum en geen eigen tekst: ook geen stip, en de kop schuift omhoog.
  if (!datum) return null
  return (
    <p className="pc-meta">
      <span className="pc-dot" style={{ background: theme.accent }} aria-hidden="true" />
      {datum}
    </p>
  )
}

function Credit({ card }: { card: Card }) {
  if (!card.media) return null
  const regel = creditLine(card.media)
  if (!regel) return null
  return <p className="pc-credit">{regel}</p>
}

function Empty({ theme, tekst = 'Nog geen beeld gekozen' }: { theme: Theme; tekst?: string }) {
  const extra = afgeleid(theme)
  return (
    <p className="pc-empty" style={{ borderColor: extra.axisLine, color: extra.textMuted }}>
      {tekst}
    </p>
  )
}
