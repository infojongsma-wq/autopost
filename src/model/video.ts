import { MAX_VIDEO_SECONDEN, type VideoClip } from './types'

/**
 * Video in de tijdlijn: een korte mp4 in het bestand zelf, of een YouTube-
 * video die pas laadt als de lezer hem aanklikt.
 *
 * De grenzen zijn er om het bestand licht te houden. Een tijdlijn is één
 * HTML-bestand; elke seconde video telt rechtstreeks mee in wat een lezer op
 * mobiel moet binnenhalen.
 */

/** Zwaarder dan dit gaat niet mee. Twaalf seconden in 720p is ruim minder. */
export const MAX_VIDEO_BYTES = 8 * 1024 * 1024

/** Een paar honderdste seconde speling: 12,04 s is voor niemand te lang. */
const SPELING = 0.15

/** Grootste breedte van de poster, in pixels. */
const POSTER_BREEDTE = 960

// ---------------------------------------------------------------- YouTube

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

/**
 * Haalt het video-ID uit wat de redacteur plakt: de link uit de adresbalk, een
 * korte deellink, of het ID zelf. Alles wat geen YouTube is, geeft null.
 */
export function youtubeId(invoer: unknown): string | null {
  if (typeof invoer !== 'string') return null
  const tekst = invoer.trim()
  if (YOUTUBE_ID.test(tekst)) return tekst

  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(tekst) ? tekst : 'https://' + tekst)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')
  let kandidaat: string | null = null
  if (host === 'youtu.be') {
    kandidaat = url.pathname.split('/')[1] ?? null
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, soort, id] = url.pathname.split('/')
    kandidaat =
      soort === 'watch' ? url.searchParams.get('v') : ['embed', 'shorts', 'live', 'v'].includes(soort) ? (id ?? null) : null
  }
  return kandidaat && YOUTUBE_ID.test(kandidaat) ? kandidaat : null
}

/**
 * Het adres van de speler. De 'nocookie'-variant: YouTube zet dan pas iets op
 * het apparaat als de lezer de video echt afspeelt. Zolang de lezer niet klikt,
 * is er helemaal geen verbinding met YouTube — zie YouTubeVak in CardView.
 */
export function youtubeSpeler(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`
}

// ------------------------------------------------------------------- mp4

/** Een video uit een bestand: gecontroleerd, met zijn eerste beeld als poster. */
export async function leesVideo(bestand: File): Promise<VideoClip> {
  const heetMp4 = /\.mp4$/i.test(bestand.name) || bestand.type === 'video/mp4'
  if (!heetMp4) {
    throw new Error('Dit is geen mp4-bestand. Exporteer de video als mp4 (H.264) en kies hem opnieuw.')
  }
  if (bestand.size > MAX_VIDEO_BYTES) {
    throw new Error(
      `Dit bestand is ${mb(bestand.size)}; hooguit ${mb(MAX_VIDEO_BYTES)} past in een tijdlijn. ` +
        'Exporteer de video kleiner (bijvoorbeeld 720p) en probeer opnieuw.',
    )
  }

  const blobUrl = URL.createObjectURL(bestand)
  try {
    const { duur, width, height, poster } = await meet(blobUrl)
    if (duur > MAX_VIDEO_SECONDEN + SPELING) {
      throw new Error(
        `Deze video duurt ${seconden(duur)} seconden; ` +
          `hooguit ${MAX_VIDEO_SECONDEN} is toegestaan. Knip hem in bij het exporteren.`,
      )
    }
    const src = (await alsDataUrl(bestand)).replace(/^data:[^;,]*/, 'data:video/mp4')
    return { naam: bestand.name.slice(0, 200), src, width, height, duur, poster, alt: '' }
  } finally {
    URL.revokeObjectURL(blobUrl)
  }
}

function seconden(n: number): string {
  const afgerond = Math.round(n * 10) / 10
  return String(afgerond).replace('.', ',')
}

function mb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

function alsDataUrl(bestand: Blob): Promise<string> {
  return new Promise((klaar, mis) => {
    const lezer = new FileReader()
    lezer.onload = () => klaar(String(lezer.result))
    lezer.onerror = () => mis(new Error('Dit bestand kon niet gelezen worden.'))
    lezer.readAsDataURL(bestand)
  })
}

/** Duur, afmetingen en eerste beeld, door de browser zelf te laten kijken. */
function meet(blobUrl: string): Promise<{ duur: number; width: number; height: number; poster: string }> {
  return new Promise((klaar, mis) => {
    const video = document.createElement('video')
    video.muted = true
    video.preload = 'auto'
    video.playsInline = true
    const fout = () =>
      mis(
        new Error(
          'Deze video kon niet gelezen worden. Controleer of het een mp4 is met H.264-video; ' +
            'andere vormen spelen niet overal.',
        ),
      )
    const stop = window.setTimeout(fout, 15_000)
    video.onerror = () => {
      window.clearTimeout(stop)
      fout()
    }
    video.onloadedmetadata = () => {
      // Een stream zonder bekende lengte meldt Infinity; die telt niet.
      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        window.clearTimeout(stop)
        fout()
        return
      }
      // Net voorbij nul: het allereerste beeld is bij sommige video's zwart.
      video.currentTime = Math.min(0.1, video.duration / 2)
    }
    video.onseeked = () => {
      window.clearTimeout(stop)
      let poster = ''
      try {
        const schaal = Math.min(1, POSTER_BREEDTE / (video.videoWidth || POSTER_BREEDTE))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(video.videoWidth * schaal))
        canvas.height = Math.max(1, Math.round(video.videoHeight * schaal))
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
        poster = canvas.toDataURL('image/jpeg', 0.82)
      } catch {
        // Geen poster is jammer, geen reden om de video te weigeren.
      }
      klaar({ duur: video.duration, width: video.videoWidth, height: video.videoHeight, poster })
    }
    video.src = blobUrl
  })
}

// ---------------------------------------------------------------- afspelen

/**
 * Een video uit het document als blob-adres.
 *
 * Een `data:`-adres van meerdere megabytes in een `<video>` werkt niet overal —
 * Safari wil bij video zoekbare bytes — en een blob is dat wel. Met een eigen
 * decodeerstap in plaats van `fetch(data:…)`: een strenge beveiligingsregel
 * op de site (connect-src) blokkeert dat laatste.
 */
export function dataUrlNaarBlobUrl(src: string): string | null {
  const m = /^data:([^;,]+)?(;base64)?,/.exec(src)
  if (!m) return null
  try {
    const rauw = src.slice(m[0].length)
    const tekst = m[2] ? atob(rauw) : decodeURIComponent(rauw)
    const bytes = new Uint8Array(tekst.length)
    for (let i = 0; i < tekst.length; i++) bytes[i] = tekst.charCodeAt(i)
    return URL.createObjectURL(new Blob([bytes], { type: m[1] || 'video/mp4' }))
  } catch {
    return null
  }
}
