import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Card, Settings, Theme } from '../model/types'
import { rgba } from '../model/palette'
import { kaartThema } from '../model/doc'
import { CardView } from './CardView'
import { Axis } from './Axis'

interface Props {
  cards: Card[]
  /** Labels voor de as, in dezelfde volgorde als `axisIndex` verwijst. */
  axisLabels: string[]
  /** Per kaart: de plek op de as, of -1 voor kaarten zonder punt (de titelkaart). */
  axisIndex: number[]
  /** Per kaart: of het tijdstip getoond moet worden. */
  showTime: boolean[]
  settings: Settings
  theme: Theme
  /** Selectie in de editor: hier springt de speler naartoe. */
  focusCardId?: string | null
  /** Meldt de kaart in beeld zodra het scrollen tot rust komt. */
  onActiveCard?: (id: string) => void
}

/** Zo lang moet het scrollen stilliggen voor een kaart als 'bekeken' telt.
 *  Korter en de selectie flitst langs elke kaart die voorbijkomt; langer en het
 *  bewerkpaneel loopt merkbaar achter. */
export const RUST_MS = 180

const MemoCard = memo(CardView)

/**
 * Verticaal scrollen met een duw-overgang.
 *
 * De opzet: een scrollbaar vlak met een onzichtbare aanloopstrook die de lengte
 * bepaalt, en daarboven een vastgezet toneel waarop de kaarten staan. De
 * scrollpositie levert één getal op — 2,4 betekent "veertig procent onderweg van
 * kaart 3 naar kaart 4". Elke kaart wordt verschoven met (eigen index − dat
 * getal) × 100%. De vertrekkende kaart schuift omhoog het beeld uit terwijl de
 * volgende van onderen komt: precies de 'duwen'-overgang uit PowerPoint.
 *
 * Het scrollen zelf blijft van de browser. We onderscheppen het wiel niet, want
 * dat breekt zo ongeveer alles: toetsenbordbediening, schermlezers en het
 * gevoel dat je zelf de baas bent.
 */
export function VerticalPlayer({
  cards,
  axisLabels,
  axisIndex,
  showTime,
  settings,
  theme,
  focusCardId,
  onActiveCard,
}: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [hoogte, setHoogte] = useState(0)
  const [progress, setProgress] = useState(0)
  const [duwen, setDuwen] = useState(settings.pushTransition)
  const rustigAan = useRef(false)

  const aantal = cards.length

  // Beweging uit? Dan geen duw-overgang, hoe de instelling ook staat.
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const bijwerken = () => {
      rustigAan.current = media.matches
      setDuwen(settings.pushTransition && !media.matches)
    }
    bijwerken()
    media.addEventListener('change', bijwerken)
    return () => media.removeEventListener('change', bijwerken)
  }, [settings.pushTransition])

  // De hoogte van het vlak bepaalt zowel de aanloopstrook als de omrekening van
  // scrollpositie naar kaartnummer. Meten in plaats van 100vh gebruiken, want in
  // de voorvertoning zit de speler in een kader en op mobiel verspringt 100vh
  // zodra de adresbalk in- of uitschuift.
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      setHoogte(entry.contentRect.height)
    })
    observer.observe(el)
    setHoogte(el.clientHeight)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el || hoogte === 0) return

    let frame = 0
    const meten = () => {
      frame = 0
      const p = el.scrollTop / hoogte
      setProgress((vorige) => (Math.abs(vorige - p) < 0.001 ? vorige : p))
    }
    const opScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(meten)
    }

    el.addEventListener('scroll', opScroll, { passive: true })
    meten()
    return () => {
      el.removeEventListener('scroll', opScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [hoogte, aantal])

  const springNaar = useCallback(
    (kaartIndex: number) => {
      const el = scrollerRef.current
      if (!el || hoogte === 0) return
      const doel = Math.max(0, Math.min(aantal - 1, kaartIndex))
      // Wie zo min mogelijk beweging wil, krijgt ook geen gladde sprong.
      el.scrollTo({ top: doel * hoogte, behavior: rustigAan.current ? 'auto' : 'smooth' })
    },
    [hoogte, aantal],
  )

  // Twee kanten op. Kiest de redacteur links een moment, dan gaat de speler
  // erheen — ook als die kaart van plek verandert door een andere datum of
  // door slepen. En komt het scrollen hier tot rust, dan meldt de speler welke
  // kaart er staat, zodat de editor die selecteert. Wat de speler zelf meldde,
  // komt als selectie terug; daar hoeft hij niet opnieuw heen, want de lezer
  // kan alweer verder zijn.
  const kaartenRef = useRef(cards)
  kaartenRef.current = cards
  const meldRef = useRef(onActiveCard)
  meldRef.current = onActiveCard
  const gemeld = useRef<string | null>(null)
  /** Scrollt de lezer nog, of ligt er een vinger op het scherm? */
  const bezig = useRef(false)
  const rustTimer = useRef(0)
  const vorige = useRef<{ id: string | null; index: number; maat: number }>({ id: null, index: -1, maat: 0 })

  useEffect(() => {
    if (!focusCardId || hoogte === 0) return
    const index = cards.findIndex((c) => c.id === focusCardId)
    if (index < 0) return
    const v = vorige.current
    vorige.current = { id: focusCardId, index, maat: hoogte }
    const zelfde = v.id === focusCardId
    if (zelfde && v.index === index && v.maat === hoogte) return
    if (!zelfde) {
      const vanSpeler = focusCardId === gemeld.current
      gemeld.current = null
      if (vanSpeler) return
      // Een klik in de lijst gaat voor een melding die nog onderweg is.
      window.clearTimeout(rustTimer.current)
      bezig.current = false
    } else if (bezig.current) {
      // De kaart verschoof, of het kader veranderde van maat, terwijl de lezer
      // scrolt: niet aan hem trekken. Het vastklikken op een hele kaart en de
      // melding daarna brengen speler en selectie weer gelijk.
      return
    }
    const el = scrollerRef.current
    if (!el || Math.abs(el.scrollTop - index * hoogte) < 2) return
    // Zonder vloeiend schuiven: bij het doorklikken door een lijst wil je er
    // meteen zijn, niet acht keer een animatie afwachten.
    el.scrollTo({ top: index * hoogte, behavior: 'auto' })
  }, [focusCardId, hoogte, cards])

  // Pas bij rust melden, anders wisselt het bewerkpaneel bij elke kaart die
  // voorbijschuift. Zolang er een vinger ligt, is het niet rustig — ook niet
  // als die even stilhoudt.
  useEffect(() => {
    const el = scrollerRef.current
    if (!el || hoogte === 0) return
    let vingers = 0
    const meld = () => {
      bezig.current = false
      const index = Math.round(el.scrollTop / hoogte)
      // Altijd op een hele kaart eindigen. Verandert het kader van maat terwijl
      // er gescrold wordt, dan klikt de browser niet altijd opnieuw vast.
      if (Math.abs(el.scrollTop - index * hoogte) > 2) el.scrollTo({ top: index * hoogte, behavior: 'auto' })
      const kaart = kaartenRef.current[index]
      if (!kaart || !meldRef.current) return
      gemeld.current = kaart.id
      meldRef.current(kaart.id)
    }
    const wacht = () => {
      window.clearTimeout(rustTimer.current)
      if (vingers === 0) rustTimer.current = window.setTimeout(meld, RUST_MS)
    }
    const opScroll = () => {
      bezig.current = true
      wacht()
    }
    const neer = () => {
      vingers++
      window.clearTimeout(rustTimer.current)
    }
    const op = () => {
      vingers = Math.max(0, vingers - 1)
      if (bezig.current) wacht()
    }
    el.addEventListener('scroll', opScroll, { passive: true })
    el.addEventListener('touchstart', neer, { passive: true })
    el.addEventListener('touchend', op, { passive: true })
    el.addEventListener('touchcancel', op, { passive: true })
    return () => {
      el.removeEventListener('scroll', opScroll)
      el.removeEventListener('touchstart', neer)
      el.removeEventListener('touchend', op)
      el.removeEventListener('touchcancel', op)
      window.clearTimeout(rustTimer.current)
    }
  }, [hoogte])

  const opToets = useCallback(
    (e: React.KeyboardEvent) => {
      const huidig = Math.round(progress)
      // Bladeren vanuit iets binnen een kaart (een grafiek): de focus gaat mee
      // naar de tijdlijn, anders blijft hij achter op een kaart die uit beeld
      // schuift en doen de pijltjes daarna niets meer.
      const bladeren = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End']
      if (e.target !== e.currentTarget && bladeren.includes(e.key)) {
        const speler = e.currentTarget as HTMLElement
        speler.focus({ preventScroll: true })
      }
      switch (e.key) {
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
          e.preventDefault()
          springNaar(huidig + 1)
          break
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault()
          springNaar(huidig - 1)
          break
        case 'Home':
          e.preventDefault()
          springNaar(0)
          break
        case 'End':
          e.preventDefault()
          springNaar(aantal - 1)
          break
      }
    },
    [progress, springNaar, aantal],
  )

  const huidig = Math.round(progress)

  // Blijft de focus achter op een kaart die uit beeld gaat — in een grafiek,
  // of binnen een HTML-graphic waar de toetsen de tijdlijn niet bereiken —
  // dan gaat hij naar de tijdlijn zelf. Alleen als de focus al in de speler
  // zat: de cursor van de redacteur in het bewerkpaneel blijft waar hij is.
  const rootRef = useRef<HTMLDivElement>(null)
  const focusInSpeler = useRef(false)
  useEffect(() => {
    const opFocus = (e: FocusEvent) => {
      focusInSpeler.current = !!rootRef.current?.contains(e.target as Node)
    }
    document.addEventListener('focusin', opFocus)
    return () => document.removeEventListener('focusin', opFocus)
  }, [])
  useEffect(() => {
    const root = rootRef.current
    if (!focusInSpeler.current || !root) return
    const actief = document.activeElement
    const kaart = root.querySelectorAll('.vp-slide')[huidig]
    if (actief && actief !== document.body && (!root.contains(actief) || kaart?.contains(actief))) return
    scrollerRef.current?.focus({ preventScroll: true })
  }, [huidig])

  // De as telt alleen kaarten met een datum; de titelkaart heeft geen stop en
  // staat als -1 in de lijst. Voor de balk rekenen we de doorlopende
  // kaartpositie om naar een doorlopende aspositie, zodat de balk meeloopt met
  // de duw-overgang in plaats van te verspringen. Kaarten zonder stop lenen de
  // stop van de eerstvolgende kaart die er wel een heeft.
  const asPositie = asPositieVoor(progress, axisIndex)

  // De as leest de kleuren van de kaart die in beeld staat, niet van de
  // tijdlijn als geheel. Een citaat 'naast elkaar' brengt namelijk zijn eigen
  // achtergrond mee; zonder dit zouden de datums daar onleesbaar op staan.
  const asThema = cards[huidig] ? kaartThema(cards[huidig], theme) : theme

  return (
    <div
      ref={rootRef}
      className={`vp vp-axis-${settings.axis} ${settings.axisLabel === 'datum' ? '' : 'vp-as-smal'}`}
      style={{
        background: theme.background,
        color: theme.text,
        // De sluier over foto's krijgt de achtergrondkleur mee, zodat een
        // kleurwijziging meteen op élke kaart te zien is en niet alleen op
        // kaarten zonder beeld.
        ['--veil-1' as string]: rgba(theme.background, 0.86),
        ['--veil-2' as string]: rgba(theme.background, 0.6),
        ['--veil-3' as string]: rgba(theme.background, 0.12),
        ['--veil-4' as string]: rgba(theme.background, 0),
        // De sluier onder de as en de schaduw achter de datums volgen de kaart
        // die in beeld staat. Hard zwart maakte op een licht thema een grauwe
        // veeg en wazige cijfers; de tijdlijnkleur maakte hetzelfde probleem op
        // een kaart met een eigen achtergrond.
        ['--ax-veil-1' as string]: rgba(asThema.background, 0.55),
        ['--ax-veil-0' as string]: rgba(asThema.background, 0),
        ['--ax-shadow' as string]: rgba(asThema.background, 0.9),
        // Achtergrond van het datumchipje op smalle schermen.
        ['--ax-chip' as string]: rgba(asThema.background, 0.82),
      }}
    >
      <div
        className="vp-scroller"
        ref={scrollerRef}
        tabIndex={0}
        role="region"
        aria-label="Tijdlijn, scrol of gebruik de pijltjestoetsen"
        onKeyDown={opToets}
      >
        <div className="vp-stage">
          {cards.map((card, i) => {
            const afstand = i - progress
            const inBeeld = duwen ? Math.abs(afstand) < 1 : i === huidig
            return (
              <div
                key={card.id}
                className={`vp-slide ${inBeeld ? 'is-visible' : ''} ${duwen ? '' : 'is-fade'} ${i === cards.length - 1 ? 'is-laatste' : ''}`}
                style={duwen ? { transform: `translate3d(0, ${afstand * 100}%, 0)` } : undefined}
                aria-hidden={i === huidig ? undefined : true}
                inert={i === huidig ? undefined : ''}
              >
                <MemoCard card={card} theme={theme} showTime={showTime[i]} datumInKaart={settings.datumInKaart} inBeeld={inBeeld} />
              </div>
            )
          })}
        </div>

        {/* Onzichtbare aanloopstrook: geeft het vlak zijn scrollengte. */}
        <div
          className="vp-runway"
          style={{ height: hoogte * Math.max(0, aantal - 1) }}
          aria-hidden="true"
        />

        {/* Snappunten: loslaten betekent altijd op een hele kaart landen.
            Zonder deze markeringen kon de tijdlijn halverwege twee kaarten
            tot stilstand komen — met een afgekapte kop en wazige tekst op
            halve pixels als gevolg. */}
        {hoogte > 0 &&
          cards.map((kaart, i) => (
            <div
              key={kaart.id}
              className="vp-snap"
              style={{ top: i * hoogte, height: hoogte }}
              aria-hidden="true"
            />
          ))}
      </div>

      {/* Eén zin per kaartwissel voor schermlezers. aria-live op het hele
          toneel liet bij elke scroll álle kaarten voorlezen. */}
      <div className="sr-only" aria-live="polite">
        {cards[huidig]
          ? `Kaart ${huidig + 1} van ${aantal}: ${cards[huidig].title || 'zonder titel'}`
          : ''}
      </div>

      <Axis
        labels={axisLabels}
        progress={asPositie}
        position={settings.axis}
        theme={asThema}
        showProgress={settings.showProgress}
        showCounter={settings.showCounter}
        label={settings.axisLabel}
        onJump={(stop) => {
          // Zoeken in de ruwe lijst: de titelkaart staat daar als -1 en kan dus
          // niet per ongeluk als eerste stop worden aangewezen.
          const kaart = axisIndex.indexOf(stop)
          if (kaart >= 0) springNaar(kaart)
        }}
      />
    </div>
  )
}

/**
 * Doorlopende positie op de as, afgeleid van de doorlopende kaartpositie.
 *
 * Kaarten zonder eigen stop (de titelkaart) staan als -1 in de lijst; die
 * lenen de stop van de eerstvolgende kaart die er wel een heeft, of anders van
 * de vorige. Tussen twee kaarten wordt lineair gemengd, zodat de voortgangsbalk
 * meeschuift met de duw-overgang.
 */
export function asPositieVoor(progress: number, axisIndex: number[]): number {
  if (axisIndex.length === 0) return 0

  const stopVan = (i: number): number => {
    const geklemd = Math.min(axisIndex.length - 1, Math.max(0, i))
    if (axisIndex[geklemd] >= 0) return axisIndex[geklemd]
    for (let j = geklemd + 1; j < axisIndex.length; j++) {
      if (axisIndex[j] >= 0) return axisIndex[j]
    }
    for (let j = geklemd - 1; j >= 0; j--) {
      if (axisIndex[j] >= 0) return axisIndex[j]
    }
    return 0
  }

  const onder = Math.floor(progress)
  const fractie = progress - onder
  const a = stopVan(onder)
  const b = stopVan(onder + 1)
  return a + (b - a) * Math.min(1, Math.max(0, fractie))
}
