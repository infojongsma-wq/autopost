import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChartData, ChartKind } from '../model/types'
import {
  MAX_LABELS,
  MAX_REEKSEN,
  chartKindLabel,
  isTaart,
  MAX_TAARTDELEN,
  taartDelen,
  leesGetal,
  leesTabel,
  nieuweReeks,
  splitsTabel,
} from '../model/chart'
import { OOST_CREME, OOST_DONKERBLAUW, OOST_LICHTBLAUW, OOST_WIT, SECUNDAIR, type Swatch } from '../model/palette'
import { Field, Segmented, TextInput, Toggle } from './controls'
import { Stalen } from './Stalen'

interface Props {
  chart: ChartData
  onChange: (chart: ChartData, label?: string) => void
}

const SOORTEN: { value: ChartKind; label: string; title: string }[] = [
  { value: 'kolom', label: chartKindLabel('kolom'), title: 'Staande staven: voor jaren, maanden, een korte reeks' },
  { value: 'staaf', label: chartKindLabel('staaf'), title: 'Liggende staven: voor namen, zoals gemeenten' },
  { value: 'lijn', label: chartKindLabel('lijn'), title: 'Een lijn: voor een verloop over veel momenten' },
  { value: 'cirkel', label: chartKindLabel('cirkel'), title: 'Een cirkeldiagram: de delen van een geheel' },
  { value: 'donut', label: chartKindLabel('donut'), title: 'Een donut: een cirkeldiagram met het totaal in het gat' },
]

/** De kleuren voor een reeks: de zes accenten plus de lichte en donkere
 *  basiskleuren, voor een tweede reeks die moet terugtreden. */
const REEKS_KLEUREN: Swatch[] = [
  ...SECUNDAIR,
  { naam: 'Lichtblauw', hex: OOST_LICHTBLAUW },
  { naam: 'Crème', hex: OOST_CREME },
  { naam: 'Wit', hex: OOST_WIT },
  { naam: 'Donkerblauw', hex: OOST_DONKERBLAUW },
]

/**
 * De cijfers achter een grafiek.
 *
 * Een kleine tabel zoals in Excel: links de labels, per kolom een reeks. Wie de
 * cijfers al in een rekenblad heeft, kopieert de cellen en plakt ze in de
 * tabel; Enter springt naar de cel eronder, en onder de laatste rij komt er
 * vanzelf een bij.
 */
export function ChartForm({ chart, onChange }: Props) {
  const tabelRef = useRef<HTMLTableElement>(null)
  const focusNa = useRef<{ rij: number; kol: number } | null>(null)
  const [plakMelding, setPlakMelding] = useState<string | null>(null)
  const n = chart.labels.length
  const m = chart.reeksen.length
  const taart = isTaart(chart.soort)

  useLayoutEffect(() => {
    const doel = focusNa.current
    if (!doel) return
    focusNa.current = null
    tabelRef.current
      ?.querySelector<HTMLInputElement>(`[data-rij="${doel.rij}"][data-kol="${doel.kol}"]`)
      ?.focus()
  })

  const zet = (patch: Partial<ChartData>, label?: string) => {
    // De melding over het plakken gaat over de tabel van toen; na de volgende
    // wijziging klopt hij niet meer.
    setPlakMelding(null)
    onChange({ ...chart, ...patch }, label)
  }

  const rijErbij = () => {
    if (n >= MAX_LABELS) return
    zet({
      labels: [...chart.labels, ''],
      reeksen: chart.reeksen.map((r) => ({ ...r, waarden: [...r.waarden, null] })),
    })
  }

  const rijWeg = (i: number) => {
    if (n <= 1) return
    const zonder = <T,>(lijst: T[]) => lijst.filter((_, k) => k !== i)
    zet({
      labels: zonder(chart.labels),
      reeksen: chart.reeksen.map((r) => ({ ...r, waarden: zonder(r.waarden) })),
      uitgelicht:
        chart.uitgelicht === null || chart.uitgelicht === i
          ? null
          : chart.uitgelicht > i
            ? chart.uitgelicht - 1
            : chart.uitgelicht,
    })
  }

  const reeksErbij = () => {
    if (m >= MAX_REEKSEN) return
    zet({ reeksen: [...chart.reeksen, nieuweReeks('', n)] })
  }

  const reeksWeg = (j: number) => {
    if (m <= 1) return
    zet({ reeksen: chart.reeksen.filter((_, k) => k !== j) })
  }

  const zetWaarde = (i: number, j: number, w: number | null) => {
    zet(
      {
        reeksen: chart.reeksen.map((r, k) =>
          k === j ? { ...r, waarden: r.waarden.map((oud, l) => (l === i ? w : oud)) } : r,
        ),
      },
      `grafiek:${i}:${j}`,
    )
  }

  /** Van groot naar klein: bij liggende staven de gewoonte, want dan lees je
   *  de ranglijst van boven naar beneden. Rijen zonder getal gaan achteraan. */
  const sorteer = () => {
    const eerste = chart.reeksen[0].waarden
    const volgorde = chart.labels
      .map((_, i) => i)
      .sort((a, b) => (eerste[b] ?? -Infinity) - (eerste[a] ?? -Infinity) || a - b)
    zet({
      labels: volgorde.map((i) => chart.labels[i]),
      reeksen: chart.reeksen.map((r) => ({ ...r, waarden: volgorde.map((i) => r.waarden[i]) })),
      uitgelicht: chart.uitgelicht === null ? null : volgorde.indexOf(chart.uitgelicht),
    })
  }

  const meldingRef = useRef<HTMLParagraphElement>(null)
  const naPlakken = useRef(false)

  // Na het overnemen van geplakte cellen gaat de focus naar de melding.
  // Zolang hij in een tekstvak staat, is Ctrl+Z van dat vak en niet van de
  // editor — en dan belooft de melding iets wat niet gebeurt.
  useEffect(() => {
    if (!naPlakken.current || !plakMelding) return
    naPlakken.current = false
    meldingRef.current?.focus()
  }, [plakMelding])

  const opPlakken = (e: React.ClipboardEvent) => {
    const tekst = e.clipboardData.getData('text/plain')
    // Eén regel plakken — een getal, een woord, een zin met een komma — is
    // gewoon plakken in dat vakje.
    if (!/[\t\n]/.test(tekst.trim())) return
    const { rijen, afgekapt } = splitsTabel(tekst)
    if (rijen.length === 0) return
    const enkel = rijen.every((r) => r.length === 1)
    if (enkel && rijen.length === 1) return

    if (enkel) {
      // Eén kolom: die hoort in de kolom waarin geplakt wordt, vanaf de rij
      // waar de cursor staat — labels bij de labels, getallen bij hun reeks.
      const doel = e.target instanceof HTMLElement ? e.target : null
      const rij = Number(doel?.dataset.rij ?? 0)
      const kol = Number(doel?.dataset.kol ?? 0)
      e.preventDefault()
      let cellen = rijen.map((r) => r[0])
      // Eén kolom uit Excel met zijn kop erboven ('Inwoners', dan getallen):
      // die kop is de naam van de reeks, geen getal in de eerste rij.
      let naam: string | null = null
      if (kol > 0 && cellen.length > 1 && leesGetal(cellen[0]) === null && /[a-z]/i.test(cellen[0])) {
        naam = cellen[0]
        cellen = cellen.slice(1)
      }
      const nodig = Math.min(MAX_LABELS, Math.max(n, rij + cellen.length))
      const verleng = <T,>(lijst: T[], leeg: T) => [...lijst, ...Array.from({ length: nodig - lijst.length }, () => leeg)]
      const labels = verleng(chart.labels, '')
      const reeksen = chart.reeksen.map((r) => ({ ...r, waarden: verleng(r.waarden, null as number | null) }))
      cellen.forEach((cel, k) => {
        const i = rij + k
        if (i >= nodig) return
        if (kol === 0) labels[i] = cel
        else if (reeksen[kol - 1]) reeksen[kol - 1].waarden[i] = leesGetal(cel)
      })
      if (naam !== null && reeksen[kol - 1]) reeksen[kol - 1].naam = naam
      zet({ labels, reeksen })
      naPlakken.current = true
      setPlakMelding(
        `${cellen.length} ${kol === 0 ? 'labels' : 'getallen'} overgenomen${naam !== null ? `, reeks ‘${naam}’` : ''}${
          rij + cellen.length > MAX_LABELS ? `; meer dan ${MAX_LABELS} rijen past niet` : ''
        }. Ctrl+Z zet het terug.`,
      )
      return
    }

    const tabel = leesTabel(tekst)
    if (!tabel) return
    e.preventDefault()
    zet({
      labels: tabel.labels,
      // De kleuren die al gekozen waren, blijven bij hun kolom.
      reeksen: tabel.reeksen.map((r, j) => ({ ...r, kleur: chart.reeksen[j]?.kleur ?? null })),
      uitgelicht: null,
    })
    naPlakken.current = true
    setPlakMelding(
      tabel.afgekapt || afgekapt
        ? `Overgenomen: ${tabel.labels.length} rijen. Meer dan ${MAX_REEKSEN} kolommen met cijfers of meer dan ${MAX_LABELS} rijen passen niet; de rest is weggelaten. Ctrl+Z zet de oude cijfers terug.`
        : `Overgenomen: ${tabel.labels.length} rijen, ${tabel.reeksen.length} ${tabel.reeksen.length === 1 ? 'reeks' : 'reeksen'}. Ctrl+Z zet de oude cijfers terug.`,
    )
  }

  const opEnter = (e: React.KeyboardEvent<HTMLInputElement>, rij: number, kol: number) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const volgende = rij + (e.shiftKey ? -1 : 1)
    if (volgende < 0) return
    if (volgende >= n) {
      if (n >= MAX_LABELS) return
      focusNa.current = { rij: volgende, kol }
      rijErbij()
      return
    }
    tabelRef.current
      ?.querySelector<HTMLInputElement>(`[data-rij="${volgende}"][data-kol="${kol}"]`)
      ?.focus()
  }

  return (
    <div className="grafiekform">
      <Field group label="Soort grafiek">
        <Segmented
          label="Soort grafiek"
          value={chart.soort}
          onChange={(v) => zet({ soort: v })}
          options={SOORTEN}
        />
      </Field>

      <Field
        group
        label="De cijfers"
        hint="Typ ze in, of kopieer de cellen in Excel of Google Sheets en plak ze hier (Ctrl+V). De eerste kolom wordt de labels, de eerste rij de namen van de reeksen. Enter gaat naar de cel eronder."
      >
        <div className="grafiektabel-vak" onPaste={opPlakken}>
          <table className="grafiektabel" ref={tabelRef}>
            <thead>
              <tr>
                <th scope="col">Label</th>
                {chart.reeksen.map((r, j) => (
                  <th key={r.id} scope="col">
                    <span className="grafiektabel-kop">
                      <input
                        className="inp"
                        value={r.naam}
                        placeholder={m > 1 ? `Reeks ${j + 1}` : 'Naam'}
                        aria-label={`Naam van reeks ${j + 1}`}
                        onChange={(e) =>
                          zet(
                            { reeksen: chart.reeksen.map((x, k) => (k === j ? { ...x, naam: e.target.value } : x)) },
                            `grafiek-naam:${j}`,
                          )
                        }
                      />
                      {m > 1 && (
                        <button
                          type="button"
                          className="grafiektabel-weg"
                          onClick={() => reeksWeg(j)}
                          title={`Reeks ${r.naam || j + 1} weghalen`}
                          aria-label={`Reeks ${r.naam || j + 1} weghalen`}
                        >
                          ×
                        </button>
                      )}
                    </span>
                  </th>
                ))}
                <th aria-hidden="true" />
              </tr>
            </thead>
            <tbody>
              {chart.labels.map((label, i) => (
                <tr key={i}>
                  <td>
                    <input
                      className="inp"
                      value={label}
                      placeholder={`Label ${i + 1}`}
                      aria-label={`Label van rij ${i + 1}`}
                      data-rij={i}
                      data-kol={0}
                      onKeyDown={(e) => opEnter(e, i, 0)}
                      onChange={(e) =>
                        zet(
                          { labels: chart.labels.map((l, k) => (k === i ? e.target.value : l)) },
                          `grafiek-label:${i}`,
                        )
                      }
                    />
                  </td>
                  {chart.reeksen.map((r, j) => (
                    <td key={r.id}>
                      <GetalVak
                        waarde={r.waarden[i]}
                        rij={i}
                        kol={j + 1}
                        label={`${label || `Rij ${i + 1}`}, ${r.naam || `reeks ${j + 1}`}`}
                        onEnter={opEnter}
                        onChange={(w) => zetWaarde(i, j, w)}
                      />
                    </td>
                  ))}
                  <td>
                    {n > 1 && (
                      <button
                        type="button"
                        className="grafiektabel-weg"
                        onClick={() => rijWeg(i)}
                        title={`Rij ${label || i + 1} weghalen`}
                        aria-label={`Rij ${label || i + 1} weghalen`}
                      >
                        ×
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grafiektabel-knoppen">
          <button type="button" className="btn btn-quiet" onClick={rijErbij} disabled={n >= MAX_LABELS}>
            + Rij
          </button>
          {!taart && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={reeksErbij}
            disabled={m >= MAX_REEKSEN}
            title={m >= MAX_REEKSEN ? 'De huisstijl staat hooguit drie kleuren in één grafiek toe' : 'Een kolom cijfers erbij, in een eigen kleur'}
          >
            + Reeks
          </button>
          )}
          {(chart.soort === 'staaf' || taart) && n > 2 && (
            <button type="button" className="btn btn-quiet" onClick={sorteer}>
              Sorteer van groot naar klein
            </button>
          )}
        </div>
        {taart && (
          <p className="msg msg-info">
            Een {chart.soort === 'donut' ? 'donut' : 'cirkeldiagram'} laat de delen van een geheel zien, uit de
            eerste kolom met cijfers.{m > 1 ? ' De andere kolommen worden niet getoond; ze blijven bewaard als je weer een andere soort kiest.' : ''}
          </p>
        )}
        {taart && (chart.reeksen[0]?.waarden ?? []).some((w) => w !== null && w <= 0) && (
          <p className="msg msg-warn" role="alert">
            Een getal van nul of lager krijgt geen taartpunt.
          </p>
        )}
        {taart && taartDelen(chart).length > MAX_TAARTDELEN && (
          <p className="msg msg-warn" role="alert">
            Meer dan {MAX_TAARTDELEN} delen zijn in een cirkel moeilijk te onderscheiden. Vat de kleinste samen
            onder ‘Overig’, of kies staven.
          </p>
        )}
        {plakMelding && (
          <p className="msg msg-info" role="status" tabIndex={-1} ref={meldingRef}>
            {plakMelding}
          </p>
        )}
      </Field>

      <div className="grafiekform-rij">
        <Field label="Eenheid" hint="Bijvoorbeeld %, mm, € of inwoners.">
          <TextInput
            value={chart.eenheid}
            placeholder="%"
            maxLength={24}
            onChange={(v) => zet({ eenheid: v }, 'grafiek-eenheid')}
          />
        </Field>
        <Field label="Bronregel onder de grafiek" hint="Zichtbaar, rechtsonder: ‘Bron: …’.">
          <TextInput
            value={chart.bron}
            placeholder="KNMI (2025)"
            onChange={(v) => zet({ bron: v }, 'grafiek-bron')}
          />
        </Field>
      </div>

      <Toggle
        label={
          chart.soort === 'lijn'
            ? 'Getal bij het laatste punt'
            : taart
              ? 'Getallen bij de delen'
              : 'Getallen bij de staven'
        }
        checked={chart.toonWaarden}
        onChange={(v) => zet({ toonWaarden: v })}
      />

      {(m === 1 || taart) && n > 1 && (
        <Field
          label="Uitlichten"
          hint={
            chart.soort === 'lijn'
              ? 'Dit punt krijgt een stip en zijn getal.'
              : taart
                ? 'Dit deel in de volle kleur, de rest gedempt. Zo zie je meteen waar het om gaat.'
                : 'Deze staaf in de volle kleur, de rest gedempt. Zo zie je meteen waar het om gaat.'
          }
        >
          <select
            className="inp inp-select"
            value={taart && !taartDelen(chart).some((d) => d.i === chart.uitgelicht) ? '' : (chart.uitgelicht ?? '')}
            onChange={(e) => zet({ uitgelicht: e.target.value === '' ? null : Number(e.target.value) })}
          >
            <option value="">Niets uitlichten</option>
            {(taart ? taartDelen(chart).map((d) => d.i) : chart.labels.map((_, i) => i)).map((i) => (
              <option key={i} value={i}>
                {chart.labels[i] || `Rij ${i + 1}`}
              </option>
            ))}
          </select>
        </Field>
      )}

      {taart && (
        <p className="settings-note">
          De delen krijgen vanzelf de kleuren van de huisstijl, passend bij de achtergrond van de tijdlijn.
        </p>
      )}

      {(taart ? [] : chart.reeksen).map((r, j) => (
        <Field
          key={r.id}
          group
          label={m > 1 ? `Kleur van ${r.naam || `reeks ${j + 1}`}` : 'Kleur'}
          hint={j === 0 ? 'Automatisch kiest een kleur die goed afsteekt tegen de achtergrond van de tijdlijn.' : undefined}
        >
          <Stalen
            kleuren={REEKS_KLEUREN}
            waarde={r.kleur}
            volgLabel="Automatisch"
            onKies={(hex) => zet({ reeksen: chart.reeksen.map((x, k) => (k === j ? { ...x, kleur: hex } : x)) })}
          />
        </Field>
      ))}
    </div>
  )
}

/** Hoe een getal in het invoervak staat: met een komma, zonder duizendtallen. */
const alsInvoer = (w: number | null) => (w === null ? '' : String(w).replace('.', ','))

/**
 * Een cel voor een getal.
 *
 * Wat je typt blijft staan zoals je het typt — '12,' wordt niet halverwege
 * '12' — en telt mee zodra het een getal is. Klopt het niet, dan kleurt het
 * vak en blijft het vorige getal in de grafiek staan.
 */
function GetalVak({
  waarde,
  rij,
  kol,
  label,
  onChange,
  onEnter,
}: {
  waarde: number | null
  rij: number
  kol: number
  label: string
  onChange: (w: number | null) => void
  onEnter: (e: React.KeyboardEvent<HTMLInputElement>, rij: number, kol: number) => void
}) {
  const [tekst, setTekst] = useState(() => alsInvoer(waarde))
  const bezig = useRef(false)

  // Van buitenaf gewijzigd (plakken, ongedaan maken): het vak volgt, behalve
  // als je er net in aan het typen bent.
  useEffect(() => {
    if (!bezig.current) setTekst(alsInvoer(waarde))
  }, [waarde])

  const fout = tekst.trim() !== '' && leesGetal(tekst) === null

  return (
    <input
      className={`inp grafiektabel-getal ${fout ? 'is-fout' : ''}`}
      inputMode="decimal"
      value={tekst}
      aria-label={label}
      aria-invalid={fout || undefined}
      data-rij={rij}
      data-kol={kol}
      onFocus={() => {
        bezig.current = true
      }}
      onBlur={() => {
        bezig.current = false
        setTekst(alsInvoer(waarde))
      }}
      onKeyDown={(e) => onEnter(e, rij, kol)}
      onChange={(e) => {
        const nieuw = e.target.value
        setTekst(nieuw)
        if (nieuw.trim() === '') onChange(null)
        else {
          const getal = leesGetal(nieuw)
          if (getal !== null) onChange(getal)
        }
      }}
    />
  )
}
