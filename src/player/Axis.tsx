import type { AsLabel, AxisPosition, Theme } from '../model/types'
import { afgeleid, meng } from '../model/palette'

interface Props {
  labels: string[]
  /** Doorlopende positie (3.4 = tussen kaart 3 en 4), zodat de as meebeweegt
   *  met de duw-overgang in plaats van te verspringen. */
  progress: number
  position: AxisPosition
  theme: Theme
  showProgress: boolean
  showCounter: boolean
  /** Wat bij de stippen staat: de datum, niets of het nummer. */
  label?: AsLabel
  onJump: (index: number) => void
}

/** Boven dit aantal wordt het te druk om alle datums te tonen. */
const ALLE_LABELS_TOT = 12
/** Nummers zijn kort; daar passen er meer van naast of onder elkaar. */
const ALLE_NUMMERS_TOT = 20

export function Axis({
  labels,
  progress,
  position,
  theme,
  showProgress,
  showCounter,
  label: soort = 'datum',
  onJump,
}: Props) {
  if (position === 'hidden' || labels.length === 0) return null

  const horizontaal = position === 'top' || position === 'bottom'
  const actief = Math.round(progress)
  const nummers = soort === 'nummer'
  const alleLabels = labels.length <= ALLE_LABELS_TOT
  const extra = afgeleid(theme)
  // De gewone mix voor zachte tekst is voor deze kleine datums te vaag;
  // de as krijgt een eigen, hardere mengverhouding.
  const labelKleur = meng(theme.text, theme.background, 0.85)
  const fractie = labels.length > 1 ? progress / (labels.length - 1) : 0

  return (
    <nav
      className={`ax ax-${position} ${nummers ? 'ax-nummers' : ''} ${soort === 'geen' ? 'ax-zonder' : ''}`}
      style={{ ['--ax-line' as string]: extra.axisLine, ['--ax-accent' as string]: theme.accent }}
      aria-label="Tijdlijn"
    >
      {showCounter && (
        <p className="ax-counter" style={{ color: extra.textMuted }}>
          <span style={{ color: theme.text }}>{Math.min(actief + 1, labels.length)}</span>
          {' / '}
          {labels.length}
        </p>
      )}

      <div className="ax-track">
        <div className="ax-line" />
        {showProgress && (
          <div
            className="ax-fill"
            style={
              horizontaal
                ? { width: `${fractie * 100}%` }
                : { height: `${fractie * 100}%` }
            }
          />
        )}

        <ol className="ax-stops">
          {labels.map((label, i) => {
            const isActief = i === actief
            const toonLabel = alleLabels || isActief || i === 0 || i === labels.length - 1
            // Nummers staan in de stip zelf; alleen de actieve valt op door
            // zijn kleur. Bij heel veel momenten krijgt alleen de actieve zijn
            // nummer, de rest blijft een stip.
            const toonNummer = nummers && (labels.length <= ALLE_NUMMERS_TOT || isActief)
            return (
              <li key={i} className={`ax-stop ${isActief ? 'is-active' : ''}`}>
                <button
                  type="button"
                  onClick={() => onJump(i)}
                  aria-current={isActief ? 'true' : undefined}
                  // Zonder zichtbare datum blijft die er wel voor schermlezers
                  // en bij aanwijzen: anders is een stip een stomme knop.
                  aria-label={soort === 'datum' ? undefined : `Moment ${i + 1}: ${label}`}
                  title={label}
                >
                  <span className="ax-hit" />
                  {nummers ? (
                    <span
                      className={`ax-dot ax-nummer ${toonNummer ? '' : 'is-klein'}`}
                      style={isActief ? { color: afgeleid(theme).onAccent } : { color: theme.text }}
                    >
                      {toonNummer ? i + 1 : ''}
                    </span>
                  ) : (
                    <span className="ax-dot" />
                  )}
                  {soort === 'datum' && (
                    <span
                      className={`ax-label ${toonLabel ? '' : 'is-hidden'}`}
                      style={{ color: isActief ? theme.text : labelKleur }}
                    >
                      {label}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ol>

        {/* Op een smal scherm passen de datums niet naast elkaar langs een
            horizontale as; dan verdwijnen de labels en reist dit chipje mee
            met het actieve moment. Alleen zichtbaar via de containerregels
            in de opmaak. De klem houdt hem binnen de band, ook bij de
            eerste en de laatste stop. */}
        {horizontaal && soort === 'datum' && labels[actief] && (
          <span
            className="ax-chipdatum"
            aria-hidden="true"
            style={{
              left: `clamp(56px, ${labels.length > 1 ? (actief / (labels.length - 1)) * 100 : 50}%, calc(100% - 56px))`,
            }}
          >
            {labels[actief]}
          </span>
        )}
      </div>
    </nav>
  )
}
