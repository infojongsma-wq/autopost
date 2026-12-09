import type { ChartData, ChartKind, ChartSeries } from './types'
import { contrastRatio } from './contrast'
import { OOST_BLAUW, OOST_CREME, OOST_DONKERBLAUW, OOST_LICHTBLAUW, isLicht, meng } from './palette'

/** De huisstijl staat niet meer dan drie accentkleuren in één grafiek toe. */
export const MAX_REEKSEN = 3

/** Een cirkeldiagram met meer delen dan dit is niet meer te onderscheiden;
 *  zo veel kleuren heeft de huisstijl ook niet. */
export const MAX_TAARTDELEN = 8

/** Meer labels dan dit wordt onleesbaar, ook als lijn. */
export const MAX_LABELS = 200

export function emptyChart(): ChartData {
  return {
    soort: 'kolom',
    labels: ['', '', ''],
    reeksen: [nieuweReeks('', 3)],
    eenheid: '',
    bron: '',
    uitgelicht: null,
    toonWaarden: true,
  }
}

export function nieuweReeks(naam: string, aantal: number): ChartSeries {
  return {
    id: Math.random().toString(36).slice(2, 10),
    naam,
    kleur: null,
    waarden: Array.from({ length: aantal }, () => null),
  }
}

/** Is dit een cirkeldiagram of een donut? Die laten één reeks zien. */
export function isTaart(soort: ChartKind): boolean {
  return soort === 'cirkel' || soort === 'donut'
}

/**
 * De delen van een cirkeldiagram: elk label met een getal boven nul, uit de
 * eerste reeks, met hun aandeel in het geheel. Nul, een negatief getal en
 * 'geen gegeven' hebben geen taartpunt.
 */
export function taartDelen(chart: ChartData): { i: number; w: number; aandeel: number }[] {
  const waarden = chart.reeksen[0]?.waarden ?? []
  const delen = chart.labels
    .map((_, i) => ({ i, w: waarden[i] ?? null }))
    .filter((d): d is { i: number; w: number } => d.w !== null && d.w > 0)
  const totaal = delen.reduce((som, d) => som + d.w, 0)
  return delen.map((d) => ({ ...d, aandeel: totaal > 0 ? d.w / totaal : 0 }))
}

/** Zijn er cijfers om te tekenen? */
export function heeftCijfers(chart: ChartData): boolean {
  if (isTaart(chart.soort)) return taartDelen(chart).length > 0
  return chart.reeksen.some((r) => r.waarden.some((w) => w !== null))
}

/** Grotere getallen tellen niet mee: daarbij rekent een schaalverdeling niet
 *  meer betrouwbaar, en geen grafiek op een nieuwssite heeft ze nodig. */
export const MAX_GETAL = 1e15

/**
 * Een getal zoals een redacteur het typt of uit Excel plakt.
 *
 * Nederlands eerst: '12,5' is twaalf en een half en '1.234' is duizend
 * tweehonderdvierendertig. Staan er punt én komma in, dan is het laatste teken
 * de decimaal — zo werkt '1,234.5' uit een Engelse sheet ook. Eenheden en
 * spaties eromheen ('12 %', '€ 1.200', '+3,5%') worden genegeerd. Wat
 * dubbelzinnig blijft ('5,5,5'), is geen getal: liever een rood vakje dan een
 * waarde die stilletjes tien keer te groot is.
 */
export function leesGetal(invoer: string): number | null {
  // Alleen woorden die 'ongeveer' betekenen mogen vóór het getal weg: 'Q1,5'
  // of 'Week 1,10' is een label, geen 1,5.
  let s = invoer
    .trim()
    .replace(/^(ca\.?|circa|ongeveer|ruim|bijna|±|~|≈)\s*/i, '')
    .replace(/[\s\u00a0%€$£]/g, '')
    .replace(/[−–]/g, '-')
  s = s.replace(/^\+(?=[\d.,])/, '')
  if (s === '' || s === '-') return null
  // '.5' en ',5': een decimaal zonder nul ervoor.
  s = s.replace(/^(-?)[.,](?=\d)/, '$10.')
  // Een eenheid erachter ('mm') mag weg; letters ervoor of midden in het
  // getal betekenen dat het geen getal is ('Zwolle,120'). Geen lookbehind:
  // oudere iPhones (Safari vóór 16.4) weigeren dan het hele script, en
  // daarmee de tijdlijn.
  s = s.replace(/(\d)[a-z]+\.?$/i, '$1')
  if (!/^-?[\d.,]+$/.test(s)) return null

  const punt = s.lastIndexOf('.')
  const komma = s.lastIndexOf(',')
  if (punt >= 0 && komma >= 0) {
    s = punt > komma ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.')
  } else if (komma >= 0) {
    // Eén komma is een decimaal; meerdere alleen als duizendtallen in
    // Engelse notatie ('1,234,567').
    if ((s.match(/,/g) ?? []).length === 1) s = s.replace(',', '.')
    else if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '')
    else return null
  } else if (punt >= 0) {
    // '1.234' en '1.234.567' zijn Nederlandse duizendtallen, '12.5' en
    // '0.125' decimalen: een groep die met een nul begint, is nooit een
    // duizendtal.
    if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
    else if ((s.match(/\./g) ?? []).length > 1) return null
  }
  const n = Number(s)
  return Number.isFinite(n) && Math.abs(n) <= MAX_GETAL ? n : null
}

/** Wat in een statistiektabel 'geen gegeven' betekent. */
const ONTBREEKT = new Set(['', '-', '.', '..', '...', 'x', '?', 'nvt', 'n.v.t.', 'nb', 'n.b.'])
const ontbreekt = (cel: string) => ONTBREEKT.has(cel.trim().toLowerCase())

/** Splitst één regel op een scheidingsteken, met aanhalingstekens zoals in
 *  een CSV-bestand: "12,5" blijft één cel. */
function splitsRegel(regel: string, scheiding: string): string[] {
  const cellen: string[] = []
  let cel = ''
  let tussenAanhalingstekens = false
  for (let i = 0; i < regel.length; i++) {
    const t = regel[i]
    if (t === '"') {
      if (tussenAanhalingstekens && regel[i + 1] === '"') {
        cel += '"'
        i++
      } else {
        tussenAanhalingstekens = !tussenAanhalingstekens
      }
    } else if (t === scheiding && !tussenAanhalingstekens) {
      cellen.push(cel.trim())
      cel = ''
    } else {
      cel += t
    }
  }
  cellen.push(cel.trim())
  return cellen
}

/**
 * Geplakte tekst als rijen en cellen.
 *
 * Kolommen gescheiden door tabs (zo plakt elk rekenblad), puntkomma's (zo
 * exporteert een Nederlandse Excel) of komma's (een Engelse CSV — maar alleen
 * als elke regel er evenveel heeft en de regels niet gewoon losse getallen
 * met een decimale komma zijn). Hooguit MAX_LABELS rijen plus een koprij;
 * wat meer is, wordt niet eens bekeken.
 */
export function splitsTabel(tekst: string): { rijen: string[][]; afgekapt: boolean } {
  const alle = tekst.replace(/\r\n?/g, '\n').split('\n').filter((r) => r.trim() !== '')
  const regels = alle.slice(0, MAX_LABELS + 1)
  const afgekapt = alle.length > regels.length

  const komma = (r: string) => splitsRegel(r, ',').length - 1
  // 'Zwolle 12,5' is een label met een getal, geen CSV met een komma erin.
  const labelEnGetal = (r: string) => {
    const m = r.trim().match(/^(.*\S)\s+(\S+)$/)
    return !!m && leesGetal(m[2]) !== null
  }
  const scheiding = regels.some((r) => r.includes('\t'))
    ? '\t'
    : regels.some((r) => r.includes(';'))
      ? ';'
      : regels.length > 0 &&
          komma(regels[0]) > 0 &&
          regels.every((r) => komma(r) === komma(regels[0])) &&
          !regels.every((r) => leesGetal(r) !== null) &&
          !regels.every(labelEnGetal)
        ? ','
        : null

  const rijen = regels.map((r) => {
    if (scheiding) return splitsRegel(r, scheiding)
    // Zonder scheidingsteken: 'Zwolle 12,5' en '2019 612,4' → label en getal.
    // Behalve een getal met spaties als duizendtallen: '1 234 567'.
    const regel = r.trim()
    if (/^-?\d{1,3}( \d{3})+([.,]\d+)?$/.test(regel)) return [regel]
    const m = regel.match(/^(.*\S)\s+(\S+)$/)
    return m && leesGetal(m[2]) !== null ? [m[1], m[2]] : [regel]
  })
  return { rijen, afgekapt }
}

/**
 * Cellen die uit Excel, Google Sheets of Numbers geplakt zijn, als tabel met
 * twee of meer kolommen. De eerste kolom wordt de labels; is de eerste rij
 * tekst, dan zijn dat de namen van de reeksen. Eén kolom is geen tabel maar
 * een rijtje voor de kolom waarin geplakt wordt — dat regelt de editor.
 */
export function leesTabel(tekst: string): { labels: string[]; reeksen: ChartSeries[]; afgekapt: boolean } | null {
  const { rijen, afgekapt: teLang } = splitsTabel(tekst)
  if (rijen.length === 0) return null
  let breedte = 0
  for (const r of rijen) breedte = Math.max(breedte, r.length)
  if (breedte < 2) return null

  // Een koprij herken je aan tekst boven de cijfers ('Neerslag', 'Q1',
  // 'Week 1'), of aan alleen jaartallen: '2024' en '2025' als namen van twee
  // reeksen. Een streepje voor 'geen gegeven' telt niet als kop.
  const isJaar = (c: string) => /^(18|19|20|21)\d{2}$/.test(c.trim())
  const isTekst = (c: string) =>
    leesGetal(c) === null || (/^[a-z]/i.test(c.trim()) && !/^ca\b/i.test(c.trim()))
  const kop = rijen[0].slice(1).filter((c) => !ontbreekt(c))
  const heeftKop =
    rijen.length > 1 &&
    kop.length > 0 &&
    (kop.some(isTekst) || (kop.length > 1 && kop.every(isJaar) && new Set(kop).size === kop.length))
  const data = (heeftKop ? rijen.slice(1) : rijen).slice(0, MAX_LABELS)
  if (data.length === 0) return null

  const aantalReeksen = Math.min(MAX_REEKSEN, breedte - 1)
  const reeksen = Array.from({ length: aantalReeksen }, (_, j) => ({
    ...nieuweReeks(heeftKop ? (rijen[0][j + 1] ?? '') : '', data.length),
    waarden: data.map((r) => leesGetal(r[j + 1] ?? '')),
  }))

  return {
    labels: data.map((r) => r[0] ?? ''),
    reeksen,
    afgekapt: breedte - 1 > MAX_REEKSEN || teLang || (heeftKop ? rijen.length - 1 : rijen.length) > MAX_LABELS,
  }
}

/**
 * Hoeveel decimalen de cijfers nodig hebben: zoveel als het preciesste getal,
 * met een maximum van vier. 0,004 blijft zo 0,004 en wordt geen 0,00.
 */
export function decimalenVan(chart: ChartData): number {
  let max = 0
  for (const r of chart.reeksen) {
    for (const w of r.waarden) {
      if (w === null || w === 0) continue
      let d = 0
      while (d < 4 && Math.abs(Number(w.toFixed(d)) - w) > Math.abs(w) * 1e-9) d++
      max = Math.max(max, d)
    }
  }
  return max
}

/**
 * Een getal zoals het in de grafiek staat: Nederlandse notatie, met de eenheid
 * op de plek waar je hem verwacht. Procent eraan vast, de euro ervoor ('€ 12',
 * ook '€ 12 mln'), een eenheid per iets erachter ('0,35 €/kWh'), de rest er
 * met een spatie achter.
 */
export function formatGetal(n: number, eenheid: string, decimalen: number, metEenheid = true): string {
  const tekst = new Intl.NumberFormat('nl-NL', {
    minimumFractionDigits: decimalen,
    maximumFractionDigits: decimalen,
  }).format(n)
  const e = eenheid.trim()
  if (!metEenheid || e === '') return tekst
  if (e === '%') return `${tekst}%`
  if (/^[€$£]$/.test(e)) return `${e} ${tekst}`
  const munt = e.match(/^([€$£])\s*([^/].*)$/)
  if (munt) return `${munt[1]} ${tekst} ${munt[2]}`
  return `${tekst} ${e}`
}

/** Hoort de eenheid bij elk getal op de as, of zou dat druk worden? */
export function eenheidOpAs(eenheid: string): boolean {
  const e = eenheid.trim()
  return e === '%' || /^[€$£]$/.test(e)
}

/**
 * Een schaalverdeling met ronde getallen: 0, 5, 10, 15 in plaats van 0, 4,3,
 * 8,6. Het bereik wordt naar buiten afgerond, zodat de hoogste staaf nooit
 * tegen de bovenkant aan loopt.
 *
 * Nooit meer dan vijftig stappen, en een bereik dat in de afrondingsruis valt
 * (0,3 tegen 0,30000000000000004) telt als één waarde: anders kan de lus
 * eindeloos doorgaan en loopt de pagina vast.
 */
export function mooieSchaal(min: number, max: number, doelAantal = 5): { min: number; max: number; stappen: number[] } {
  const terugval = { min: 0, max: 1, stappen: [0, 1] }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return terugval
  if (min > max) [min, max] = [max, min]
  if (max - min <= Math.max(Math.abs(min), Math.abs(max)) * 1e-9) {
    const midden = (min + max) / 2
    if (Math.abs(midden) < 1e-12) return terugval
    const rond = Math.abs(midden) * 0.5
    min = midden > 0 ? 0 : midden - rond
    max = midden < 0 ? 0 : midden + rond
  }
  const ruw = (max - min) / Math.max(1, doelAantal)
  const macht = Math.pow(10, Math.floor(Math.log10(ruw)))
  const fractie = ruw / macht
  const stap = (fractie <= 1 ? 1 : fractie <= 2 ? 2 : fractie <= 2.5 ? 2.5 : fractie <= 5 ? 5 : 10) * macht
  const onder = Math.floor(min / stap + 1e-9) * stap
  const boven = Math.ceil(max / stap - 1e-9) * stap
  const aantal = Math.round((boven - onder) / stap)
  if (![stap, onder, boven].every(Number.isFinite) || stap <= 0 || aantal < 1 || aantal > 50) {
    return max > min ? { min, max, stappen: [min, max] } : terugval
  }
  const stappen = Array.from({ length: aantal + 1 }, (_, k) => Number((onder + k * stap).toPrecision(12)))
  return { min: stappen[0], max: stappen[aantal], stappen }
}

/**
 * Het bereik van de waarde-as.
 *
 * Staven beginnen altijd bij nul — een staaf die halverwege begint, overdrijft
 * het verschil; de huisstijl verbiedt het ook. Een lijn mag inzoomen op waar de
 * cijfers zitten, tenzij nul er vlakbij ligt.
 */
export function bereik(chart: ChartData): { min: number; max: number } {
  let min = Infinity
  let max = -Infinity
  for (const r of chart.reeksen) {
    for (const w of r.waarden) {
      if (w === null) continue
      min = Math.min(min, w)
      max = Math.max(max, w)
    }
  }
  if (!Number.isFinite(min)) return { min: 0, max: 1 }
  if (chart.soort !== 'lijn') return { min: Math.min(0, min), max: Math.max(0, max) }
  if (min >= 0 && min <= max * 0.5) return { min: 0, max }
  if (max <= 0 && max >= min * 0.5) return { min, max: 0 }
  return { min, max }
}

/**
 * De kleur van elke reeks.
 *
 * Een eigen keuze gaat voor. Anders de eerste kleur uit de rij die genoeg
 * afsteekt tegen de achtergrond en nog niet gebruikt is. Het accent van de
 * tijdlijn komt eerst. Op een donkere of blauwe achtergrond volgen geel en
 * crème — de combinatie uit de huisstijlvoorbeelden — en dan donkerblauw, dat
 * van beide duidelijk verschilt; op een lichte achtergrond donkerblauw en rood.
 *
 * De ondergrens is 2,5:1 en niet de 3:1 van WCAG: de huisstijl schrijft geel
 * op Oost Blauw voor (2,7:1), en de getallen staan er in tekstkleur bij.
 */
function kandidaatKleuren(achtergrond: string, accent: string): string[] {
  const kandidaten = isLicht(achtergrond)
    ? [accent, OOST_DONKERBLAUW, '#FF4242', '#8F00FF', OOST_BLAUW, '#FF6813', '#ABBF3D', '#FFAF16']
    : [accent, '#FFAF16', OOST_CREME, OOST_DONKERBLAUW, OOST_LICHTBLAUW, '#ABBF3D', '#FF4242', '#8F00FF', '#FF6813', OOST_BLAUW]
  return kandidaten.filter((k) => contrastRatio(k, achtergrond) >= 2.5)
}

/**
 * De kleuren van de delen van een cirkeldiagram, in volgorde: het accent van
 * de tijdlijn eerst, dan de rest van de rij uit `reeksKleuren`, zonder
 * dubbelen. Bij meer delen dan kleuren komen ze terug in een tint (de editor
 * waarschuwt vanaf MAX_TAARTDELEN).
 */
export function taartKleuren(aantal: number, achtergrond: string, accent: string): string[] {
  // Het accent staat soms ook elders in de rij (geel op het blauwe thema, blauw
  // op het lichte): elke kleur komt maar één keer voor.
  const uniek: string[] = []
  for (const k of kandidaatKleuren(achtergrond, accent)) {
    if (!uniek.some((u) => u.toLowerCase() === k.toLowerCase())) uniek.push(k)
  }
  const bron = uniek.length > 0 ? uniek : [accent]
  // Is de rij op, dan komen dezelfde kleuren terug in een tint richting de
  // achtergrond.
  return Array.from({ length: aantal }, (_, i) => {
    const kleur = bron[i % bron.length]
    return i < bron.length ? kleur : meng(kleur, achtergrond, 0.6)
  })
}

export function reeksKleuren(reeksen: ChartSeries[], achtergrond: string, accent: string): string[] {
  const genoeg = kandidaatKleuren(achtergrond, accent)
  const gebruikt = new Set(
    reeksen.filter((r) => r.kleur).map((r) => (r.kleur as string).toLowerCase()),
  )

  const gekozen = reeksen.filter((r) => r.kleur).map((r) => r.kleur as string)
  // Twee kleuren die alleen naast elkaar te onderscheiden zijn — crème en
  // lichtblauw, geel en groen — maken een legenda waardeloos.
  const onderscheidbaar = (k: string) => gekozen.every((g) => contrastRatio(k, g) >= 1.3)
  return reeksen.map((r) => {
    if (r.kleur) return r.kleur
    const vrij =
      genoeg.find((k) => !gebruikt.has(k.toLowerCase()) && onderscheidbaar(k)) ??
      genoeg.find((k) => !gebruikt.has(k.toLowerCase())) ??
      genoeg[0] ??
      accent
    gebruikt.add(vrij.toLowerCase())
    gekozen.push(vrij)
    return vrij
  })
}

/** De kleur van de staven die níet uitgelicht zijn: een vlakke tint tussen
 *  tekst en achtergrond, zichtbaar maar terughoudend. */
export function gedempt(tekst: string, achtergrond: string): string {
  return meng(tekst, achtergrond, 0.34)
}

export function chartKindLabel(soort: ChartKind): string {
  switch (soort) {
    case 'kolom': return 'Kolommen'
    case 'staaf': return 'Staven'
    case 'lijn': return 'Lijn'
    case 'cirkel': return 'Cirkel'
    case 'donut': return 'Donut'
  }
}

/**
 * Een grafiek uit een bestand. Alles wat niet klopt, valt terug op iets dat
 * wél te tekenen is: een reeks met te weinig waarden wordt aangevuld, een
 * getal dat geen getal is wordt 'geen gegeven'.
 */
export function normaliseChart(raw: unknown): ChartData {
  const basis = emptyChart()
  if (!raw || typeof raw !== 'object') return basis
  const c = raw as Partial<ChartData>

  // Alleen tekst, getallen en ja/nee worden een label; een object kan bij het
  // omzetten naar tekst een fout gooien, en dan weigert het hele bestand.
  const labels = Array.isArray(c.labels)
    ? c.labels
        .slice(0, MAX_LABELS)
        .map((l: unknown) =>
          typeof l === 'string' ? l : typeof l === 'number' || typeof l === 'boolean' ? String(l) : '',
        )
    : basis.labels
  const aantal = labels.length

  const reeksenRuw = Array.isArray(c.reeksen) ? c.reeksen : []
  const ids = new Set<string>()
  const reeksen: ChartSeries[] = reeksenRuw
    .filter((r): r is ChartSeries => !!r && typeof r === 'object' && !Array.isArray(r))
    .slice(0, MAX_REEKSEN)
    .map((r) => {
      const waarden = Array.isArray(r.waarden) ? r.waarden : []
      // Twee reeksen met hetzelfde id zou React door elkaar halen.
      const id = typeof r.id === 'string' && r.id && !ids.has(r.id) ? r.id : nieuweReeks('', 0).id
      ids.add(id)
      return {
        id,
        naam: typeof r.naam === 'string' ? r.naam : '',
        kleur:
          typeof r.kleur === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(r.kleur.trim())
            ? r.kleur.trim()
            : null,
        waarden: Array.from({ length: aantal }, (_, i) => {
          const w = waarden[i]
          return typeof w === 'number' && Number.isFinite(w) && Math.abs(w) <= MAX_GETAL ? w : null
        }),
      }
    })

  const soort: ChartKind =
    c.soort === 'staaf' || c.soort === 'lijn' || c.soort === 'cirkel' || c.soort === 'donut' ? c.soort : 'kolom'
  const uitgelicht =
    typeof c.uitgelicht === 'number' && Number.isInteger(c.uitgelicht) && c.uitgelicht >= 0 && c.uitgelicht < aantal
      ? c.uitgelicht
      : null

  return {
    soort,
    labels,
    reeksen: reeksen.length > 0 ? reeksen : [nieuweReeks('', aantal)],
    eenheid: typeof c.eenheid === 'string' ? c.eenheid.slice(0, 24) : '',
    bron: typeof c.bron === 'string' ? c.bron : '',
    uitgelicht,
    toonWaarden: c.toonWaarden !== false,
  }
}
