import { useEffect, useRef, useState } from 'react'
import { MAX_VIDEO_SECONDEN, type VideoClip } from '../model/types'
import { MAX_VIDEO_BYTES, leesVideo, youtubeId } from '../model/video'
import { TextInput } from './controls'

/**
 * De mp4 voor een videokaart kiezen, of slepen op het vak.
 *
 * Het bestand gaat in zijn geheel het document in, net als de foto's: de
 * tijdlijn heeft daarna geen losse bestanden meer nodig. Wat te lang of te
 * zwaar is, wordt hier al geweigerd, mét uitleg wat er mis is en hoe het wel
 * kan — niet pas als de tijdlijn online staat.
 */
export function VideoVeld({
  video,
  onChange,
}: {
  video: VideoClip | null
  onChange: (video: VideoClip | null, label?: string) => void
}) {
  const invoer = useRef<HTMLInputElement>(null)
  const [fout, setFout] = useState<string | null>(null)
  const [bezig, setBezig] = useState(false)
  const [boven, setBoven] = useState(false)

  const kies = async (bestand: File | undefined) => {
    if (!bestand) return
    setFout(null)
    setBezig(true)
    try {
      const nieuw = await leesVideo(bestand)
      // De beschrijving hoort bij de plek, niet bij het bestand: bij vervangen blijft hij staan.
      onChange(video?.alt ? { ...nieuw, alt: video.alt } : nieuw)
    } catch (e) {
      setFout(e instanceof Error ? e.message : 'Dit bestand kon niet gelezen worden.')
    } finally {
      setBezig(false)
      if (invoer.current) invoer.current.value = ''
    }
  }

  return (
    <div
      className={`htmlveld ${boven ? 'is-boven' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setBoven(true)
      }}
      onDragLeave={() => setBoven(false)}
      onDrop={(e) => {
        e.preventDefault()
        setBoven(false)
        void kies(e.dataTransfer.files[0])
      }}
    >
      {video ? (
        <div className="htmlveld-bestand">
          {video.poster ? (
            <img className="htmlveld-poster" src={video.poster} alt="" draggable={false} />
          ) : (
            <span className="htmlveld-icoon" aria-hidden="true">
              ▶
            </span>
          )}
          <span className="htmlveld-naam">
            <strong>{video.naam || 'video.mp4'}</strong>
            <span>
              {String(Math.round(video.duur * 10) / 10).replace('.', ',')} seconden
              {video.width > 0 && video.height > 0 ? ` · ${video.width}×${video.height}` : ''}
              {' · '}
              {grootte(video.src.length * 0.75)}
            </span>
          </span>
        </div>
      ) : (
        <p className="htmlveld-leeg">
          {bezig ? 'Bezig met lezen…' : 'Sleep een mp4-bestand hierheen, of kies er een.'}
        </p>
      )}

      <div className="htmlveld-knoppen">
        <button type="button" className="btn btn-quiet" onClick={() => invoer.current?.click()} disabled={bezig}>
          {video ? 'Vervang…' : 'Kies een video…'}
        </button>
        {video && (
          <button type="button" className="btn btn-danger" onClick={() => onChange(null)}>
            Verwijder
          </button>
        )}
      </div>

      <input
        ref={invoer}
        type="file"
        accept=".mp4,video/mp4"
        hidden
        onChange={(e) => void kies(e.target.files?.[0])}
      />

      {fout && (
        <p className="msg msg-warn" role="alert">
          {fout}
        </p>
      )}

      {video && (
        <label className="fld htmlveld-alt">
          <span className="fld-label">Beschrijving voor wie de video niet ziet</span>
          <TextInput
            value={video.alt}
            placeholder="Een wolf loopt door het bos"
            onChange={(alt) => onChange({ ...video, alt }, 'videoalt')}
          />
        </label>
      )}

      <p className="htmlveld-regel">
        Hooguit {MAX_VIDEO_SECONDEN} seconden en {Math.round(MAX_VIDEO_BYTES / (1024 * 1024))} MB, als mp4. De video
        speelt één keer en blijft op het laatste beeld staan.
      </p>
    </div>
  )
}

/**
 * Een YouTube-link plakken. Het veld houdt zelf bij wat er getypt is; in de
 * tijdlijn komt alleen het video-ID. Een link die geen YouTube is, laat de
 * vorige video staan en zegt dat.
 */
export function YouTubeVeld({ id, onChange }: { id: string; onChange: (id: string) => void }) {
  const [tekst, setTekst] = useState(id ? `https://youtu.be/${id}` : '')
  // Na ongedaan maken of opnieuw doen volgt het veld de kaart weer.
  useEffect(() => {
    setTekst((huidig) => (youtubeId(huidig) === id ? huidig : id ? `https://youtu.be/${id}` : ''))
  }, [id])
  const gevonden = youtubeId(tekst)
  const ongeldig = tekst.trim() !== '' && !gevonden

  return (
    <div className="htmlveld">
      <TextInput
        value={tekst}
        placeholder="https://www.youtube.com/watch?v=…"
        inputMode="url"
        aria-label="YouTube-link"
        onChange={(v) => {
          setTekst(v)
          if (v.trim() === '') onChange('')
          else {
            const nieuw = youtubeId(v)
            if (nieuw) onChange(nieuw)
          }
        }}
      />
      {gevonden && <p className="msg msg-info">YouTube-video gevonden: {gevonden}.</p>}
      {ongeldig && (
        <p className="msg msg-warn" role="alert">
          Dit lijkt geen YouTube-link. Plak het adres uit de adresbalk of de deelknop bij de video
          {id ? '; de eerder gekozen video blijft staan.' : '.'}
        </p>
      )}
      <p className="htmlveld-regel">
        De lezer ziet eerst een stil vak met een afspeelknop. Pas na een klik wordt de video van YouTube geladen.
        Zonder die klik is er geen verbinding met YouTube.
      </p>
    </div>
  )
}

function grootte(bytes: number): string {
  return bytes > 1_000_000 ? `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1000))} kB`
}
