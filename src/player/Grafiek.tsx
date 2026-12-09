import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { ChartData, Theme } from '../model/types'
import {
  bereik,
  decimalenVan,
  eenheidOpAs,
  formatGetal,
  gedempt,
  heeftCijfers,
  isTaart,
  mooieSchaal,
  reeksKleuren,
  taartDelen,
  taartKleuren,
} from '../model/chart'
import { contrastRatio } from '../model/contrast'
import { rgba } from '../model/palette'

interface Props {
  chart: ChartData
  theme: Theme
}

/** Gemiddelde letterbreedte van Roobert als deel van de korpsgrootte. Een
 *  schatting, maar ruim genoeg om labels niet over elkaar te laten lopen. */
const LETTER = 0.57

const breedte = (tekst: string, fs: number) => tekst.length * fs * LETTER

/** 200 → 0 decimalen, 2,5 → 1, 0,25 → 2 — tot vier, net als de getallen. */
function decimalenVanStap(stap: number): number {
  const tekst = String(Number(Math.abs(stap).toFixed(6)))
  const punt = tekst.indexOf('.')
  return punt < 0 ? 0 : Math.min(4, tekst.length - punt - 1)
}

const stapVan = (stappen: number[]) => (stappen.length > 1 ? stappen[1] - stappen[0] : 1)
const klem = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function inkorten(tekst: string, max: number, fs: number): string {
  if (breedte(tekst, fs) <= max) return tekst
  const tekens = Math.max(1, Math.floor(max / (fs * LETTER)) - 1)
  return tekst.slice(0, tekens).trimEnd() + '…'
}

/** Een staaf met afgeronde kop en een rechte voet op de nullijn. */
function staafPad(x: number, y: number, b: number, h: number, richting: 'op' | 'neer' | 'rechts' | 'links'): string {
  if (b <= 0 || h <= 0) return ''
  const r = Math.min(3, b / 2, h)
  switch (richting) {
    case 'op':
      return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + b - r}Q${x + b},${y} ${x + b},${y + r}V${y + h}Z`
    case 'neer':
      return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + b - r}Q${x + b},${y + h} ${x + b},${y + h - r}V${y}Z`
    case 'rechts':
      return `M${x},${y}H${x + b - r}Q${x + b},${y} ${x + b},${y + r}V${y + h - r}Q${x + b},${y + h} ${x + b - r},${y + h}H${x}Z`
    case 'links':
      return `M${x + b},${y}H${x + r}Q${x},${y} ${x},${y + r}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + b}Z`
  }
}

/**
 * De labels onder de as, uitgedund tot ze niet over elkaar lopen: elk
 * `stap`-de label. Een uitgelicht label staat er altijd, ook buiten dat ritme;
 * de gewone labels die er dan overheen zouden vallen, wijken.
 */
function categorieLabels(
  labels: string[],
  stap: number,
  uitgelicht: number | null,
  plek: (i: number) => number,
  maxBreedte: number,
  fs: number,
  b: number,
): { i: number; tekst: string; x: number }[] {
  const doos = (i: number) => {
    const tekst = inkorten(labels[i], maxBreedte, fs)
    const half = breedte(tekst, fs) / 2
    const x = klem(plek(i), half, Math.max(half, b - half))
    return { i, tekst, x, links: x - half, rechts: x + half }
  }
  const u = uitgelicht !== null && uitgelicht < labels.length ? doos(uitgelicht) : null
  const uit: ReturnType<typeof doos>[] = []
  const raakt = (a: ReturnType<typeof doos>, b: ReturnType<typeof doos>) =>
    a.rechts + fs * 0.5 > b.links && a.links - fs * 0.5 < b.rechts
  for (let i = 0; i < labels.length; i++) {
    const d = i === uitgelicht ? u : i % stap === 0 ? doos(i) : null
    if (!d) continue
    if (u && d !== u && raakt(d, u)) continue
    // Een label tegen de rand aan schuift naar binnen en kan dan zijn buurman
    // raken: dan wijkt de buurman, behalve als die uitgelicht is.
    const vorige = uit[uit.length - 1]
    if (vorige && raakt(vorige, d)) {
      if (vorige === u) continue
      uit.pop()
    }
    uit.push(d)
  }
  return uit.map(({ i, tekst, x }) => ({ i, tekst, x }))
}

interface Tekening {
  inhoud: ReactNode
  /** Welk label hoort bij deze plek in het vak? null = geen. */
  indexBij: (x: number, y: number) => number | null
  /** Waar de uitleg bij label i moet staan, en aan welke kant. */
  anker: (i: number) => { x: number; y: number; kant: 'boven' | 'onder' | 'rechts' | 'links' }
}

/**
 * Een grafiek uit de cijfers van de redacteur, getekend in de kleuren van de
 * tijdlijn.
 *
 * Volgens de grafiekregels van de huisstijl: vlakke kleuren, alleen een as
 * links en onder, de getallen bij de staven, een bronregel eronder. Staven
 * beginnen altijd bij nul.
 *
 * De maat wordt gemeten en niet geschaald: een grafiek die meekrimpt als een
 * plaatje krijgt op een telefoon onleesbaar kleine cijfers. Hier blijven de
 * letters leesbaar en past de grafiek zich aan — minder labels, smallere
 * staven.
 *
 * Aanwijzen met de muis, aantikken met een vinger of de pijltjes links en
 * rechts op het toetsenbord laten bij elk label de precieze waarden zien. Voor
 * schermlezers staan alle cijfers ook in een verborgen tabel.
 */
export function Grafiek({ chart: invoer, theme }: Props) {
  // Een cirkeldiagram laat één reeks zien: de eerste. Verder niets in deze
  // component hoeft dat te weten.
  const chart = isTaart(invoer.soort) && invoer.reeksen.length > 1 ? { ...invoer, reeksen: invoer.reeksen.slice(0, 1) } : invoer
  const vakRef = useRef<HTMLDivElement>(null)
  const uitlegRef = useRef<HTMLDivElement>(null)
  const [maat, setMaat] = useState<{ b: number; h: number } | null>(null)
  const [actief, setActief] = useState<number | null>(null)
  const [voorgelezen, setVoorgelezen] = useState('')

  useLayoutEffect(() => {
    const el = vakRef.current
    if (!el) return
    // clientWidth en niet getBoundingClientRect: die laatste rekent een
    // lopende overgang (transform) mee en meet dan te klein.
    const meet = () => {
      const b = el.clientWidth
      const h = el.clientHeight
      setMaat((oud) => (oud && Math.abs(oud.b - b) < 1 && Math.abs(oud.h - h) < 1 ? oud : { b, h }))
    }
    meet()
    const observer = new ResizeObserver(meet)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const n = chart.labels.length
  const m = chart.reeksen.length
  const index = actief !== null && actief < n ? actief : null
  const leeg = n === 0 || !heeftCijfers(chart)

  const kleuren = reeksKleuren(chart.reeksen, theme.background, theme.accent)
  const demp = gedempt(theme.text, theme.background)
  const decimalen = decimalenVan(chart)
  const kortOpAs = eenheidOpAs(chart.eenheid)
  const voluit = (v: number) => formatGetal(v, chart.eenheid, decimalen)
  const kort = (v: number) => formatGetal(v, chart.eenheid, decimalen, kortOpAs)
  const uitlichten = chart.uitgelicht !== null && m === 1 ? chart.uitgelicht : null

  const kleurVan = (j: number, i: number) =>
    uitlichten !== null && chart.soort !== 'lijn' && i !== uitlichten ? demp : kleuren[j]

  const tekening =
    maat && !leeg && maat.b > 40 && maat.h > 40
      ? teken(chart, maat.b, maat.h, {
          theme,
          kleurVan,
          kleuren,
          kort,
          opAs: (v, stap) => formatGetal(v, chart.eenheid, decimalenVanStap(stap), kortOpAs),
          voluit,
          decimalen,
          uitlichten,
          actief: index,
          eenheidKop: !kortOpAs && chart.eenheid.trim() !== '' ? chart.eenheid.trim() : null,
        })
      : null

  // De uitleg binnen het vak houden: eerst tekenen, dan meten, dan schuiven.
  useLayoutEffect(() => {
    const uitleg = uitlegRef.current
    if (!uitleg || !maat || index === null || !tekening) return
    const a = tekening.anker(index)
    const b = uitleg.offsetWidth
    const h = uitleg.offsetHeight
    let x = a.kant === 'rechts' ? a.x + 10 : a.kant === 'links' ? a.x - 10 - b : a.x - b / 2
    let y = a.kant === 'boven' ? a.y - 10 - h : a.kant === 'onder' ? a.y + 12 : a.y - h / 2
    x = klem(x, 2, Math.max(2, maat.b - b - 2))
    y = klem(y, 2, Math.max(2, maat.h - h - 2))
    uitleg.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  })

  const beschrijf = (i: number) => {
    const delen = chart.reeksen.map((r) => {
      const w = r.waarden[i]
      const waarde = w === null ? 'geen gegeven' : voluit(w)
      return m > 1 && r.naam ? `${r.naam} ${waarde}` : waarde
    })
    return `${chart.labels[i] || `Waarde ${i + 1}`}: ${delen.join(', ')}`
  }

  const kies = (i: number | null, metStem: boolean) => {
    setActief(i)
    if (metStem && i !== null) setVoorgelezen(beschrijf(i))
  }

  const plek = (e: React.PointerEvent) => {
    const r = vakRef.current?.getBoundingClientRect()
    if (!r || !tekening) return null
    return tekening.indexBij(e.clientX - r.left, e.clientY - r.top)
  }

  const opToets = (e: React.KeyboardEvent) => {
    if (leeg) return
    let volgende: number | null = null
    if (e.key === 'ArrowRight') volgende = index === null ? 0 : index + 1
    else if (e.key === 'ArrowLeft') volgende = index === null ? n - 1 : index - 1
    else if (e.key === 'Home') volgende = 0
    else if (e.key === 'End') volgende = n - 1
    else if (e.key === 'Escape' && index !== null) volgende = -1
    if (volgende === null) return
    // Voorbij het eerste of laatste label is de toets weer van de speler: in
    // de filmstrip bladert hij dan naar de volgende kaart.
    if (volgende >= n || (volgende < 0 && e.key !== 'Escape')) return
    e.preventDefault()
    e.stopPropagation()
    kies(volgende < 0 ? null : volgende, true)
  }

  const legenda =
    m > 1 && !leeg ? (
      <ul className="pc-chartlegenda" aria-hidden="true">
        {chart.reeksen.map((r, j) => (
          <li key={r.id}>
            <span className="pc-chartstaal" style={{ background: kleuren[j] }} />
            {r.naam || `Reeks ${j + 1}`}
          </li>
        ))}
      </ul>
    ) : null

  return (
    <div className={`pc-chart is-${chart.soort}`}>
      {legenda}
      <div
        ref={vakRef}
        className="pc-chartvak"
        tabIndex={leeg ? undefined : 0}
        role={leeg ? undefined : 'group'}
        aria-label={leeg ? undefined : 'Grafiek. Gebruik de pijltjes links en rechts om de waarden te horen.'}
        onKeyDown={opToets}
        onBlur={() => setActief(null)}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return
          setActief(plek(e))
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setActief(null)
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch') return
          // Tikken: aan, en nog eens op hetzelfde label weer uit.
          const i = plek(e)
          setActief(i === index ? null : i)
        }}
      >
        {leeg ? (
          <p className="pc-chartleeg" style={{ borderColor: rgba(theme.text, 0.35) }}>
            Nog geen cijfers
          </p>
        ) : (
          tekening && (
            <svg
              className="pc-chartsvg"
              width={maat?.b}
              height={maat?.h}
              viewBox={`0 0 ${maat?.b} ${maat?.h}`}
              aria-hidden="true"
              focusable="false"
            >
              {tekening.inhoud}
            </svg>
          )
        )}

        {index !== null && tekening && (
          <div
            ref={uitlegRef}
            className="pc-chartuitleg"
            style={{ background: theme.text, color: theme.background }}
            aria-hidden="true"
          >
            <strong>{chart.labels[index] || `Waarde ${index + 1}`}</strong>
            {chart.reeksen.map((r, j) => {
              const w = r.waarden[index]
              return (
                <span key={r.id} className="pc-chartuitleg-rij">
                  {m > 1 && <span className="pc-chartstaal" style={{ background: kleuren[j] }} />}
                  {m > 1 && r.naam && <span className="pc-chartuitleg-naam">{r.naam}</span>}
                  <span className="pc-chartuitleg-waarde">{w === null ? 'geen gegeven' : voluit(w)}</span>
                </span>
              )
            })}
          </div>
        )}
      </div>

      {!leeg && (
        <table className="sr-only">
          <thead>
            <tr>
              <th scope="col">Label</th>
              {chart.reeksen.map((r, j) => (
                <th key={r.id} scope="col">
                  {r.naam || (m > 1 ? `Reeks ${j + 1}` : 'Waarde')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.labels.map((label, i) => (
              <tr key={i}>
                <th scope="row">{label || `Waarde ${i + 1}`}</th>
                {chart.reeksen.map((r) => (
                  <td key={r.id}>{r.waarden[i] === null ? 'geen gegeven' : voluit(r.waarden[i] as number)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="sr-only" aria-live="polite">
        {voorgelezen}
      </div>
    </div>
  )
}

interface Opties {
  theme: Theme
  kleurVan: (reeks: number, label: number) => string
  kleuren: string[]
  kort: (v: number) => string
  /** Een getal op de as: met zoveel decimalen als de stap nodig heeft, niet
   *  zoveel als de cijfers hebben — '800', niet '800,0'. */
  opAs: (v: number, stap: number) => string
  uitlichten: number | null
  actief: number | null
  /** Een eenheid die niet bij elk getal past ('mm', 'inwoners'), komt één
   *  keer boven de as. */
  eenheidKop: string | null
  /** Een getal met zijn eenheid erbij, zoals in de uitleg. */
  voluit: (v: number) => string
  decimalen: number
}

function teken(chart: ChartData, b: number, h: number, o: Opties): Tekening {
  switch (chart.soort) {
    case 'staaf':
      return tekenStaven(chart, b, h, o)
    case 'lijn':
      return tekenLijn(chart, b, h, o)
    case 'cirkel':
      return tekenTaart(chart, b, h, o, false)
    case 'donut':
      return tekenTaart(chart, b, h, o, true)
    case 'kolom':
    default:
      return tekenKolommen(chart, b, h, o)
  }
}

/** De korpsgrootte groeit mee met de breedte, binnen leesbare grenzen. */
const korps = (b: number) => klem(b / 46, 11, 15)

/** De gedeelde lijnen: raster, nullijn, en de eenheid boven de as. */
function kleurenVanAs(theme: Theme) {
  return {
    raster: rgba(theme.text, 0.14),
    nul: rgba(theme.text, 0.6),
    label: rgba(theme.text, 0.78),
    band: rgba(theme.text, 0.07),
  }
}

function tekenKolommen(chart: ChartData, b: number, h: number, o: Opties): Tekening {
  const n = chart.labels.length
  const m = chart.reeksen.length
  const fs = korps(b)
  const fsW = fs * 0.95
  const as = kleurenVanAs(o.theme)

  const r = bereik(chart)
  const kopRuimte = o.eenheidKop ? fs * 1.6 : 0
  const doel = klem(Math.round((h - kopRuimte) / 60), 2, 6)
  const schaal = mooieSchaal(r.min, r.max, doel)
  const asTeksten = schaal.stappen.map((v) => o.opAs(v, stapVan(schaal.stappen)))
  const links = Math.max(...asTeksten.map((t) => breedte(t, fs))) + 10
  const plotB = Math.max(10, b - links - 4)
  const band = plotB / n
  const groep = Math.min(band * (n <= 3 ? 0.56 : 0.74), m * 72)
  const tussen = m > 1 ? Math.max(1, band * 0.025) : 0
  const staaf = Math.max(1, (groep - tussen * (m - 1)) / m)

  const waardeTeksten = chart.reeksen.flatMap((rk) => rk.waarden.map((w) => (w === null ? '' : o.kort(w))))
  const breedsteWaarde = Math.max(0, ...waardeTeksten.map((t) => breedte(t, fsW)))
  const waardenPassen =
    chart.toonWaarden && n <= 40 && breedsteWaarde <= (m === 1 ? band * 0.98 : staaf + tussen * 2)
  // Het getal onder een negatieve staaf mag niet in de labels eronder lopen.
  const negRuimte = waardenPassen && r.min < 0 ? fsW * 1.4 : 0

  const boven = kopRuimte + (waardenPassen ? fs * 1.7 : fs * 0.8)
  const onder = fs * 2.1 + negRuimte
  const vlak = { x: links, y: boven, b: plotB, h: Math.max(10, h - boven - onder) }

  const y = (v: number) => vlak.y + vlak.h - ((v - schaal.min) / (schaal.max - schaal.min)) * vlak.h
  const nul = y(klem(0, schaal.min, schaal.max))

  // Labels uitdunnen tot ze niet meer over elkaar lopen.
  const langste = Math.max(0, ...chart.labels.map((l) => breedte(l, fs)))
  const stap = Math.max(1, Math.ceil((langste + fs) / band))

  const inhoud = (
    <>
      {o.eenheidKop && (
        <text x={0} y={fs} fontSize={fs * 0.92} fill={as.label} className="gf-eenheid">
          {o.eenheidKop}
        </text>
      )}
      {schaal.stappen.map((v, k) => (
        <g key={k}>
          {v !== 0 && <line x1={vlak.x} x2={vlak.x + vlak.b} y1={y(v)} y2={y(v)} stroke={as.raster} strokeWidth={1} />}
          <text x={vlak.x - 8} y={y(v)} dy="0.34em" textAnchor="end" fontSize={fs} fill={as.label}>
            {asTeksten[k]}
          </text>
        </g>
      ))}
      {o.actief !== null && (
        <rect x={vlak.x + o.actief * band} y={vlak.y} width={band} height={vlak.h} fill={as.band} />
      )}
      {chart.labels.map((_, i) => {
        const x0 = vlak.x + i * band + (band - groep) / 2
        return chart.reeksen.map((rk, j) => {
          const w = rk.waarden[i]
          if (w === null) return null
          const x = x0 + j * (staaf + tussen)
          const top = Math.min(y(w), nul)
          const hoogte = Math.abs(y(w) - nul)
          return (
            <path
              key={`${i}-${j}`}
              className={`gf-staaf ${w < 0 ? 'is-neg' : ''}`}
              style={{ ['--i' as string]: i }}
              d={staafPad(x, top, staaf, hoogte, w < 0 ? 'neer' : 'op')}
              fill={o.kleurVan(j, i)}
            />
          )
        })
      })}
      <line x1={vlak.x} x2={vlak.x + vlak.b} y1={nul} y2={nul} stroke={as.nul} strokeWidth={1.5} />
      <line x1={vlak.x} x2={vlak.x} y1={vlak.y} y2={vlak.y + vlak.h} stroke={as.nul} strokeWidth={1.5} />
      {waardenPassen &&
        chart.labels.map((_, i) => {
          const x0 = vlak.x + i * band + (band - groep) / 2
          return chart.reeksen.map((rk, j) => {
            const w = rk.waarden[i]
            if (w === null) return null
            const x = x0 + j * (staaf + tussen) + staaf / 2
            return (
              <text
                key={`w${i}-${j}`}
                className="gf-waarde"
                style={{ ['--i' as string]: i }}
                x={x}
                y={w < 0 ? y(w) + fsW * 1.1 : y(w) - fsW * 0.5}
                textAnchor="middle"
                fontSize={fsW}
                fontWeight={600}
                fill={o.theme.text}
              >
                {o.kort(w)}
              </text>
            )
          })
        })}
      {categorieLabels(chart.labels, stap, o.uitlichten, (i) => vlak.x + (i + 0.5) * band, band * stap - fs * 0.5, fs, b).map(
        (l) => (
          <text
            key={`l${l.i}`}
            x={l.x}
            y={vlak.y + vlak.h + negRuimte + fs * 1.45}
            textAnchor="middle"
            fontSize={fs}
            fill={l.i === o.uitlichten ? o.theme.text : as.label}
            fontWeight={l.i === o.uitlichten ? 600 : undefined}
          >
            {l.tekst}
          </text>
        ),
      )}
    </>
  )

  return {
    inhoud,
    indexBij: (px) => klem(Math.floor((px - vlak.x) / band), 0, n - 1),
    anker: (i) => {
      let top = nul
      for (const rk of chart.reeksen) {
        const w = rk.waarden[i]
        if (w !== null) top = Math.min(top, y(w))
      }
      const x = vlak.x + (i + 0.5) * band
      return top < h * 0.32 ? { x, y: Math.max(top, vlak.y), kant: 'onder' } : { x, y: top, kant: 'boven' }
    },
  }
}

function tekenStaven(chart: ChartData, b: number, h: number, o: Opties): Tekening {
  const n = chart.labels.length
  const m = chart.reeksen.length
  const fs = korps(b)
  const fsW = fs * 0.95
  const as = kleurenVanAs(o.theme)

  const r = bereik(chart)
  const schaal = mooieSchaal(r.min, r.max, klem(Math.round(b / 110), 2, 6))
  const asStap = stapVan(schaal.stappen)
  const labelRuimte = Math.min(Math.max(0, ...chart.labels.map((l) => breedte(l, fs))), b * 0.36)
  const kopRuimte = o.eenheidKop ? fs * 1.6 : 0

  // Passen de getallen naast de staven? Dat hangt af van de dikte, en die van
  // de hoogte die overblijft. Passen ze niet, dan komt er een as met getallen
  // onder — anders staat er nergens een waarde.
  const dikteBij = (hoogte: number) => {
    const band = hoogte / n
    const groep = Math.min(band * 0.7, m * 40)
    const tussen = m > 1 ? Math.max(1, band * 0.04) : 0
    return { band, groep, tussen, dikte: Math.max(1, (groep - tussen * (m - 1)) / m) }
  }
  const waardenPassen =
    chart.toonWaarden && dikteBij(Math.max(10, h - kopRuimte - 8)).dikte >= fsW * 0.7
  const asLabels = !waardenPassen

  const waardeTeksten = chart.reeksen.flatMap((rk) => rk.waarden.map((w) => (w === null ? '' : o.kort(w))))
  const negTeksten = chart.reeksen.flatMap((rk) => rk.waarden.filter((w): w is number => w !== null && w < 0).map(o.kort))
  // Rechts ruimte voor het getal achter de langste staaf, of voor de helft
  // van het laatste getal op de as; links voor getallen bij negatieve staven.
  const rechts = waardenPassen
    ? Math.max(0, ...waardeTeksten.map((t) => breedte(t, fsW))) + 10
    : breedte(o.opAs(schaal.max, asStap), fs) / 2 + 4
  const negRuimte = waardenPassen && negTeksten.length > 0 ? Math.max(...negTeksten.map((t) => breedte(t, fsW))) + 8 : 0
  const vlak = {
    x: labelRuimte + 12 + negRuimte,
    y: kopRuimte + 4,
    b: Math.max(10, b - labelRuimte - 12 - negRuimte - rechts),
    h: Math.max(10, h - kopRuimte - 4 - (asLabels ? fs * 2 : 4)),
  }

  const x = (v: number) => vlak.x + ((v - schaal.min) / (schaal.max - schaal.min)) * vlak.b
  const nul = x(klem(0, schaal.min, schaal.max))
  const { band, groep, tussen, dikte } = dikteBij(vlak.h)
  const stap = Math.max(1, Math.ceil((fs * 1.25) / band))
  // Rijlabels uitgedund zoals onder de kolommen; een uitgelichte rij staat er
  // altijd, en de rijen die er te dichtbij zouden staan, wijken.
  const toonRij = (i: number) => {
    if (i === o.uitlichten) return true
    if (i % stap !== 0) return false
    return o.uitlichten === null || Math.abs(i - o.uitlichten) * band >= fs * 1.25
  }

  const inhoud = (
    <>
      {o.eenheidKop && (
        <text x={vlak.x} y={fs} fontSize={fs * 0.92} fill={as.label} className="gf-eenheid">
          {o.eenheidKop}
        </text>
      )}
      {schaal.stappen.map((v, k) => (
        <g key={k}>
          {v !== 0 && <line x1={x(v)} x2={x(v)} y1={vlak.y} y2={vlak.y + vlak.h} stroke={as.raster} strokeWidth={1} />}
          {asLabels && (
            <text
              x={klem(x(v), breedte(o.opAs(v, asStap), fs) / 2, b - breedte(o.opAs(v, asStap), fs) / 2)}
              y={vlak.y + vlak.h + fs * 1.45}
              textAnchor="middle"
              fontSize={fs}
              fill={as.label}
            >
              {o.opAs(v, asStap)}
            </text>
          )}
        </g>
      ))}
      {o.actief !== null && (
        <rect x={0} y={vlak.y + o.actief * band} width={b} height={band} fill={as.band} />
      )}
      {chart.labels.map((_, i) => {
        const y0 = vlak.y + i * band + (band - groep) / 2
        return chart.reeksen.map((rk, j) => {
          const w = rk.waarden[i]
          if (w === null) return null
          const yy = y0 + j * (dikte + tussen)
          const links = Math.min(x(w), nul)
          const lengte = Math.abs(x(w) - nul)
          return (
            <path
              key={`${i}-${j}`}
              className={`gf-staaf ${w < 0 ? 'is-neg' : ''}`}
              style={{ ['--i' as string]: i }}
              d={staafPad(links, yy, lengte, dikte, w < 0 ? 'links' : 'rechts')}
              fill={o.kleurVan(j, i)}
            />
          )
        })
      })}
      <line x1={nul} x2={nul} y1={vlak.y} y2={vlak.y + vlak.h} stroke={as.nul} strokeWidth={1.5} />
      {waardenPassen &&
        chart.labels.map((_, i) => {
          const y0 = vlak.y + i * band + (band - groep) / 2
          return chart.reeksen.map((rk, j) => {
            const w = rk.waarden[i]
            if (w === null) return null
            const midden = y0 + j * (dikte + tussen) + dikte / 2
            return (
              <text
                key={`w${i}-${j}`}
                className="gf-waarde"
                style={{ ['--i' as string]: i }}
                x={w < 0 ? x(w) - 6 : x(w) + 6}
                y={midden}
                dy="0.34em"
                textAnchor={w < 0 ? 'end' : 'start'}
                fontSize={fsW}
                fontWeight={600}
                fill={o.theme.text}
              >
                {o.kort(w)}
              </text>
            )
          })
        })}
      {chart.labels.map((label, i) =>
        toonRij(i) ? (
          <text
            key={`l${i}`}
            x={labelRuimte + 2}
            y={vlak.y + (i + 0.5) * band}
            dy="0.34em"
            textAnchor="end"
            fontSize={fs}
            fill={i === o.uitlichten ? o.theme.text : as.label}
            fontWeight={i === o.uitlichten ? 600 : 500}
          >
            {inkorten(label, labelRuimte, fs)}
          </text>
        ) : null,
      )}
    </>
  )

  return {
    inhoud,
    indexBij: (_px, py) => klem(Math.floor((py - vlak.y) / band), 0, n - 1),
    anker: (i) => {
      let eind = nul
      for (const rk of chart.reeksen) {
        const w = rk.waarden[i]
        if (w !== null) eind = Math.max(eind, x(w))
      }
      const y = vlak.y + (i + 0.5) * band
      return eind > b * 0.62 ? { x: Math.min(eind, b), y, kant: 'links' } : { x: eind, y, kant: 'rechts' }
    },
  }
}

function tekenLijn(chart: ChartData, b: number, h: number, o: Opties): Tekening {
  const n = chart.labels.length
  const fs = korps(b)
  const fsW = fs * 0.95
  const as = kleurenVanAs(o.theme)

  const r = bereik(chart)
  const kopRuimte = o.eenheidKop ? fs * 1.6 : 0
  const schaal = mooieSchaal(r.min, r.max, klem(Math.round((h - kopRuimte) / 60), 2, 6))
  const asTeksten = schaal.stappen.map((v) => o.opAs(v, stapVan(schaal.stappen)))
  const links = Math.max(...asTeksten.map((t) => breedte(t, fs))) + 10

  // Het getal bij het laatste punt van elke lijn — de stand van nu.
  const laatste = chart.reeksen.map((rk) => {
    for (let i = rk.waarden.length - 1; i >= 0; i--) {
      const w = rk.waarden[i]
      if (w !== null) return { i, w }
    }
    return null
  })
  const rechts = chart.toonWaarden
    ? Math.max(8, ...laatste.map((l) => (l ? breedte(o.kort(l.w), fsW) + 12 : 8)))
    : 10
  const boven = kopRuimte + fs * 0.9
  const onder = fs * 2.1
  const vlak = { x: links, y: boven, b: Math.max(10, b - links - rechts), h: Math.max(10, h - boven - onder) }

  const y = (v: number) => vlak.y + vlak.h - ((v - schaal.min) / (schaal.max - schaal.min)) * vlak.h
  const tussenruimte = n > 1 ? vlak.b / (n - 1) : 0
  const x = (i: number) => (n > 1 ? vlak.x + i * tussenruimte : vlak.x + vlak.b / 2)
  const dik = klem(b / 260, 2.5, 4)
  const stippen = n <= 24

  const langste = Math.max(0, ...chart.labels.map((l) => breedte(l, fs)))
  const stap = n > 1 ? Math.max(1, Math.ceil((langste + fs) / tussenruimte)) : 1

  // Eindlabels die op elkaar zouden vallen, schuiven uit elkaar.
  const eindlabels = laatste
    .map((l, j) => (l ? { j, y: y(l.w), tekst: o.kort(l.w), x: x(l.i) } : null))
    .filter((l): l is { j: number; y: number; tekst: string; x: number } => l !== null)
    .sort((a, c) => a.y - c.y)
  // Eerst omlaag uit elkaar, dan de onderste terug binnen het vlak en de rest
  // daarboven — anders lopen ze over de labels onder de as.
  const regel = fsW * 1.15
  for (let k = 1; k < eindlabels.length; k++) {
    eindlabels[k].y = Math.max(eindlabels[k].y, eindlabels[k - 1].y + regel)
  }
  for (let k = eindlabels.length - 1; k >= 0; k--) {
    const grens = k === eindlabels.length - 1 ? vlak.y + vlak.h : eindlabels[k + 1].y - regel
    eindlabels[k].y = Math.min(eindlabels[k].y, grens)
  }

  const inhoud = (
    <>
      {o.eenheidKop && (
        <text x={0} y={fs} fontSize={fs * 0.92} fill={as.label} className="gf-eenheid">
          {o.eenheidKop}
        </text>
      )}
      {schaal.stappen.map((v, k) => (
        <g key={k}>
          <line
            x1={vlak.x}
            x2={vlak.x + vlak.b}
            y1={y(v)}
            y2={y(v)}
            stroke={v === 0 ? as.nul : as.raster}
            strokeWidth={v === 0 ? 1.5 : 1}
          />
          <text x={vlak.x - 8} y={y(v)} dy="0.34em" textAnchor="end" fontSize={fs} fill={as.label}>
            {asTeksten[k]}
          </text>
        </g>
      ))}
      <line x1={vlak.x} x2={vlak.x} y1={vlak.y} y2={vlak.y + vlak.h} stroke={as.nul} strokeWidth={1.5} />
      <line
        x1={vlak.x}
        x2={vlak.x + vlak.b}
        y1={vlak.y + vlak.h}
        y2={vlak.y + vlak.h}
        stroke={as.nul}
        strokeWidth={1.5}
      />
      {o.actief !== null && (
        <line
          x1={x(o.actief)}
          x2={x(o.actief)}
          y1={vlak.y}
          y2={vlak.y + vlak.h}
          stroke={rgba(o.theme.text, 0.45)}
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      )}
      {chart.reeksen.map((rk, j) => {
        // Een ontbrekend gegeven onderbreekt de lijn; doortrekken zou een
        // verloop suggereren dat niemand gemeten heeft.
        const stukken: string[] = []
        let huidig = ''
        rk.waarden.forEach((w, i) => {
          if (w === null) {
            if (huidig) stukken.push(huidig)
            huidig = ''
            return
          }
          huidig += `${huidig ? 'L' : 'M'}${x(i).toFixed(1)},${y(w).toFixed(1)}`
        })
        if (huidig) stukken.push(huidig)
        return (
          <g key={rk.id}>
            {stukken.map((d, k) =>
              d.includes('L') ? (
                <path
                  key={k}
                  className="gf-lijn"
                  d={d}
                  pathLength={1}
                  fill="none"
                  stroke={o.kleuren[j]}
                  strokeWidth={dik}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null,
            )}
            {rk.waarden.map((w, i) => {
              if (w === null) return null
              const los = !stippen && !(i > 0 && rk.waarden[i - 1] !== null) && !(rk.waarden[i + 1] != null)
              const nadruk = i === o.actief || i === o.uitlichten
              if (!stippen && !nadruk && !los) return null
              return (
                <circle
                  key={i}
                  className="gf-punt"
                  cx={x(i)}
                  cy={y(w)}
                  r={nadruk ? dik * 1.9 : dik * 1.15}
                  fill={o.kleuren[j]}
                  stroke={nadruk ? o.theme.background : 'none'}
                  strokeWidth={nadruk ? 2 : 0}
                />
              )
            })}
          </g>
        )
      })}
      {chart.toonWaarden &&
        eindlabels.map((l) => (
          <text
            key={`e${l.j}`}
            className="gf-waarde"
            x={l.x + dik * 2 + 4}
            y={l.y}
            dy="0.34em"
            fontSize={fsW}
            fontWeight={600}
            fill={o.theme.text}
          >
            {l.tekst}
          </text>
        ))}
      {o.uitlichten !== null &&
        chart.reeksen.map((rk, j) => {
          const w = rk.waarden[o.uitlichten as number]
          const i = o.uitlichten as number
          if (w === null || laatste[j]?.i === i) return null
          return (
            <text
              key={`u${j}`}
              className="gf-waarde"
              x={x(i)}
              y={y(w) - fsW * 0.9}
              textAnchor="middle"
              fontSize={fsW}
              fontWeight={600}
              fill={o.theme.text}
            >
              {o.kort(w)}
            </text>
          )
        })}
      {categorieLabels(chart.labels, stap, o.uitlichten, x, Math.max(tussenruimte * stap, fs * 4) - fs * 0.5, fs, b).map(
        (l) => (
          <text
            key={`l${l.i}`}
            x={l.x}
            y={vlak.y + vlak.h + fs * 1.45}
            textAnchor="middle"
            fontSize={fs}
            fill={l.i === o.uitlichten ? o.theme.text : as.label}
            fontWeight={l.i === o.uitlichten ? 600 : undefined}
          >
            {l.tekst}
          </text>
        ),
      )}
    </>
  )

  return {
    inhoud,
    indexBij: (px) => (n > 1 ? klem(Math.round((px - vlak.x) / tussenruimte), 0, n - 1) : 0),
    anker: (i) => {
      let top = vlak.y + vlak.h
      for (const rk of chart.reeksen) {
        const w = rk.waarden[i]
        if (w !== null) top = Math.min(top, y(w))
      }
      return top < h * 0.32 ? { x: x(i), y: top, kant: 'onder' } : { x: x(i), y: top, kant: 'boven' }
    },
  }
}

const TWEE_PI = Math.PI * 2

/** Eén taartpunt (of ring-stuk) als pad. Een heel rond punt wordt net iets
 *  korter dan een volle cirkel getekend: een boog van begin tot einde op
 *  dezelfde plek tekent anders niets. */
function deelPad(cx: number, cy: number, R: number, r: number, a0: number, hoek: number): string {
  const veeg = Math.min(hoek, TWEE_PI - 1e-4)
  const a1 = a0 + veeg
  const groot = veeg > Math.PI ? 1 : 0
  const p = (rad: number, a: number) => `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`
  if (r <= 0) return `M${cx},${cy}L${p(R, a0)}A${R},${R} 0 ${groot} 1 ${p(R, a1)}Z`
  return `M${p(R, a0)}A${R},${R} 0 ${groot} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${groot} 0 ${p(r, a0)}Z`
}

/** Een hele cirkel of een hele ring, voor één enkel deel. */
function ringPad(cx: number, cy: number, R: number, r: number): string {
  const rond = (rad: number) =>
    `M${cx - rad},${cy}a${rad},${rad} 0 1,0 ${2 * rad},0a${rad},${rad} 0 1,0 ${-2 * rad},0Z`
  return r > 0 ? rond(R) + rond(r) : rond(R)
}

/**
 * Cirkeldiagram en donut: de delen van een geheel, met rechts of onder een
 * legenda met de namen en getallen.
 *
 * Het eerste deel begint bovenaan en de delen lopen met de klok mee, in de
 * volgorde van de tabel. Een deel van minder dan zes procent krijgt geen
 * getal op zichzelf: dat staat dan in de legenda en in de uitleg. Bij de
 * donut staat het totaal in het gat; wijs je een deel aan, dan staat daar dat
 * deel.
 */
function tekenTaart(chart: ChartData, b: number, h: number, o: Opties, donut: boolean): Tekening {
  const fs = korps(b)
  const fsW = fs * 0.95
  const as = kleurenVanAs(o.theme)
  const delen = taartDelen(chart)
  const k = delen.length
  const kleuren = taartKleuren(k, o.theme.background, o.theme.accent)
  const demp = gedempt(o.theme.text, o.theme.background)
  const eenheidIsProcent = chart.eenheid.trim() === '%'
  const toon = chart.toonWaarden
  // Een uit te lichten rij zonder taartpunt (nul, leeg) telt niet: dan blijft alles in kleur.
  const uitl = o.uitlichten !== null && delen.some((d) => d.i === o.uitlichten) ? o.uitlichten : null

  const kleurVan = (idx: number) =>
    uitl === null || delen[idx].i === uitl ? kleuren[idx] : demp
  const labelVan = (i: number) => chart.labels[i] || `Waarde ${i + 1}`
  const aandeelTekst = (aandeel: number) => formatGetal(aandeel * 100, '%', aandeel < 0.1 ? 1 : 0)
  const deelTekst = (d: { w: number; aandeel: number }) => (eenheidIsProcent ? o.kort(d.w) : aandeelTekst(d.aandeel))
  const legendaWaarde = (d: { w: number }) => (toon && !eenheidIsProcent ? o.voluit(d.w) : '')

  // De legenda: een rij per deel. Breed scherm: rechts naast de cirkel;
  // smal of hoog: eronder, desgewenst in twee kolommen.
  let rij = fs * 1.8
  const zwaai = fs * 0.8
  const labelB = Math.max(0, ...delen.map((d) => breedte(labelVan(d.i), fs)))
  const waardeB = Math.max(0, ...delen.map((d) => breedte(legendaWaarde(d), fs)))
  const kolomB = zwaai + fs * 0.6 + labelB + (waardeB > 0 ? fs * 1.2 + waardeB : 0)
  const zij = b >= 440 && b >= h * 1.05

  let cx: number
  let cy: number
  let D: number
  let lx = 0
  let ly = 0
  let kolommen = 1
  let kolomBreedte = kolomB
  let legenda = true
  if (zij) {
    // Past de legenda niet in de hoogte, dan worden de rijen lager.
    rij = Math.min(rij, h / Math.max(1, k))
    legenda = rij >= fs * 1.2
    kolomBreedte = Math.min(kolomB, b * 0.46)
    const gebied = legenda ? b - kolomBreedte - fs * 2 : b
    D = Math.min(gebied, h)
    cx = gebied / 2
    cy = h / 2
    lx = Math.min(b - kolomBreedte, cx + D / 2 + fs * 2)
    ly = Math.max(0, (h - k * rij) / 2)
  } else {
    kolommen = b >= 380 && k > 3 ? 2 : 1
    const legendaH = (kolommen2: number) => Math.ceil(k / kolommen2) * rij
    // Te weinig hoogte voor de cirkel? Dan eerst twee kolommen, en anders geen legenda.
    if (h - legendaH(kolommen) - fs < Math.min(b, h) * 0.5 && kolommen === 1 && b >= 300) kolommen = 2
    legenda = h - legendaH(kolommen) - fs >= Math.min(b, h) * 0.45
    D = legenda ? Math.min(b, h - legendaH(kolommen) - fs) : Math.min(b, h)
    cx = b / 2
    cy = D / 2
    kolomBreedte = Math.min(kolomB, b / kolommen - fs)
    lx = Math.max(0, (b - (kolomBreedte * kolommen + fs * (kolommen - 1))) / 2)
    ly = D + fs
  }
  D = Math.max(24, D)
  const R = Math.max(10, D / 2 - 7)
  const r = donut ? R * 0.6 : 0

  // Waar elk deel begint: bovenaan, met de klok mee.
  const begin: number[] = []
  let a = -Math.PI / 2
  for (const d of delen) {
    begin.push(a)
    a += d.aandeel * TWEE_PI
  }
  const plekVan = (i: number) => delen.findIndex((d) => d.i === i)
  const rijPlek = (idx: number) => {
    const kol = kolommen === 1 ? 0 : Math.floor(idx / Math.ceil(k / kolommen))
    const regel = kolommen === 1 ? idx : idx % Math.ceil(k / kolommen)
    return { x: lx + kol * (kolomBreedte + fs), y: ly + regel * rij }
  }

  const actiefIdx = o.actief !== null ? plekVan(o.actief) : -1
  const kiesTekstKleur = (vlak: string) =>
    contrastRatio(o.theme.background, vlak) >= contrastRatio(o.theme.text, vlak) ? o.theme.background : o.theme.text

  const midden = (idx: number) => begin[idx] + (delen[idx].aandeel * TWEE_PI) / 2

  const hartLabel = (() => {
    if (!donut || r < fs * 2.6) return null
    const d = actiefIdx >= 0 ? delen[actiefIdx] : null
    if (!d && !toon) return null
    const som = delen.reduce((t, x) => t + x.w, 0)
    const waarde = d ? o.voluit(d.w) : o.voluit(som)
    // De waarde moet in het gat passen: kleiner lettertype, en past het dan nog
    // niet, geen tekst in het gat (de uitleg en de legenda hebben hem ook).
    const fsC = Math.min(klem(r * 0.28, fs, fs * 1.9), (r * 1.7) / (waarde.length * LETTER))
    if (fsC < fs * 0.75) return null
    const kop = d ? inkorten(labelVan(d.i), r * 1.7, fsC * 0.62) : 'Totaal'
    return { kop, waarde, fsC }
  })()

  const inhoud = (
    <>
      {k === 1 ? (
        <path
          className="gf-taart"
          style={{ ['--i' as string]: 0 }}
          d={ringPad(cx, cy, R, r)}
          fillRule="evenodd"
          fill={kleurVan(0)}
        />
      ) : (
        delen.map((d, idx) => {
          const hoek = d.aandeel * TWEE_PI
          const m = midden(idx)
          const uit = idx === actiefIdx ? 5 : 0
          return (
            <g key={d.i} transform={uit ? `translate(${(Math.cos(m) * uit).toFixed(2)} ${(Math.sin(m) * uit).toFixed(2)})` : undefined}>
              <path
                className="gf-taart"
                style={{ ['--i' as string]: idx }}
                d={deelPad(cx, cy, R, r, begin[idx], hoek)}
                fill={kleurVan(idx)}
                stroke={o.theme.background}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            </g>
          )
        })
      )}
      {toon &&
        delen.map((d, idx) => {
          const tekst = deelTekst(d)
          const hoek = d.aandeel * TWEE_PI
          const straal = donut ? (R + r) / 2 : R * 0.66
          const dikte = donut ? R - r : R
          const boog = straal * hoek
          if (k === 1 || d.aandeel < 0.06 || boog < breedte(tekst, fsW) + 6 || dikte < fsW * 1.5) return null
          const m = midden(idx)
          const uit = idx === actiefIdx ? 5 : 0
          const x = cx + (straal + uit) * Math.cos(m)
          const y = cy + (straal + uit) * Math.sin(m)
          return (
            <text
              key={`t${d.i}`}
              className="gf-waarde"
              style={{ ['--i' as string]: idx }}
              x={x}
              y={y}
              dy="0.34em"
              textAnchor="middle"
              fontSize={fsW}
              fontWeight={600}
              fill={kiesTekstKleur(kleurVan(idx))}
            >
              {tekst}
            </text>
          )
        })}
      {k === 1 && toon && !donut && (
        <text x={cx} y={cy} dy="0.34em" textAnchor="middle" fontSize={fsW} fontWeight={600} fill={kiesTekstKleur(kleurVan(0))} className="gf-waarde">
          {deelTekst(delen[0])}
        </text>
      )}
      {hartLabel && (
        <g aria-hidden="true">
          <text x={cx} y={cy} dy="-0.35em" textAnchor="middle" fontSize={hartLabel.fsC * 0.62} fill={as.label}>
            {hartLabel.kop}
          </text>
          <text x={cx} y={cy} dy="0.95em" textAnchor="middle" fontSize={hartLabel.fsC} fontWeight={700} fill={o.theme.text}>
            {hartLabel.waarde}
          </text>
        </g>
      )}
      {legenda && delen.map((d, idx) => {
        const p = rijPlek(idx)
        const actief = idx === actiefIdx
        const nadruk = actief || d.i === uitl
        const kolom = kolomBreedte
        const label = inkorten(labelVan(d.i), Math.max(fs * 3, kolom - zwaai - fs * 0.6 - (waardeB > 0 ? waardeB + fs * 1.2 : 0)) + 2, fs)
        return (
          <g key={`g${d.i}`}>
            {actief && <rect x={p.x - 6} y={p.y} width={kolom + 12} height={rij} rx={4} fill={as.band} />}
            <rect x={p.x} y={p.y + (rij - zwaai) / 2} width={zwaai} height={zwaai} rx={2} fill={kleurVan(idx)} />
            <text
              x={p.x + zwaai + fs * 0.6}
              y={p.y + rij / 2}
              dy="0.34em"
              fontSize={fs}
              fontWeight={nadruk ? 600 : undefined}
              fill={nadruk ? o.theme.text : as.label}
            >
              {label}
            </text>
            {waardeB > 0 && (
              <text x={p.x + kolom} y={p.y + rij / 2} dy="0.34em" textAnchor="end" fontSize={fs} fontWeight={600} fill={o.theme.text}>
                {legendaWaarde(d)}
              </text>
            )}
          </g>
        )
      })}
    </>
  )

  return {
    inhoud,
    indexBij: (px, py) => {
      for (let idx = 0; legenda && idx < k; idx++) {
        const p = rijPlek(idx)
        if (px >= p.x - 6 && px <= p.x + kolomBreedte + 6 && py >= p.y && py <= p.y + rij) return delen[idx].i
      }
      const dx = px - cx
      const dy = py - cy
      const afstand = Math.hypot(dx, dy)
      if (afstand > R + 6 || afstand < r) return null
      const hoek = (Math.atan2(dy, dx) + Math.PI / 2 + TWEE_PI) % TWEE_PI
      let som = 0
      for (let idx = 0; idx < k; idx++) {
        som += delen[idx].aandeel * TWEE_PI
        if (hoek <= som + 1e-9) return delen[idx].i
      }
      return k > 0 ? delen[k - 1].i : null
    },
    anker: (i) => {
      const idx = plekVan(i)
      if (idx < 0) return { x: cx, y: cy, kant: 'boven' }
      const m = midden(idx)
      const straal = donut ? (R + r) / 2 : R * 0.8
      const y = cy + straal * Math.sin(m)
      return { x: cx + straal * Math.cos(m), y, kant: y < h * 0.32 ? 'onder' : 'boven' }
    },
  }
}
