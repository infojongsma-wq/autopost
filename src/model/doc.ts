import {
  DOC_VERSION,
  DEFAULT_ADJUST,
  MAX_VIDEO_SECONDEN,
  type Annotation,
  type AsLabel,
  type Bovenregel,
  type Card,
  type CardType,
  type PartialDate,
  type QuoteStyle,
  type Settings,
  type Theme,
  type TimelineDoc,
} from './types'
import { buildDate, sortKey } from './dates'
import { emptyChart, normaliseChart } from './chart'
import { THEMA_DONKER, tekstVoor } from './palette'
import { contrastRatio } from './contrast'
import { isHtml, platteTekst, sanitizeRich, tekstNaarHtml } from './richtext'
import { youtubeId } from './video'

export const DEFAULT_SETTINGS: Settings = {
  form: 'vertical',
  axis: 'left',
  order: 'date',
  direction: 'asc',
  showProgress: true,
  showCounter: true,
  axisLabel: 'datum',
  datumInKaart: true,
  pushTransition: true,
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function emptyCard(type: CardType = 'image-text'): Card {
  const nu = new Date()
  return {
    id: newId(),
    type,
    date: buildDate(nu.getFullYear(), nu.getMonth() + 1, nu.getDate()),
    title: '',
    body: '',
    media: null,
    quoteAttribution: '',
    subtitle: '',
    quoteStyle: 'over',
    quoteFrameColor: '#F5F0E8',
    quoteBoxX: 0.5,
    quoteBoxY: 0.5,
    quoteSide: 'links',
    quoteBackdrop: '#E7EEF9',
    quoteBorder: false,
    quoteBorderColor: null,
    textPlacement: 'over',
    source: '',
    badge: 'Dossier',
    headingColor: null,
    bodyColor: null,
    compareLayout: 'twee-beeld-een-tekst',
    compareBackdrop: null,
    compareTintA: null,
    compareTintB: null,
    media2: null,
    body2: '',
    graphicFit: 'kader',
    graphicFrameColor: '#FFFFFF',
    chart: emptyChart(),
    chartFotoPlek: 'rechts',
    chartTekst: '',
    chartTekstPlek: 'rechts',
    html: null,
    htmlFit: 'vullend',
    backdrop: null,
    videoBron: 'bestand',
    video: null,
    youtube: '',
    videoPlek: 'onder',
    linkUrl: '',
    linkTekst: '',
    linkPlek: 'links',
    bovenregel: 'standaard',
    bovenregelTekst: '',
  }
}

/** Een verse tijdlijn heeft bewust géén naam. Stond er 'Naamloze tijdlijn' in
 *  het veld, dan zag het eruit als een kop en niet als iets om in te vullen —
 *  en werd er onder die naam opgeslagen. Leeg toont een wenk, en het opslaan
 *  vraagt erom. */
export function emptyDoc(name = ''): TimelineDoc {
  return {
    version: DOC_VERSION,
    name,
    settings: { ...DEFAULT_SETTINGS },
    theme: { ...THEMA_DONKER },
    cards: [],
  }
}

/**
 * De kaarten in vertelvolgorde.
 *
 * De titelkaart staat altijd vooraan, ongeacht zijn datum en ongeacht de
 * sorteerrichting — hij is de opening van het verhaal, geen moment erin.
 *
 * Bij een eigen volgorde is de lijst zelf de volgorde: de redacteur heeft de
 * kaarten neergezet waar ze horen, en de datum is dan alleen nog een opschrift.
 */
export function orderedCards(doc: TimelineDoc): Card[] {
  const titels = doc.cards.filter((c) => c.type === 'title')
  const rest = doc.cards.filter((c) => c.type !== 'title')
  if (doc.settings.order === 'manual') return [...titels, ...rest]

  rest.sort((a, b) => {
    const verschil = sortKey(a.date) - sortKey(b.date)
    if (verschil !== 0) {
      return doc.settings.direction === 'asc' ? verschil : -verschil
    }
    // Gelijke datums: de invoervolgorde beslist, zodat het niet gaat wisselen
    // bij elke hertekening.
    return doc.cards.indexOf(a) - doc.cards.indexOf(b)
  })

  return [...titels, ...rest]
}

/**
 * Zet een kaart op een andere plek en maakt de volgorde daarmee eigen.
 *
 * `naar` telt alleen de kaarten die je kunt verplaatsen, dus zonder de
 * titelkaart. Wie in de datumvolgorde begint te slepen, houdt alles wat hij
 * zag op zijn plek: eerst wordt de getoonde volgorde vastgelegd, daarna pas
 * verschuift die ene kaart.
 */
export function verplaatsKaart(doc: TimelineDoc, id: string, naar: number): TimelineDoc {
  const volgorde = orderedCards(doc)
  const titels = volgorde.filter((c) => c.type === 'title')
  const rest = volgorde.filter((c) => c.type !== 'title')
  const van = rest.findIndex((c) => c.id === id)
  if (van < 0) return doc
  const doel = Math.max(0, Math.min(rest.length - 1, naar))
  if (doel === van && doc.settings.order === 'manual') return doc
  const [kaart] = rest.splice(van, 1)
  rest.splice(doel, 0, kaart)
  return {
    ...doc,
    settings: { ...doc.settings, order: 'manual' },
    cards: [...titels, ...rest],
  }
}

/**
 * Wisselt tussen de datumvolgorde (oplopend of aflopend) en een eigen
 * volgorde. Naar 'eigen' gaat altijd uit van wat er nu te zien is, zodat er
 * bij het omzetten niets verspringt.
 */
export function zetVolgorde(doc: TimelineDoc, keuze: 'asc' | 'desc' | 'manual'): TimelineDoc {
  if (keuze === 'manual') {
    if (doc.settings.order === 'manual') return doc
    return { ...doc, settings: { ...doc.settings, order: 'manual' }, cards: orderedCards(doc) }
  }
  if (doc.settings.order === 'date' && doc.settings.direction === keuze) return doc
  return { ...doc, settings: { ...doc.settings, order: 'date', direction: keuze } }
}

/**
 * Een nieuwe kaart. In de datumvolgorde maakt de plek in de lijst niet uit;
 * bij een eigen volgorde komt hij direct na de kaart die je geselecteerd had,
 * want daar ben je op dat moment mee bezig.
 */
export function voegKaartToe(doc: TimelineDoc, kaart: Card, naId: string | null): TimelineDoc {
  const na = naId ? doc.cards.find((c) => c.id === naId) : undefined
  if (doc.settings.order !== 'manual' || !na) return { ...doc, cards: [...doc.cards, kaart] }
  const cards = [...doc.cards]
  let plek = cards.indexOf(na) + 1
  if (na.type === 'title') {
    // Na een titelkaart: vooraan bij de momenten, niet ergens achteraan.
    const eerste = cards.findIndex((c) => c.type !== 'title')
    plek = eerste < 0 ? cards.length : eerste
  }
  cards.splice(plek, 0, kaart)
  return { ...doc, cards }
}

/** Kaarten die een punt op de as krijgen — de titelkaart hoort daar niet bij. */
export function axisCards(doc: TimelineDoc): Card[] {
  return orderedCards(doc).filter((c) => c.type !== 'title')
}

export function cardTypeLabel(type: CardType): string {
  switch (type) {
    case 'title': return 'Titelkaart'
    case 'image-text': return 'Beeld met tekst'
    case 'image': return 'Alleen beeld'
    case 'text': return 'Alleen tekst'
    case 'quote': return 'Citaat'
    case 'graphic': return 'Graphic'
    case 'compare': return 'Vergelijken'
    case 'chart': return 'Grafiek'
    case 'html': return 'HTML-graphic'
    case 'video': return 'Video'
    default: return 'Kaart'
  }
}

/** Kan dit kaarttype een beeld tonen? Alleen 'alleen tekst' niet. Het citaat
 *  gebruikt zijn beeld als achtergrond — dat hoorde hier dus ook bij, anders
 *  staat er een foto op de kaart die je nergens kunt bewerken. */
export function typeUsesMedia(type: CardType): boolean {
  return type !== 'text' && type !== 'html' && type !== 'video'
}

/** Heeft dit type een tweede beeld? Alleen de vergelijkkaart, en dan alleen
 *  in de indelingen die er twee tonen. */
export function typeUsesTweedeMedia(card: Card): boolean {
  return card.type === 'compare' && card.compareLayout !== 'een-beeld-twee-tekst'
}

/** Heeft dit type een tweede tekstblok? */
export function typeUsesTweedeTekst(card: Card): boolean {
  return card.type === 'compare' && card.compareLayout !== 'twee-beeld-een-tekst'
}

export function typeUsesBody(type: CardType): boolean {
  return type !== 'image' && type !== 'html'
}

/** Heeft dit type een regel boven de kop, op de plek van de datum? De
 *  titelkaart heeft zijn eigen label en een beeld-alleenkaart geen kop. */
export function typeUsesBovenregel(type: CardType): boolean {
  return type !== 'title' && type !== 'image'
}

/**
 * Wat er boven de kop van een kaart staat: de datum, een eigen woord of niets.
 * Leeg betekent: geen regel.
 *
 * De datum zelf blijft in de kaart staan — hij bepaalt de volgorde en de as —
 * ook als hij hier niet getoond wordt.
 */
export function bovenregelTekst(card: Card, datum: string, datumInKaart: boolean): string {
  const keuze: Bovenregel =
    card.bovenregel === 'standaard' ? (datumInKaart ? 'datum' : 'geen') : card.bovenregel
  if (keuze === 'datum') return datum
  if (keuze === 'tekst') return card.bovenregelTekst.trim()
  return ''
}

/**
 * Leest een document uit een bestand en vult ontbrekende velden aan. Documenten
 * van een oudere versie mogen nooit een leeg scherm opleveren — liever een kaart
 * met een lege titel dan een foutmelding.
 */
export function normaliseDoc(raw: unknown): TimelineDoc {
  const basis = emptyDoc()
  if (!raw || typeof raw !== 'object') return basis

  const input = raw as Partial<TimelineDoc>
  const cards = Array.isArray(input.cards) ? input.cards.map(normaliseCard) : []

  return {
    version: DOC_VERSION,
    name: typeof input.name === 'string' && input.name ? input.name : basis.name,
    settings: normaliseSettings(input.settings, basis.settings),
    theme: veiligThema(input.theme, basis.theme),
    cards,
  }
}

function normaliseSettings(raw: unknown, basis: Settings): Settings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>
  return {
    ...basis,
    ...input,
    // Bestanden van vóór de eigen volgorde kennen het veld niet; die
    // sorteerden altijd op datum.
    order: input.order === 'manual' ? 'manual' : 'date',
    direction: input.direction === 'desc' ? 'desc' : 'asc',
    // Oudere bestanden kennen deze twee niet; die toonden altijd de datum.
    axisLabel: leesAsLabel(input.axisLabel),
    datumInKaart: input.datumInKaart !== false,
  }
}

function leesAsLabel(waarde: unknown): AsLabel {
  return waarde === 'geen' || waarde === 'nummer' ? waarde : 'datum'
}

/**
 * Het thema zoals het op déze kaart geldt.
 *
 * De meeste kaarten staan op de achtergrondkleur van de tijdlijn, maar een
 * citaat in de vorm 'naast elkaar' brengt zijn eigen gekleurde vlak mee. De as
 * moet dat volgen: anders staan de datums in wit op lichtblauw, en ligt er een
 * donkere sluier over een lichte kaart.
 */
export function kaartThema(card: Card, thema: Theme): Theme {
  const eigen =
    card.type === 'quote' && card.quoteStyle === 'naast'
      ? card.quoteBackdrop
      : card.type === 'compare'
        ? card.compareBackdrop
        : card.type === 'chart' || card.type === 'html'
          ? card.backdrop
          : null
  // Dezelfde kleur als de tijdlijn gekozen? Dan hoort er ook niets te
  // veranderen — anders werd het geel op Oost Blauw ineens wit.
  if (!eigen || eigen.toLowerCase() === thema.background.toLowerCase()) return thema
  return {
    ...thema,
    background: eigen,
    text: tekstVoor(eigen),
    // Het accent kleurt de voortgangsbalk en de actieve stip op de as. Valt
    // het weg tegen de eigen achtergrond — onder 3:1, de WCAG-ondergrens voor
    // grafische elementen — dan neemt het de tekstkleur van dat vlak over.
    accent: contrastRatio(thema.accent, eigen) >= 3 ? thema.accent : tekstVoor(eigen),
  }
}

function normaliseCard(raw: unknown): Card {
  const basis = emptyCard()
  if (!raw || typeof raw !== 'object') return basis

  const input = raw as Partial<Card>
  const media = normaliseMedia(input.media)
  const media2 = normaliseMedia(input.media2)

  return {
    ...basis,
    ...input,
    id: input.id ?? basis.id,
    // De citaatkaart had eerst alleen een aan/uit-schakelaar voor het kader.
    // Bestanden van toen kennen `quoteStyle` nog niet; die worden hier omgezet
    // zodat er niets van vorm verandert bij het openen.
    quoteStyle: leesQuoteStyle(input),
    quoteFrameColor:
      typeof input.quoteFrameColor === 'string' && /^#[0-9a-f]{6}$/i.test(input.quoteFrameColor)
        ? input.quoteFrameColor
        : basis.quoteFrameColor,
    quoteBoxX: fractie(input.quoteBoxX, basis.quoteBoxX),
    quoteBoxY: fractie(input.quoteBoxY, basis.quoteBoxY),
    quoteSide:
      input.quoteSide === 'rechts' || input.quoteSide === 'boven' || input.quoteSide === 'onder'
        ? input.quoteSide
        : basis.quoteSide,
    quoteBackdrop: veiligeKleurOfNull(input.quoteBackdrop) ?? basis.quoteBackdrop,
    quoteBorder: input.quoteBorder === true,
    quoteBorderColor: veiligeKleurOfNull(input.quoteBorderColor),
    date: normaliseDate(input.date) ?? basis.date,
    // Oudere bestanden bewaarden de tekst zonder opmaak; die wordt hier omgezet
    // zodat er niets verloren gaat en er niets ongefilterds binnenkomt.
    body: leesTekst(input.body),
    body2: leesTekst(input.body2),
    // Ontbreekt het veld, dan is het een ouder bestand en geldt de standaard.
    // Staat het er leeg in, dan is dat een keuze: geen blokje.
    badge: typeof input.badge === 'string' ? input.badge.trim() : basis.badge,
    headingColor: veiligeKleurOfNull(input.headingColor),
    bodyColor: veiligeKleurOfNull(input.bodyColor),
    compareLayout:
      input.compareLayout === 'twee-beeld-twee-tekst' ||
      input.compareLayout === 'een-beeld-twee-tekst'
        ? input.compareLayout
        : basis.compareLayout,
    compareBackdrop: veiligeKleurOfNull(input.compareBackdrop),
    compareTintA: veiligeKleurOfNull(input.compareTintA),
    compareTintB: veiligeKleurOfNull(input.compareTintB),
    graphicFit: input.graphicFit === 'vullend' ? 'vullend' : 'kader',
    graphicFrameColor: veiligeKleurOfNull(input.graphicFrameColor) ?? basis.graphicFrameColor,
    chart: normaliseChart(input.chart),
    chartFotoPlek:
      input.chartFotoPlek === 'links' || input.chartFotoPlek === 'achter' ? input.chartFotoPlek : 'rechts',
    // Een blok met alleen spaties of een kale <br> is geen blok: anders neemt
    // een onzichtbare kolom de helft van de grafiek in.
    chartTekst: platteTekst(leesTekst(input.chartTekst)).trim() ? leesTekst(input.chartTekst) : '',
    chartTekstPlek:
      input.chartTekstPlek === 'links' || input.chartTekstPlek === 'onder' ? input.chartTekstPlek : 'rechts',
    html: leesHtmlGraphic(input.html),
    htmlFit: input.htmlFit === 'kader' ? 'kader' : 'vullend',
    backdrop: veiligeKleurOfNull(input.backdrop),
    videoBron: input.videoBron === 'youtube' ? 'youtube' : 'bestand',
    video: leesVideoClip(input.video),
    youtube: youtubeId(input.youtube) ?? '',
    videoPlek: input.videoPlek === 'naast' ? 'naast' : 'onder',
    // Het adres blijft staan zoals getypt; de speler leest het pas bij het
    // tonen (zie leesLink).
    linkUrl: typeof input.linkUrl === 'string' ? input.linkUrl.trim().slice(0, 2000) : '',
    linkTekst: typeof input.linkTekst === 'string' ? input.linkTekst.trim().slice(0, 60) : '',
    linkPlek: input.linkPlek === 'rechts' ? 'rechts' : 'links',
    bovenregel:
      input.bovenregel === 'datum' || input.bovenregel === 'tekst' || input.bovenregel === 'geen'
        ? input.bovenregel
        : 'standaard',
    bovenregelTekst: typeof input.bovenregelTekst === 'string' ? input.bovenregelTekst.slice(0, 80) : '',
    // Vóór de foto bij grafieken bleef bij het omzetten van een fotokaart naar
    // een grafiek de foto onzichtbaar in het bestand staan. Zonder deze regel
    // dook die bij het openen ineens naast de grafiek op.
    media: input.type === 'chart' && input.chartFotoPlek === undefined ? null : media,
    media2,
  }
}

/** Grotere HTML-graphics weigert de editor al bij het kiezen. */
export const MAX_HTML_TEKENS = 12_000_000

function leesHtmlGraphic(raw: unknown): Card['html'] {
  if (!raw || typeof raw !== 'object') return null
  const h = raw as Partial<NonNullable<Card['html']>>
  if (typeof h.inhoud !== 'string' || h.inhoud.length === 0 || h.inhoud.length > MAX_HTML_TEKENS) return null
  return { naam: typeof h.naam === 'string' ? h.naam.slice(0, 200) : '', inhoud: h.inhoud }
}

/** Alleen een echte mp4 uit het document zelf, binnen de grenzen van de
 *  editor. Een bewerkt bestand met een webadres of een andere soort video komt
 *  er niet doorheen. */
const MAX_VIDEO_TEKENS = 12_000_000

function leesVideoClip(raw: unknown): Card['video'] {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Partial<NonNullable<Card['video']>>
  if (typeof v.src !== 'string' || !v.src.startsWith('data:video/mp4;base64,')) return null
  if (v.src.length > MAX_VIDEO_TEKENS) return null
  const duur = Number(v.duur)
  return {
    naam: typeof v.naam === 'string' ? v.naam.slice(0, 200) : '',
    src: v.src,
    width: Number(v.width) || 0,
    height: Number(v.height) || 0,
    duur: Number.isFinite(duur) ? Math.min(MAX_VIDEO_SECONDEN * 2, Math.max(0, duur)) : 0,
    poster: typeof v.poster === 'string' && v.poster.startsWith('data:image/') ? v.poster : '',
    alt: typeof v.alt === 'string' ? v.alt : '',
  }
}

function normaliseMedia(raw: unknown): Card['media'] {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as NonNullable<Card['media']>
  return {
    src: veiligeSrc(String(m.src ?? '')),
    mime: String(m.mime ?? 'image/jpeg'),
    width: Number(m.width) || 0,
    height: Number(m.height) || 0,
    alt: String(m.alt ?? ''),
    caption: String(m.caption ?? ''),
    credit: String(m.credit ?? ''),
    adjust: { ...DEFAULT_ADJUST, ...(m.adjust ?? {}) },
    annotations: normaliseAnnotations(m.annotations),
  }
}

/** Een losse kleur uit een bestand: alleen echte hex, anders 'volg het thema'. */
function veiligeKleurOfNull(waarde: unknown): string | null {
  return typeof waarde === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(waarde.trim())
    ? waarde.trim()
    : null
}

/**
 * De vorm van de citaatkaart, ook uit bestanden van vóór `quoteStyle`.
 *
 * Die kenden alleen `quoteFrame`: aan betekende een gekleurd vlak over een
 * volle foto, uit een gedimde foto met de tekst erover. Dat zijn nu 'kader'
 * en 'over', dus een oud bestand gaat er ongewijzigd uitzien.
 */
function leesQuoteStyle(input: Partial<Card>): QuoteStyle {
  const stijl = (input as { quoteStyle?: unknown }).quoteStyle
  if (stijl === 'over' || stijl === 'kader' || stijl === 'naast') return stijl
  return (input as { quoteFrame?: unknown }).quoteFrame === true ? 'kader' : 'over'
}

/** Een fractie tussen 0 en 1. Alles daarbuiten of onleesbaar valt terug op de
 *  standaard; een NaN in een positie zou een kaart onzichtbaar maken. */
function fractie(waarde: unknown, terugval: number): number {
  return typeof waarde === 'number' && Number.isFinite(waarde)
    ? Math.min(1, Math.max(0, waarde))
    : terugval
}

function leesTekst(waarde: unknown): string {
  if (typeof waarde !== 'string' || waarde === '') return ''
  return isHtml(waarde) ? sanitizeRich(waarde) : tekstNaarHtml(waarde)
}

function normaliseAnnotations(raw: unknown): Annotation[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item): Annotation[] => {
    if (!item || typeof item !== 'object') return []
    const a = item as Partial<Annotation>
    if (typeof a.x !== 'number' || typeof a.y !== 'number') return []
    const klem = (n: number) => Math.min(1, Math.max(0, n))
    const x = klem(a.x)
    const y = klem(a.y)
    return [
      {
        id: typeof a.id === 'string' ? a.id : newId(),
        x,
        y,
        // Oudere bestanden kennen geen ballonpositie; die krijgt hij dan naast
        // het anker, weg van de dichtstbijzijnde rand.
        bx: typeof a.bx === 'number' ? klem(a.bx) : klem(x > 0.55 ? x - 0.3 : x + 0.3),
        by: typeof a.by === 'number' ? klem(a.by) : y,
        text: typeof a.text === 'string' ? a.text : '',
        reveal: a.reveal === 'hover' ? 'hover' : 'always',
        line: a.line !== false,
        dotColor: veiligeKleurOfNull(a.dotColor),
        textColor: veiligeKleurOfNull(a.textColor),
        balloonColor: veiligeKleurOfNull(a.balloonColor),
        // Alleen ingebedde afbeeldingen; een pad of webadres uit een bewerkt
        // bestand hoort hier niet doorheen te komen.
        icon: typeof a.icon === 'string' && a.icon.startsWith('data:image/') ? a.icon : null,
        // Buiten bereik of onleesbaar: terug naar de standaardmaat. Een 0 of
        // een NaN zou de markering onvindbaar klein maken.
        size:
          typeof a.size === 'number' && Number.isFinite(a.size)
            ? Math.min(3, Math.max(0.4, a.size))
            : 1,
      },
    ]
  })
}

/**
 * Een datum uit een bestand kan van alles zijn: een ouder formaat, handmatig
 * aangepast, of half ingevuld. Hier gaat hij door dezelfde molen als
 * gebruikersinvoer, zodat de speler nooit "undefined januari" toont en sortKey
 * nooit NaN oplevert.
 */
/**
 * Een geopend bestand is niet te vertrouwen. Beeld hoort ingebed te zijn
 * (data:) of, voor het meegeleverde voorbeeld, een relatief pad. Een absolute
 * URL met schema — http(s), javascript, wat dan ook — gaat eruit: die zou bij
 * de kijker een extern adres aanroepen zodra de kaart in beeld komt.
 */
function veiligeSrc(src: string): string {
  if (src.startsWith('data:image/') || src.startsWith('blob:')) return src
  if (/^[a-z][a-z0-9+.-]*:/i.test(src)) return ''
  return src
}

/** Alleen echte hex-kleuren; via een bestand binnengekomen CSS zoals
 *  url(…) hoort nooit in een style-attribuut te belanden. */
function veiligThema(raw: unknown, basis: TimelineDoc['theme']): TimelineDoc['theme'] {
  const input = (raw ?? {}) as Record<string, unknown>
  const kleur = (waarde: unknown, terugval: string) =>
    typeof waarde === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(waarde.trim())
      ? waarde.trim()
      : terugval
  return {
    background: kleur(input.background, basis.background),
    text: kleur(input.text, basis.text),
    accent: kleur(input.accent, basis.accent),
  }
}

function normaliseDate(raw: unknown): PartialDate | null {
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Partial<PartialDate>
  if (typeof d.year !== 'number' || !Number.isFinite(d.year)) return null

  // De precisie in het bestand mag niet meer beloven dan de velden waarmaken:
  // 'minute' zonder uur wordt teruggebracht tot wat er wél staat.
  const heeftMaand = typeof d.month === 'number' && Number.isFinite(d.month)
  const heeftDag = heeftMaand && typeof d.day === 'number' && Number.isFinite(d.day)
  const heeftTijd = heeftDag && typeof d.hour === 'number' && Number.isFinite(d.hour)

  return buildDate(
    d.year,
    heeftMaand ? d.month : undefined,
    heeftDag ? d.day : undefined,
    heeftTijd ? d.hour : undefined,
    heeftTijd && typeof d.minute === 'number' ? d.minute : undefined,
  )
}
