import { MOMENTEN, POSTHOG_HOST, POSTHOG_KEY } from './instellingen'

/**
 * Meet hoe vaak een gepubliceerde tijdlijn bekeken wordt en hoe lang: een
 * weergave, en een melding na 15 seconden en na 1 minuut kijken.
 *
 * Alleen de kijk-pagina roept dit aan; de editor en zijn voorvertoning meten
 * niets. Zonder bibliotheek, cookies of opslag op het apparaat: elk bezoek
 * krijgt een willekeurig nummer dat nergens bewaard wordt, en de events gaan
 * zonder persoonsprofiel naar PostHog. Daarvoor is geen cookietoestemming
 * nodig.
 *
 * Een tijdlijn is één pagina per bezoek. De gebruikelijke 'sessieduur' meet
 * pas iets bij een volgende pagina en blijft dan op nul; en een melding bij
 * het wegklikken komt vaak niet aan, zeker niet in de app. Daarom mijlpalen,
 * verstuurd terwijl de tijdlijn nog open staat.
 *
 * Elk bezoek is in PostHog één `distinct_id`; een trechter weergave → 15 s →
 * 1 min werkt daardoor per bezoek. Hooguit drie events per bezoek.
 *
 * Alleen echte kijktijd telt: het tabblad is zichtbaar én de tijdlijn staat in
 * beeld. Dat tweede doet ertoe als hij als iframe midden in een artikel staat;
 * dan telt de tijd waarin de lezer nog boven de tijdlijn leest niet mee. Om
 * dezelfde reden telt de weergave pas als de tijdlijn voor het eerst in beeld
 * komt, niet al als de pagina laadt.
 */

interface Opties {
  /** De naam van de tijdlijn, zoals in de editor; zo is hij in PostHog te vinden. */
  naam: string
  /** Het element waarin de tijdlijn staat, om te zien of hij in beeld is. */
  element: Element
  /** Extra kenmerken voor elk event, zoals de vorm. */
  kenmerken?: Record<string, string | number>
}

/** Een sleutel die nog de voorbeeldwaarde is, of leeg, telt niet. */
export function isEchteSleutel(sleutel: string): boolean {
  return /^phc_[A-Za-z0-9]{10,}$/.test(sleutel.trim()) && !/HIER/i.test(sleutel)
}

export function startMeting({ naam, element, kenmerken = {} }: Opties): void {
  if (!isEchteSleutel(POSTHOG_KEY)) return
  // Een bestand dat iemand op zijn eigen computer opent om het te bekijken,
  // is geen weergave.
  if (location.protocol !== 'https:' && location.protocol !== 'http:') return

  const weergaveId = 'w-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
  const pad = location.pathname.split('/').pop() || location.pathname
  let bestand = pad
  try {
    bestand = decodeURIComponent(pad)
  } catch {
    // Een vreemd gecodeerd adres: dan de naam zoals hij is.
  }

  const stuur = (event: string, extra: Record<string, string | number> = {}) => {
    const lichaam = JSON.stringify({
      api_key: POSTHOG_KEY,
      event,
      distinct_id: weergaveId,
      properties: {
        tijdlijn: naam || bestand,
        bestand,
        ...kenmerken,
        ...extra,
        $current_url: location.href,
        $host: location.host,
        $pathname: location.pathname,
        $referrer: document.referrer || '$direct',
        $process_person_profile: false,
      },
      timestamp: new Date().toISOString(),
    })
    try {
      // Zoals de capture-documentatie van PostHog het voorschrijft. Geen
      // keepalive: alles gaat weg terwijl de tijdlijn nog open staat, en
      // keepalive met een CORS-voorcontrole werkt niet in elke browser.
      void fetch(`${POSTHOG_HOST.replace(/\/$/, '')}/i/v0/e/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: lichaam,
        credentials: 'omit',
      }).catch(() => {})
    } catch {
      // Meten mag de tijdlijn nooit hinderen.
    }
  }

  // In beeld: minstens de helft van de tijdlijn zichtbaar in het venster —
  // ook als hij in een iframe staat, want de waarnemer rekent dan met het
  // venster van de hele pagina. Zonder waarnemer (heel oude browser) telt
  // hij als in beeld.
  let inBeeld = typeof IntersectionObserver === 'undefined'
  if (!inBeeld) {
    const waarnemer = new IntersectionObserver(
      ([regel]) => {
        inBeeld = regel.isIntersecting && regel.intersectionRatio >= 0.5
        tik()
      },
      { threshold: [0, 0.5, 1] },
    )
    waarnemer.observe(element)
  }

  let gezien = false
  let seconden = 0
  let volgende = 0
  let vorige = performance.now()
  let klok = 0

  const kijkt = () => document.visibilityState === 'visible' && inBeeld

  function tik() {
    const nu = performance.now()
    // Hooguit twee seconden per tik: een tabblad dat even sliep, of een
    // vertraagde klok, telt niet als kijken.
    const verstreken = Math.min(2000, nu - vorige)
    vorige = nu
    if (!kijkt()) return
    if (!gezien) {
      gezien = true
      stuur('$pageview')
      return
    }
    seconden += verstreken / 1000
    while (volgende < MOMENTEN.length && seconden >= MOMENTEN[volgende]) {
      stuur('tijdlijn_kijktijd', { seconden: MOMENTEN[volgende] })
      volgende++
    }
    if (volgende >= MOMENTEN.length) window.clearInterval(klok)
  }

  klok = window.setInterval(tik, 500)
  document.addEventListener('visibilitychange', () => {
    // Weer zichtbaar: de tijd waarin het tabblad weg was telt niet.
    vorige = performance.now()
    tik()
  })
  tik()
}
