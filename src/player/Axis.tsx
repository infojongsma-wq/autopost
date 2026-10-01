import type { AxisPosition, Theme } from '../model/types'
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
  onJump: (index: number) => void
}

/** Boven dit aantal wordt het te druk om alle datums te tonen. */
const ALLE_LABELS_TOT = 12

export function Axis({
  labels,
  progress,
  position,
  theme,
  showProgress,
  showCounter,
  onJump,
}: Props) {
  if (position === 'hidden' || labels.length === 0) return null

  const horizontaal = position === 'top' || position === 'bottom'
  const actief = Math.round(progress)
  const alleLabels = labels.length <= ALLE_LABELS_TOT
  const extra = afgeleid(theme)
  // De gewone mix voor zachte tekst is voor deze kleine datums te vaag;
  // de as krijgt een eigen, hardere mengverhouding.
  const labelKleur = meng(theme.text, theme.background, 0.85)
  const fractie = labels.length > 1 ? progress / (labels.length - 1) : 0

  return (
    <nav
      className={`ax ax-${position}`}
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
            return (
              <li key={i} className={`ax-stop ${isActief ? 'is-active' : ''}`}>
                <button
                  type="button"
                  onClick={() => onJump(i)}
                  aria-current={isActief ? 'true' : undefined}
                  title={label}
                >
                  <span className="ax-hit" />
                  <span className="ax-dot" />
                  <span
                    className={`ax-label ${toonLabel ? '' : 'is-hidden'}`}
                    style={{ color: isActief ? theme.text : labelKleur }}
                  >
                    {label}
                  </span>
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
        {horizontaal && labels[actief] && (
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
