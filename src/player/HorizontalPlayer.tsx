import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Card, Settings, Theme } from '../model/types'
import { rgba } from '../model/palette'
import { kaartThema } from '../model/doc'
import { CardView } from './CardView'
import { Axis } from './Axis'
import { RUST_MS, asPositieVoor } from './VerticalPlayer'

interface Props {
  cards: Card[]
  axisLabels: string[]
  axisIndex: number[]
  showTime: boolean[]
  settings: Settings
  theme: Theme
  focusCardId?: string | null
  onActiveCard?: (id: string) => void
}

const MemoCard = memo(CardView)

/**
 * De filmstrip: dezelfde kaarten, naast elkaar in plaats van achter elkaar.
 *
 * Geen aparte inhoud en geen omzetting — het document is hetzelfde en de vorm
 * is een instelling. Daarom kun je een verticale tijdlijn met één klik
 * horizontaal zetten en weer terug, zonder iets opnieuw in te voeren.
 *
 * Het scrollen blijft ook hier van de browser: een horizontaal vlak met
 * snappunten. Slepen en vegen werken vanzelf; alleen het gewone muiswiel is
 * verticaal, en verticaal betekent in dit kader niets. Dat vertalen we naar
 * één kaart verder of terug — zoals bladeren. Wie het niet weet, komt er ook
 * met de pijlknoppen, de pijltjestoetsen of de as.
 */
export function HorizontalPlayer({
  cards,
  axisLabels,
  axisIndex,
  showTime,
  settings,
  theme,
  focusCardId,
  onActiveCard,
}: Props) {
  const stripRef = useRef<HTMLDivElement>(null)
  /** Afstand tussen twee kaarten: breedte plus tussenruimte. */
  const [stap, setStap] = useState(0)
  const [progress, setProgress] = useState(0)
  const progressRef = useRef(0)
  const rustigAan = useRef(false)

  const aantal = cards.length

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const bijwerken = () => {
      rustigAan.current = media.matches
    }
    bijwerken()
    media.addEventListener('change', bijwerken)
    return () => media.removeEventListener('change', bijwerken)
  }, [])

  // De stap wordt gemeten, niet uitgerekend: breedte en tussenruimte staan in
  // de opmaak (en veranderen met het schermformaat), en twee plekken die
  // dezelfde maat moeten kennen lopen vroeg of laat uiteen.
  useLayoutEffect(() => {
    const el = stripRef.current
    if (!el) return
    const meet = () => {
      const slides = el.querySelectorAll<HTMLElement>('.hp-slide')
      if (slides.length === 0) return
      const s =
        slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : slides[0].offsetWidth
      setStap((oud) => (Math.abs(oud - s) < 0.5 ? oud : s))
    }
    meet()
    const observer = new ResizeObserver(meet)
    observer.observe(el)
    return () => observer.disconnect()
  }, [aantal])

  useEffect(() => {
    const el = stripRef.current
    if (!el || stap === 0) return

    let frame = 0
    const meten = () => {
      frame = 0
      const p = el.scrollLeft / stap
      progressRef.current = p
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
  }, [stap, aantal])

  const springNaar = useCallback(
    (kaartIndex: number) => {
      const el = stripRef.current
      if (!el || stap === 0) return
      const doel = Math.max(0, Math.min(aantal - 1, kaartIndex))
      el.scrollTo({ left: doel * stap, behavior: rustigAan.current ? 'auto' : 'smooth' })
    },
    [stap, aantal],
  )

  // Het verticale muiswiel betekent in dit kader niets; een tik ervan bladert
  // één kaart. Met een slot ertussen, anders bladert één vlotte wielbeweging
  // vijf kaarten tegelijk. Trackpad-vegen en aanraken blijven native: die
  // sturen echte horizontale scroll.
  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    let slotTot = 0
    const opWiel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      // Voorbij de laatste kaart (of vóór de eerste) is het wiel niet meer van
      // ons: in een artikel hoort de pagina dan verder te scrollen. Zonder dit
      // bleef de lezer in het vak gevangen.
      const doel = Math.round(progressRef.current) + (e.deltaY > 0 ? 1 : -1)
      if (doel < 0 || doel > aantal - 1) return
      e.preventDefault()
      const nu = performance.now()
      if (nu < slotTot) return
      slotTot = nu + 450
      springNaar(doel)
    }
    el.addEventListener('wheel', opWiel, { passive: false })
    return () => el.removeEventListener('wheel', opWiel)
  }, [springNaar, aantal])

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
    if (!focusCardId || stap === 0) return
    const index = cards.findIndex((c) => c.id === focusCardId)
    if (index < 0) return
    const v = vorige.current
    vorige.current = { id: focusCardId, index, maat: stap }
    const zelfde = v.id === focusCardId
    if (zelfde && v.index === index && v.maat === stap) return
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
    const el = stripRef.current
    if (!el || Math.abs(el.scrollLeft - index * stap) < 2) return
    // Zonder vloeiend schuiven: bij het doorklikken door een lijst wil je er
    // meteen zijn, niet acht keer een animatie afwachten.
    el.scrollTo({ left: index * stap, behavior: 'auto' })
  }, [focusCardId, stap, cards])

  // Pas bij rust melden, anders wisselt het bewerkpaneel bij elke kaart die
  // voorbijschuift. Zolang er een vinger ligt, is het niet rustig — ook niet
  // als die even stilhoudt.
  useEffect(() => {
    const el = stripRef.current
    if (!el || stap === 0) return
    let vingers = 0
    const meld = () => {
      bezig.current = false
      const index = Math.round(el.scrollLeft / stap)
      // Altijd op een hele kaart eindigen. Verandert het kader van maat terwijl
      // er gescrold wordt, dan klikt de browser niet altijd opnieuw vast.
      if (Math.abs(el.scrollLeft - index * stap) > 2) el.scrollTo({ left: index * stap, behavior: 'auto' })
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
  }, [stap])

  const opToets = useCallback(
    (e: React.KeyboardEvent) => {
      const huidig = Math.round(progress)
      // Bladeren vanuit iets binnen een kaart (een grafiek): de focus gaat mee
      // naar de tijdlijn, anders blijft hij achter op een kaart die uit beeld
      // schuift en doen de pijltjes daarna niets meer.
      const bladeren = ['ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', ' ', 'Home', 'End']
      if (e.target !== e.currentTarget && bladeren.includes(e.key)) {
        const speler = e.currentTarget as HTMLElement
        speler.focus({ preventScroll: true })
      }
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          e.preventDefault()
          springNaar(huidig + 1)
          break
        case 'ArrowLeft':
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
    const kaart = root.querySelectorAll('.hp-slide')[huidig]
    if (actief && actief !== document.body && (!root.contains(actief) || kaart?.contains(actief))) return
    stripRef.current?.focus({ preventScroll: true })
  }, [huidig])
  const asPositie = asPositieVoor(progress, axisIndex)
  const asThema = cards[huidig] ? kaartThema(cards[huidig], theme) : theme

  // Links en rechts zijn plekken voor een verticale as; in deze vorm ligt de
  // as langs de strip. Een bestand dat van verticaal komt, houdt zijn
  // instelling en krijgt hem hier onderaan te zien.
  const asPlek =
    settings.axis === 'hidden' ? 'hidden' : settings.axis === 'top' ? 'top' : 'bottom'

  return (
    <div
      ref={rootRef}
      className={`vp hp hp-axis-${asPlek} ${settings.axisLabel === 'datum' ? '' : 'vp-as-smal'}`}
      style={{
        background: theme.background,
        color: theme.text,
        ['--veil-1' as string]: rgba(theme.background, 0.86),
        ['--veil-2' as string]: rgba(theme.background, 0.6),
        ['--veil-3' as string]: rgba(theme.background, 0.12),
        ['--veil-4' as string]: rgba(theme.background, 0),
        ['--ax-veil-1' as string]: rgba(asThema.background, 0.55),
        ['--ax-veil-0' as string]: rgba(asThema.background, 0),
        ['--ax-shadow' as string]: rgba(asThema.background, 0.9),
        ['--ax-chip' as string]: rgba(asThema.background, 0.82),
      }}
    >
      <div
        className="hp-strip"
        ref={stripRef}
        tabIndex={0}
        role="region"
        aria-label="Tijdlijn, scrol zijwaarts of gebruik de pijltjestoetsen"
        onKeyDown={opToets}
      >
        {cards.map((card, i) => (
          <div key={card.id} className={`hp-slide ${i === huidig ? 'is-actief' : ''} ${i === cards.length - 1 ? 'is-laatste' : ''}`}>
            <MemoCard card={card} theme={theme} showTime={showTime[i]} datumInKaart={settings.datumInKaart} inBeeld={Math.abs(i - progress) < 1} />
          </div>
        ))}
      </div>

      <button
        type="button"
        className="hp-pijl hp-pijl-links"
        onClick={() => springNaar(huidig - 1)}
        disabled={huidig <= 0}
        aria-label="Vorige kaart"
      >
        ‹
      </button>
      <button
        type="button"
        className="hp-pijl hp-pijl-rechts"
        onClick={() => springNaar(huidig + 1)}
        disabled={huidig >= aantal - 1}
        aria-label="Volgende kaart"
      >
        ›
      </button>

      <div className="sr-only" aria-live="polite">
        {cards[huidig]
          ? `Kaart ${huidig + 1} van ${aantal}: ${cards[huidig].title || 'zonder titel'}`
          : ''}
      </div>

      <Axis
        labels={axisLabels}
        progress={asPositie}
        position={asPlek}
        theme={asThema}
        showProgress={settings.showProgress}
        showCounter={settings.showCounter}
        label={settings.axisLabel}
        onJump={(stop) => {
          const kaart = axisIndex.indexOf(stop)
          if (kaart >= 0) springNaar(kaart)
        }}
      />
    </div>
  )
}
