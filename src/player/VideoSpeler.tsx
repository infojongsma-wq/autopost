import { useEffect, useRef, useState } from 'react'
import type { Media, VideoClip } from '../model/types'
import { mediaStyle } from './media'
import { dataUrlNaarBlobUrl, youtubeSpeler } from '../model/video'

/**
 * De spelers van de videokaart.
 *
 * Een korte clip uit het bestand zelf, en een YouTube-video die pas laadt als
 * de lezer hem aanklikt. Beide staan in een vak met de verhouding van de
 * video (zie .pc-videorij) en spelen alleen zolang hun kaart in beeld is: een
 * kaart die uit beeld schuift, laat geen geluid achter.
 */

/** Wie zo min mogelijk beweging wil, krijgt geen video die vanzelf start. */
function weinigBeweging(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * De clip uit het bestand.
 *
 * Start vanzelf, zonder geluid, zodra de kaart in beeld komt — alleen zo laten
 * browsers hem zonder klik beginnen — en speelt één keer. Aan het einde blijft
 * het laatste beeld staan: geen sprong terug naar het begin, geen lus. Een tik
 * op de video start hem opnieuw; de luidspreker zet het geluid aan.
 */
export function VideoSpeler({ clip, titel, inBeeld }: { clip: VideoClip; titel: string; inBeeld: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [bron, setBron] = useState<string | null>(null)
  const [staat, setStaat] = useState<'klaar' | 'speelt' | 'pauze' | 'einde'>('klaar')
  const [geluid, setGeluid] = useState(false)

  // Een andere video in dezelfde kaart (Vervang…): de oude bron laten gaan.
  useEffect(() => {
    setBron(null)
    setStaat('klaar')
  }, [clip.src])

  // Pas klaarzetten als de kaart in beeld komt: een tijdlijn met meerdere
  // video's laadt anders ze allemaal bij het openen.
  useEffect(() => {
    if (!inBeeld || bron) return
    const blob = dataUrlNaarBlobUrl(clip.src)
    setBron(blob ?? clip.src)
  }, [inBeeld, bron, clip.src])
  useEffect(
    () => () => {
      if (bron?.startsWith('blob:')) URL.revokeObjectURL(bron)
    },
    [bron],
  )

  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.muted = !geluid
  }, [geluid, bron])

  // Elke keer dat de kaart in beeld komt, begint de clip opnieuw. Uit beeld:
  // stilzetten.
  useEffect(() => {
    const v = ref.current
    if (!v || !bron) return
    if (!inBeeld) {
      v.pause()
      return
    }
    if (weinigBeweging()) return
    v.currentTime = 0
    void v.play().catch(() => {
      // De browser weigert het vanzelf starten (zuinige stand): dan wacht de
      // clip op een tik.
    })
  }, [inBeeld, bron])

  const tik = () => {
    const v = ref.current
    if (!v) return
    if (v.ended || staat === 'einde') {
      v.currentTime = 0
      void v.play().catch(() => {})
    } else if (v.paused) {
      void v.play().catch(() => {})
    } else {
      v.pause()
    }
  }

  const speelt = staat === 'speelt'
  const label = staat === 'einde' ? 'Speel opnieuw af' : speelt ? 'Pauzeer de video' : 'Speel de video af'

  return (
    <div className="pc-videobox">
      <video
        ref={ref}
        className="pc-videoclip"
        src={bron ?? undefined}
        poster={clip.poster || undefined}
        playsInline
        muted
        preload="auto"
        aria-label={clip.alt || titel}
        onPlay={() => setStaat('speelt')}
        onPause={(e) => {
          if (!e.currentTarget.ended) setStaat('pauze')
        }}
        // Het laatste beeld blijft staan: de browser laat het zelf zien zodra
        // de clip op zijn einde stilvalt, en we zetten hem niet terug.
        onEnded={() => setStaat('einde')}
      />
      <button
        type="button"
        className={`pc-vidknop ${speelt ? 'is-speelt' : ''}`}
        onClick={tik}
        aria-label={label}
      >
        <span className="pc-vidicoon" aria-hidden="true">
          {staat === 'einde' ? <HerhaalIcoon /> : speelt ? <PauzeIcoon /> : <SpeelIcoon />}
        </span>
      </button>
      <button
        type="button"
        className="pc-vidgeluid"
        onClick={() => setGeluid((g) => !g)}
        aria-label={geluid ? 'Zet het geluid uit' : 'Zet het geluid aan'}
      >
        <LuidsprekerIcoon aan={geluid} />
      </button>
    </div>
  )
}

/**
 * Een YouTube-video, op de kaart zelf.
 *
 * Eerst een stil vak met een afspeelknop: er is dan nog geen verbinding met
 * YouTube, dus ook niets dat daar bijgehouden wordt. Pas bij een klik komt de
 * echte speler (de variant zonder cookies tot afspelen). Gaat de kaart uit
 * beeld, dan verdwijnt de speler weer, zodat er geen geluid doorloopt.
 *
 * Op een telefoon is een speler in een kaart klein; daarom staat er een link
 * naast om hem op YouTube zelf te openen.
 */
export function YouTubeSpeler({
  id,
  titel,
  inBeeld,
  omslag,
}: {
  id: string
  titel: string
  inBeeld: boolean
  /** Eigen omslagfoto; staat op de kaart tot er geklikt wordt. */
  omslag?: Media | null
}) {
  const [aan, setAan] = useState(false)
  useEffect(() => {
    if (!inBeeld) setAan(false)
  }, [inBeeld])

  return (
    <>
      <div className="pc-videobox is-youtube">
        {aan && inBeeld ? (
          <iframe
            className="pc-ytframe"
            src={youtubeSpeler(id)}
            title={titel}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            // YouTube weigert de speler zonder te weten van welke site hij komt.
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            className={`pc-vidknop pc-ytfacade ${omslag ? 'heeft-omslag' : ''}`}
            onClick={() => setAan(true)}
            aria-label={`Speel af: ${titel}`}
          >
            {omslag && <img className="pc-ytomslag" src={omslag.src} alt="" draggable={false} style={mediaStyle(omslag, 'cover')} />}
            <span className="pc-vidicoon" aria-hidden="true">
              <SpeelIcoon />
            </span>
            {!omslag && <span className="pc-ytlabel">Afspelen via YouTube</span>}
          </button>
        )}
      </div>
      <a
        className="pc-ytlink"
        href={`https://www.youtube.com/watch?v=${id}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open op YouTube
        <span className="sr-only"> (opent in een nieuw tabblad)</span>
      </a>
    </>
  )
}

function SpeelIcoon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" />
    </svg>
  )
}

function PauzeIcoon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28">
      <rect x="6" y="5" width="4.2" height="14" rx="1" fill="currentColor" />
      <rect x="13.8" y="5" width="4.2" height="14" rx="1" fill="currentColor" />
    </svg>
  )
}

function HerhaalIcoon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" />
      <path d="M4 4.5v4.2h4.2" />
    </svg>
  )
}

function LuidsprekerIcoon({ aan }: { aan: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
      {aan ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
    </svg>
  )
}
