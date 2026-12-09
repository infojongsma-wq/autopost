/**
 * De link achter de knop op een kaart.
 *
 * De redacteur typt of plakt een adres in een veld. In het document staat de
 * tekst zoals getypt — zou elke toetsaanslag meteen worden rechtgezet, dan
 * vecht het veld tegen wie aan het typen is. Pas bij het tonen wordt het adres
 * gelezen, en een adres dat niet deugt geeft geen knop.
 *
 * Alleen http en https komen er doorheen. Een bestand kan van alles bevatten,
 * en `javascript:` achter een knop zou op de site van de omroep draaien.
 */
export function leesLink(invoer: unknown): string | null {
  if (typeof invoer !== 'string') return null
  let tekst = invoer.trim()
  if (!tekst || tekst.length > 2000 || /\s/.test(tekst)) return null

  if (tekst.startsWith('//')) tekst = 'https:' + tekst
  else if (!/^[a-z][a-z0-9+.-]*:/i.test(tekst)) {
    // Zonder schema: 'rtvoost.nl/nieuws/…' is een adres, '/nieuws/…' niet —
    // dat zegt niet op welke site.
    if (tekst.startsWith('/') || tekst.startsWith('#') || tekst.startsWith('?')) return null
    tekst = 'https://' + tekst
  }

  let url: URL
  try {
    url = new URL(tekst)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  // 'https://hoi' is geen webadres dat iemand bedoelt; een echte host heeft
  // een punt.
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null
  return url.href
}

/** De tekst op de knop; leeg betekent de standaardtekst. */
export const STANDAARD_KNOPTEKST = 'Lees meer'

export function knopTekst(tekst: string): string {
  return tekst.trim() || STANDAARD_KNOPTEKST
}
