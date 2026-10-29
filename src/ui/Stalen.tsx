import type { Swatch } from '../model/palette'

/**
 * Een rij kleurstalen. Met `volgLabel` krijgt de rij er een eerste knop bij
 * die de kleur weer loslaat, zodat 'geen eigen keuze' een echte keuze blijft
 * en niet iets dat je alleen bereikt door de kaart opnieuw te maken.
 */
export function Stalen({
  kleuren,
  waarde,
  onKies,
  volgLabel,
}: {
  kleuren: Swatch[]
  waarde: string | null
  onKies: (hex: string | null) => void
  volgLabel?: string
}) {
  const gelijk = (hex: string) => waarde !== null && hex.toLowerCase() === waarde.toLowerCase()
  return (
    <div className="stalen">
      {volgLabel && (
        <button
          type="button"
          className={`staal is-thema ${waarde === null ? 'is-on' : ''}`}
          onClick={() => onKies(null)}
          title={volgLabel}
          aria-label={volgLabel}
          aria-pressed={waarde === null}
        />
      )}
      {kleuren.map((k) => (
        <button
          key={k.hex}
          type="button"
          className={`staal ${gelijk(k.hex) ? 'is-on' : ''}`}
          style={{ background: k.hex }}
          onClick={() => onKies(k.hex)}
          title={`${k.naam} · ${k.hex}`}
          aria-label={k.naam}
          aria-pressed={gelijk(k.hex)}
        />
      ))}
    </div>
  )
}
