import type { ChartData, ChartKind, ChartSeries } from './types'
import { contrastRatio } from './contrast'
import { OOST_BLAUW, OOST_CREME, OOST_DONKERBLAUW, OOST_LICHTBLAUW, isLicht, meng } from './palette'

/** De huisstijl staat niet meer dan drie accentkleuren in één grafiek toe. */
export const MAX_REEKSEN = 3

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

/** Zijn er cijfers om te tekenen? */
export function heeftCijfers(chart: ChartData): boolean {
  return chart.reeksen.some((r) => r.waarden.some((w) => w !== null))
}

/**
 * Een getal zoals een redacteur het typt of uit Excel plakt.
 *
 * Nederlands eerst: '12,5' is twaalf en een half en '1.234' is duizend
 * tweehonderdvierendertig. Staan er punt én komma in, dan is het laatste teken
 * de decimaal — zo werkt '1,234.5' uit een Engelse sheet ook. Eenheden en
 * spaties eromheen ('12 %', '€ 1.200') worden genegeerd.
 */
export function leesGetal(invoer: string): number | null {
  let s = invoer.trim().replace(/[\s %€$]/g, '').replace(/[−–]/g, '-')
  if (s === '' || s === '-') return null
  // Letters erachter of ervoor, zoals 'mm' of 'ca.', mogen weg; letters
  // midden in het getal betekenen dat het geen getal is.
  // Geen lookbehind: oudere iPhones (Safari vóór 16.4) weigeren dan het hele
  // script, en daarmee de tijdlijn.
  s = s.replace(/^[a-z.]+(?=[-\d])/i, '').replace(/(\d)[a-z]+\.?$/i, '$1')
  if (!/^-?[\d.,]+$/.test(s)) return null

  const punt = s.lastIndexOf('.')
  const komma = s.lastIndexOf(',')
  if (punt >= 0 && komma >= 0) {
    s = punt > komma ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.')
  } else if (komma >= 0) {
    // Alleen komma's: één komma is een decimaal; meerdere zijn duizendtallen
    // in Engelse notatie ('1,234,567').
    s = (s.match(/,/g) ?? []).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.')
  } else if (punt >= 0) {
    // Alleen punten: '1.234' en '1.234.567' zijn duizendtallen, '12.5' is een
    // decimaal. Precies drie cijfers na elke punt is het Nederlandse patroon.
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/**
 * Cellen die uit Excel, Google Sheets of Numbers geplakt zijn.
 *
 * Kolommen gescheiden door tabs (zo plakt elk rekenblad) of puntkomma's (zo
 * exporteert een Nederlandse Excel). De eerste kolom wordt de labels; is de
 * eerste rij geen getallen, dan zijn dat de namen van de reeksen.
 */
export function leesTabel(tekst: string): { labels: string[]; reeksen: ChartSeries[]; afgekapt: boolean } | null {
  const regels = tekst
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((r) => r.trim() !== '')
  if (regels.length === 0) return null

  const scheiding = regels.some((r) => r.includes('\t')) ? '\t' : regels.some((r) => r.includes(';')) ? ';' : null
  const rijen = regels.map((r) => {
    if (scheiding) return r.split(scheiding).map((c) => c.trim())
    // Zonder scheidingsteken: 'Zwolle 12,5' → label en getal.
    const m = r.trim().match(/^(.*\S)\s+(\S+)$/)
    return m && leesGetal(m[2]) !== null ? [m[1], m[2]] : [r.trim()]
  })

  const breedte = Math.max(...rijen.map((r) => r.length))
  // Eén kolom: alleen getallen, of alleen labels.
  if (breedte === 1) {
    const getallen = rijen.map((r) => leesGetal(r[0]))
    if (getallen.every((g) => g === null)) return null
    return {
      labels: rijen.map(() => ''),
      reeksen: [{ ...nieuweReeks('', rijen.length), waarden: getallen }],
      afgekapt: false,
    }
  }

  // Een koprij herken je aan een lege hoekcel, aan tekst boven de cijfers, of
  // aan alleen jaartallen: '2024' en '2025' als namen van twee reeksen.
  const kop = rijen[0].slice(1).filter((c) => c !== '')
  const isJaar = (c: string) => /^(18|19|20|21)\d{2}$/.test(c.trim())
  const heeftKop =
    kop.length > 0 &&
    (rijen[0][0] === '' ||
      kop.some((c) => leesGetal(c) === null) ||
      (kop.length > 1 && kop.every(isJaar) && new Set(kop).size === kop.length && rijen.length > 1))
  const data = heeftKop ? rijen.slice(1) : rijen
  if (data.length === 0) return null

  const aantalReeksen = Math.min(MAX_REEKSEN, breedte - 1)
  const rijenTeVeel = data.length > MAX_LABELS
  const rijenOver = data.slice(0, MAX_LABELS)

  const reeksen = Array.from({ length: aantalReeksen }, (_, j) => ({
    ...nieuweReeks(heeftKop ? (rijen[0][j + 1] ?? '') : '', rijenOver.length),
    waarden: rijenOver.map((r) => leesGetal(r[j + 1] ?? '')),
  }))

  return {
    labels: rijenOver.map((r) => r[0] ?? ''),
    reeksen,
    afgekapt: breedte - 1 > MAX_REEKSEN || rijenTeVeel,
  }
}

/** Hoeveel decimalen de cijfers zelf hebben, met een maximum van twee. */
export function decimalenVan(chart: ChartData): number {
  let max = 0
  for (const r of chart.reeksen) {
    for (const w of r.waarden) {
      if (w === null) continue
      const tekst = String(w)
      const punt = tekst.indexOf('.')
      if (punt >= 0) max = Math.max(max, tekst.length - punt - 1)
    }
  }
  return Math.min(2, max)
}

/**
 * Een getal zoals het in de grafiek staat: Nederlandse notatie, met de eenheid
 * op de plek waar je hem verwacht. Procent eraan vast, de euro ervoor, de rest
 * er met een spatie achter.
 */
export function formatGetal(n: number, eenheid: string, decimalen: number, metEenheid = true): string {
  const tekst = new Intl.NumberFormat('nl-NL', {
    minimumFractionDigits: decimalen,
    maximumFractionDigits: decimalen,
  }).format(n)
  const e = eenheid.trim()
  if (!metEenheid || e === '') return tekst
  if (e === '%') return `${tekst}%`
  if (/^[€$£]/.test(e)) return `${e} ${tekst}`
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
 */
export function mooieSchaal(min: number, max: number, doelAantal = 5): { min: number; max: number; stappen: number[] } {
  if (min === max) {
    if (min === 0) return { min: 0, max: 1, stappen: [0, 1] }
    const rond = Math.abs(min) * 0.5
    min = min > 0 ? 0 : min - rond
    max = max < 0 ? 0 : max + rond
  }
  const ruw = (max - min) / Math.max(1, doelAantal)
  const macht = Math.pow(10, Math.floor(Math.log10(ruw)))
  const fractie = ruw / macht
  const stap = (fractie <= 1 ? 1 : fractie <= 2 ? 2 : fractie <= 2.5 ? 2.5 : fractie <= 5 ? 5 : 10) * macht
  const onder = Math.floor(min / stap + 1e-9) * stap
  const boven = Math.ceil(max / stap - 1e-9) * stap
  const stappen: number[] = []
  for (let v = onder; v <= boven + stap * 1e-6; v += stap) {
    stappen.push(Math.round(v / stap) * stap)
  }
  return { min: onder, max: boven, stappen }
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
export function reeksKleuren(reeksen: ChartSeries[], achtergrond: string, accent: string): string[] {
  const kandidaten = isLicht(achtergrond)
    ? [accent, OOST_DONKERBLAUW, '#FF4242', '#8F00FF', OOST_BLAUW, '#FF6813', '#ABBF3D', '#FFAF16']
    : [accent, '#FFAF16', OOST_CREME, OOST_DONKERBLAUW, OOST_LICHTBLAUW, '#ABBF3D', '#FF4242', '#8F00FF', '#FF6813', OOST_BLAUW]
  const genoeg = kandidaten.filter((k) => contrastRatio(k, achtergrond) >= 2.5)
  const gebruikt = new Set(
    reeksen.filter((r) => r.kleur).map((r) => (r.kleur as string).toLowerCase()),
  )
  return reeksen.map((r) => {
    if (r.kleur) return r.kleur
    const vrij = genoeg.find((k) => !gebruikt.has(k.toLowerCase())) ?? genoeg[0] ?? accent
    gebruikt.add(vrij.toLowerCase())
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

  const labels = Array.isArray(c.labels)
    ? c.labels.slice(0, MAX_LABELS).map((l) => (typeof l === 'string' ? l : String(l ?? '')))
    : basis.labels
  const aantal = labels.length

  const reeksenRuw = Array.isArray(c.reeksen) ? c.reeksen.slice(0, MAX_REEKSEN) : []
  const reeksen: ChartSeries[] = reeksenRuw
    .filter((r): r is ChartSeries => !!r && typeof r === 'object')
    .map((r) => {
      const waarden = Array.isArray(r.waarden) ? r.waarden : []
      return {
        id: typeof r.id === 'string' && r.id ? r.id : nieuweReeks('', 0).id,
        naam: typeof r.naam === 'string' ? r.naam : '',
        kleur:
          typeof r.kleur === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(r.kleur.trim())
            ? r.kleur.trim()
            : null,
        waarden: Array.from({ length: aantal }, (_, i) => {
          const w = waarden[i]
          return typeof w === 'number' && Number.isFinite(w) ? w : null
        }),
      }
    })

  const soort: ChartKind = c.soort === 'staaf' || c.soort === 'lijn' ? c.soort : 'kolom'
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
