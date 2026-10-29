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

  // Kiest de redacteur links een moment, dan schuift de strip ernaartoe —
  // ook als die kaart zelf van plek verandert.
  useEffect(() => {
    if (!focusCardId || stap === 0) return
    const index = cards.findIndex((c) => c.id === focusCardId)
    if (index < 0) return
    const el = stripRef.current
    if (!el || Math.abs(el.scrollLeft - index * stap) < 2) return
    el.scrollTo({ left: index * stap, behavior: 'auto' })
  }, [focusCardId, stap, cards])

  // Komt de strip tot rust, dan hoort de editor welke kaart er staat.
  const kaartenRef = useRef(cards)
  kaartenRef.current = cards
  const meldRef = useRef(onActiveCard)
  meldRef.current = onActiveCard
  useEffect(() => {
    const el = stripRef.current
    if (!el || stap === 0) return
    let timer = 0
    const opScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const kaart = kaartenRef.current[Math.round(el.scrollLeft / stap)]
        if (kaart) meldRef.current?.(kaart.id)
      }, RUST_MS)
    }
    el.addEventListener('scroll', opScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', opScroll)
      window.clearTimeout(timer)
    }
  }, [stap])

  const opToets = useCallback(
    (e: React.KeyboardEvent) => {
      const huidig = Math.round(progress)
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
  const asPositie = asPositieVoor(progress, axisIndex)
  const asThema = cards[huidig] ? kaartThema(cards[huidig], theme) : theme

  // Links en rechts zijn plekken voor een verticale as; in deze vorm ligt de
  // as langs de strip. Een bestand dat van verticaal komt, houdt zijn
  // instelling en krijgt hem hier onderaan te zien.
  const asPlek =
    settings.axis === 'hidden' ? 'hidden' : settings.axis === 'top' ? 'top' : 'bottom'

  return (
    <div
      className={`vp hp hp-axis-${asPlek}`}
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
          <div key={card.id} className={`hp-slide ${i === huidig ? 'is-actief' : ''}`}>
            <MemoCard card={card} theme={theme} showTime={showTime[i]} />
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
        onJump={(stop) => {
          const kaart = axisIndex.indexOf(stop)
          if (kaart >= 0) springNaar(kaart)
        }}
      />
    </div>
  )
}
