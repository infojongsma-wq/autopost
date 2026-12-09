import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Card, TimelineDoc } from '../model/types'
import { formatShort } from '../model/dates'
import { cardTypeLabel, orderedCards } from '../model/doc'
import { Button } from './controls'

interface Props {
  doc: TimelineDoc
  selectedId: string | null
  onSelect: (id: string) => void
  onAdd: () => void
  onDelete: (id: string) => void
  /** Verplaatst een kaart; `naar` telt alleen de verplaatsbare kaarten. */
  onMove: (id: string, naar: number) => void
  /** Terug naar de volgorde op datum. */
  onSortByDate: () => void
}

/** Zoveel pixels moet de muis bewegen voor een klik een sleepbeweging wordt. */
const DREMPEL = 6
/** Binnen deze afstand van de rand scrolt de lijst mee tijdens het slepen. */
const RANDZONE = 36

interface Sleep {
  id: string
  van: number
  naar: number
  /** Hoe ver de kaart van zijn plek is, in pixels. */
  dy: number
}

interface Start {
  id: string
  van: number
  pointerId: number
  y0: number
  scroll0: number
  actief: boolean
  /** Bovenkant en hoogte van elke verplaatsbare kaart, gemeten bij de start. */
  boven: number[]
  hoogte: number[]
  laatsteY: number
  /** Direct slepen, zonder drempel: via het greepje. */
  greep: boolean
  /** Verder dan dit kan de lijst niet scrollen; gemeten vóór het slepen,
   *  want de verschoven kaart maakt de lijst zelf langer. */
  maxScroll: number
}

/**
 * De momenten in vertelvolgorde.
 *
 * Standaard bepaalt de datum de plek. Wie een kaart versleept, kiest daarmee
 * voor een eigen volgorde: vanaf dan staat elke kaart waar de redacteur hem
 * neerzet, en de datum is alleen nog een opschrift. 'Op datum' bovenaan zet
 * alles weer op volgorde van datum.
 *
 * Slepen kan met de muis op de hele kaart, met een vinger op het greepje (de
 * rest van de kaart blijft dan gewoon scrollen), en met het toetsenbord:
 * Alt met pijl omhoog of omlaag.
 */
export function CardList({ doc, selectedId, onSelect, onAdd, onDelete, onMove, onSortByDate }: Props) {
  const kaarten = orderedCards(doc)
  const titels = kaarten.filter((c) => c.type === 'title')
  const momenten = kaarten.filter((c) => c.type !== 'title')
  const eigen = doc.settings.order === 'manual'

  const lijstRef = useRef<HTMLOListElement>(null)
  const knoppen = useRef(new Map<string, HTMLButtonElement>())
  const [sleep, setSleep] = useState<Sleep | null>(null)
  const start = useRef<Start | null>(null)
  const negeerKlik = useRef(false)
  const terugFocus = useRef<string | null>(null)
  const [melding, setMelding] = useState('')

  // Selectie van buitenaf — de voorvertoning, of een nieuwe kaart — moet in
  // beeld komen, ook als de lijst lang is. 'nearest' scrolt alleen als het
  // nodig is, zodat een klik in de lijst zelf niets laat verspringen.
  useEffect(() => {
    if (!selectedId || start.current?.actief) return
    knoppen.current.get(selectedId)?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])

  // Na verplaatsen met het toetsenbord blijft de focus op dezelfde kaart,
  // zodat je meteen nog een stap kunt zetten.
  useLayoutEffect(() => {
    if (!terugFocus.current) return
    const knop = knoppen.current.get(terugFocus.current)
    terugFocus.current = null
    if (knop && document.activeElement !== knop) knop.focus()
    knop?.scrollIntoView({ block: 'nearest' })
  })

  const meet = (van: number) => {
    const lijst = lijstRef.current
    if (!lijst) return null
    const items = momenten.map((c) => knoppen.current.get(c.id)?.closest('li') ?? null)
    if (items.some((li) => !li)) return null
    return {
      boven: items.map((li) => (li as HTMLElement).offsetTop),
      hoogte: items.map((li) => (li as HTMLElement).offsetHeight),
      van,
    }
  }

  /** Waar de kaart terechtkomt: tel de andere kaarten waarvan het midden
   *  boven het midden van de gesleepte kaart ligt. */
  const doelVoor = (s: Start, dy: number) => {
    const midden = s.boven[s.van] + dy + s.hoogte[s.van] / 2
    let naar = 0
    for (let j = 0; j < s.boven.length; j++) {
      if (j !== s.van && s.boven[j] + s.hoogte[j] / 2 < midden) naar++
    }
    return naar
  }

  const werkBij = (clientY: number) => {
    const s = start.current
    const lijst = lijstRef.current
    if (!s || !s.actief || !lijst) return
    s.laatsteY = clientY
    // Niet voorbij de eerste of de laatste plek: daar is niets, en een kaart
    // die verder zakt, rekt de lijst op tot hij eindeloos meescrolt.
    const laatste = s.boven.length - 1
    const ruw = clientY - s.y0 + (lijst.scrollTop - s.scroll0)
    const min = s.boven[0] - s.boven[s.van]
    const max = s.boven[laatste] - s.boven[s.van]
    const dy = Math.min(max, Math.max(min, ruw))
    // Tegen de rand aan betekent: helemaal bovenaan of helemaal onderaan,
    // ook als de kaarten daar een andere hoogte hebben dan de gesleepte.
    const naar = ruw >= max ? laatste : ruw <= min ? 0 : doelVoor(s, dy)
    setSleep({ id: s.id, van: s.van, naar, dy })
  }

  // Meescrollen bij de rand: zolang de muis daar stilhangt, moet de lijst
  // blijven schuiven, ook zonder nieuwe muisbewegingen.
  useEffect(() => {
    if (!sleep) return
    let frame = 0
    const stap = () => {
      const s = start.current
      const lijst = lijstRef.current
      if (s?.actief && lijst) {
        const r = lijst.getBoundingClientRect()
        const boven = s.laatsteY - r.top
        const onder = r.bottom - s.laatsteY
        const snelheid =
          boven < RANDZONE ? -Math.ceil((RANDZONE - boven) / 4) : onder < RANDZONE ? Math.ceil((RANDZONE - onder) / 4) : 0
        if (snelheid !== 0) {
          const voor = lijst.scrollTop
          lijst.scrollTop = Math.min(s.maxScroll, Math.max(0, voor + snelheid))
          if (lijst.scrollTop !== voor) werkBij(s.laatsteY)
        }
      }
      frame = requestAnimationFrame(stap)
    }
    frame = requestAnimationFrame(stap)
    return () => cancelAnimationFrame(frame)
    // Alleen starten en stoppen met het slepen zelf, niet bij elke stap.
  }, [sleep !== null])

  const stop = (doorvoeren: boolean) => {
    const s = start.current
    const huidig = sleep
    start.current = null
    // Altijd opruimen, ook als er niets meer vastgehouden wordt: een lijst die
    // in sleepstand blijft hangen, is erger dan een overbodige opruimronde.
    if (huidig) setSleep(null)
    if (!s?.actief) return
    // Na loslaten volgt nog een klik op de kaart die vastgehouden werd — ook
    // na Esc, als de knop pas later loskomt. Die klik hoort bij het slepen,
    // niet bij het selecteren; hij wordt in onClick opgevangen.
    if (!s.greep) negeerKlik.current = true
    if (doorvoeren && huidig && huidig.naar !== huidig.van) {
      onMove(s.id, huidig.naar)
      setMelding(`Verplaatst naar plek ${huidig.naar + 1} van ${momenten.length}.`)
    }
  }

  // Esc tijdens het slepen: alles terug zoals het was.
  useEffect(() => {
    if (!sleep) return
    const opToets = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        stop(false)
      }
    }
    window.addEventListener('keydown', opToets)
    return () => window.removeEventListener('keydown', opToets)
  })

  const begin = (e: React.PointerEvent<HTMLElement>, card: Card, van: number, greep: boolean) => {
    if (e.button !== 0) return
    // Een vinger op de kaart zelf is scrollen door de lijst; slepen gaat
    // daar via het greepje.
    if (!greep && e.pointerType === 'touch') return
    negeerKlik.current = false
    const lijst = lijstRef.current
    const maten = meet(van)
    if (!lijst || !maten) return
    start.current = {
      id: card.id,
      van,
      pointerId: e.pointerId,
      y0: e.clientY,
      scroll0: lijst.scrollTop,
      actief: false,
      boven: maten.boven,
      hoogte: maten.hoogte,
      laatsteY: e.clientY,
      greep,
      maxScroll: Math.max(0, lijst.scrollHeight - lijst.clientHeight),
    }
    // Meteen vastpakken: dan komt het loslaten altijd hier aan, ook als de
    // muis intussen van de kaart af is gegleden.
    e.currentTarget.setPointerCapture(e.pointerId)
    if (greep) {
      e.preventDefault()
      activeer(e)
    }
  }

  const activeer = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current
    if (!s) return
    s.actief = true
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId)
    setSleep({ id: s.id, van: s.van, naar: s.van, dy: 0 })
  }

  const beweeg = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current
    if (!s || e.pointerId !== s.pointerId) return
    if (!s.actief) {
      // Geen knop meer ingedrukt: dit is gewoon bewegen, geen slepen.
      if ((e.buttons & 1) === 0) {
        start.current = null
        return
      }
      if (Math.abs(e.clientY - s.y0) < DREMPEL) return
      activeer(e)
    }
    werkBij(e.clientY)
  }

  const opToets = (e: React.KeyboardEvent, card: Card, van: number) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
    e.preventDefault()
    const naar = van + (e.key === 'ArrowUp' ? -1 : 1)
    if (naar < 0 || naar >= momenten.length) return
    terugFocus.current = card.id
    onMove(card.id, naar)
    setMelding(`${card.title || 'Kaart'} staat nu op plek ${naar + 1} van ${momenten.length}.`)
  }

  /** Hoeveel een kaart opzij moet om plaats te maken voor de gesleepte. */
  const verschuiving = (j: number): number => {
    const s = start.current
    if (!sleep || !s || j === sleep.van) return 0
    const ruimte =
      s.boven.length > 1
        ? s.hoogte[s.van] + Math.max(0, s.boven[1] - s.boven[0] - s.hoogte[0])
        : s.hoogte[s.van]
    if (sleep.van < sleep.naar && j > sleep.van && j <= sleep.naar) return -ruimte
    if (sleep.naar < sleep.van && j >= sleep.naar && j < sleep.van) return ruimte
    return 0
  }

  const item = (card: Card, van: number | null) => {
    const verplaatsbaar = van !== null
    const gesleept = sleep?.id === card.id
    const y = gesleept ? sleep.dy : verplaatsbaar ? verschuiving(van) : 0
    return (
      <li
        key={card.id}
        className={`${gesleept ? 'is-gesleept' : ''} ${verplaatsbaar ? 'is-verplaatsbaar' : ''}`}
        style={y ? { transform: `translate3d(0, ${y}px, 0)` } : undefined}
      >
        {verplaatsbaar && (
          <span
            className="cli-greep"
            aria-hidden="true"
            title="Sleep om te verplaatsen"
            onPointerDown={(e) => begin(e, card, van, true)}
            onPointerMove={beweeg}
            onPointerUp={() => stop(true)}
            onPointerCancel={() => stop(false)}
            onLostPointerCapture={() => stop(false)}
          />
        )}
        <button
          type="button"
          ref={(el) => {
            if (el) knoppen.current.set(card.id, el)
            else knoppen.current.delete(card.id)
          }}
          className={`cli ${card.id === selectedId ? 'is-selected' : ''}`}
          onClick={() => {
            if (negeerKlik.current) {
              negeerKlik.current = false
              return
            }
            onSelect(card.id)
          }}
          onPointerDown={verplaatsbaar ? (e) => begin(e, card, van, false) : undefined}
          onPointerMove={verplaatsbaar ? beweeg : undefined}
          onPointerUp={verplaatsbaar ? () => stop(true) : undefined}
          onPointerCancel={verplaatsbaar ? () => stop(false) : undefined}
          onLostPointerCapture={verplaatsbaar ? () => stop(false) : undefined}
          onKeyDown={(e) => {
            // Een toetsenbordklik is nooit de naklap van een sleepbeweging.
            if (e.key === 'Enter' || e.key === ' ') negeerKlik.current = false
            if (verplaatsbaar) opToets(e, card, van)
          }}
          aria-current={card.id === selectedId ? 'true' : undefined}
          aria-keyshortcuts={verplaatsbaar ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
          title={
            verplaatsbaar
              ? 'Sleep om te verplaatsen, of Alt+pijl omhoog/omlaag'
              : 'De titelkaart staat altijd bovenaan'
          }
        >
          <span className="cli-thumb">
            {card.type === 'chart' ? (
              <GrafiekIcoon />
            ) : card.type === 'html' ? (
              <span className="cli-thumb-html" aria-hidden="true">
                &lt;/&gt;
              </span>
            ) : card.type === 'video' ? (
              card.videoBron === 'bestand' && card.video?.poster ? (
                <img src={card.video.poster} alt="" draggable={false} />
              ) : card.videoBron === 'youtube' && card.media ? (
                <img src={card.media.src} alt="" draggable={false} />
              ) : (
                <span className="cli-thumb-html" aria-hidden="true">
                  ▶
                </span>
              )
            ) : card.media ? (
              <img src={card.media.src} alt="" draggable={false} />
            ) : (
              <span className="cli-thumb-empty" aria-hidden="true" />
            )}
          </span>
          <span className="cli-text">
            <span className="cli-date">
              {card.type === 'title' ? 'Opening' : formatShort(card.date)}
              <span className="cli-type">{cardTypeLabel(card.type)}</span>
            </span>
            <span className="cli-title">{card.title || <em>Nog geen kop</em>}</span>
          </span>
        </button>
        <button
          type="button"
          className="cli-del"
          onClick={() => onDelete(card.id)}
          title={`Verwijder: ${card.title || 'naamloze kaart'}`}
          aria-label={`Verwijder ${card.title || 'naamloze kaart'}`}
        >
          ×
        </button>
      </li>
    )
  }

  return (
    <div className="cardlist">
      <div className="cardlist-head">
        <h2 className="panel-h2">Momenten</h2>
        <span className="cardlist-count">{kaarten.length}</span>
      </div>

      {eigen && kaarten.length > 0 && (
        <div className="cardlist-volgorde">
          <span>Eigen volgorde</span>
          <button
            type="button"
            className="cardlist-opdatum"
            onClick={onSortByDate}
            title="Zet alle momenten weer op volgorde van datum (Ctrl+Z maakt het ongedaan)"
          >
            Op datum zetten
          </button>
        </div>
      )}

      <ol className={`cardlist-items ${sleep ? 'is-slepen' : ''}`} ref={lijstRef}>
        {titels.map((card) => item(card, null))}
        {momenten.map((card, i) => item(card, i))}
      </ol>

      <div className="sr-only" aria-live="polite">
        {melding}
      </div>

      {kaarten.length === 0 && (
        <p className="cardlist-empty">
          Nog leeg. Voeg een moment toe, of laad het voorbeelddossier via het menu
          bovenin.
        </p>
      )}

      <div className="cardlist-foot">
        <Button onClick={onAdd} variant="primary">
          + Moment toevoegen
        </Button>
      </div>
    </div>
  )
}

function GrafiekIcoon() {
  return (
    <svg className="cli-thumb-grafiek" viewBox="0 0 46 34" aria-hidden="true">
      <rect x="9" y="17" width="6" height="11" rx="1" />
      <rect x="20" y="9" width="6" height="19" rx="1" />
      <rect x="31" y="13" width="6" height="15" rx="1" />
    </svg>
  )
}

export function cardSummary(card: Card): string {
  return card.title || cardTypeLabel(card.type)
}
