import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import ClockAdjust from './ClockAdjust'
import Sheet from '../ui/Sheet'
import TeamColorControls from './TeamColorControls'

/**
 * As ações que não são do minuto a minuto do jogo.
 *
 * Ajustar o relógio, trocar cor de time e finalizar acontecem poucas vezes por
 * jogo; deixá-las na tela principal competiria por espaço com pontuar, que
 * acontece o tempo todo.
 *
 * @param {{
 *   isOpen: boolean
 *   onClose: () => void
 *   game: import('../../types/game').Game
 *   controlToken: string | null
 *   onFinish: () => void
 * }} props
 */
export default function ControlMoreSheet({
  isOpen,
  onClose,
  game,
  controlToken,
  onFinish,
}) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Mais">
      <p className="ui-footnote mb-2 ml-1">Cronômetro</p>
      <div className="ui-group mb-5 p-3">
        <ClockAdjust
          key={game.clock_seconds}
          gameId={game.id}
          controlToken={controlToken}
          game={game}
        />
        {game.clock_running && (
          <p className="ui-footnote mt-2">
            Pause o cronômetro para ajustar o tempo.
          </p>
        )}
      </div>

      <p className="ui-footnote mb-2 ml-1">Times</p>
      <div className="ui-group mb-5 flex flex-col gap-5 p-4">
        {['home', 'away'].map((team) => (
          <TeamColorControls
            key={team}
            gameId={game.id}
            team={team}
            controlToken={controlToken}
            game={game}
          />
        ))}
      </div>

      <p className="ui-footnote mb-2 ml-1">Jogo</p>
      <div className="ui-group mb-5">
        <Link
          to={`/scoreboard/${game.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="ui-row ui-body"
          style={{ color: 'var(--ui-tint)' }}
        >
          Abrir placar público
          <ExternalLink size={17} />
        </Link>
        <button
          onClick={onFinish}
          disabled={!controlToken}
          className="ui-btn ui-btn--destructive w-full"
          style={{ minHeight: 50, borderRadius: 0 }}
        >
          Finalizar jogo
        </button>
      </div>
    </Sheet>
  )
}
