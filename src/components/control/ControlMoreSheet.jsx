import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import ClockAdjust from './ClockAdjust'
import ControlSheet from './ControlSheet'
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
    <ControlSheet isOpen={isOpen} onClose={onClose} title="Mais">
      <p className="ctl-footnote mb-2 ml-1">Cronômetro</p>
      <div className="ctl-group mb-5 p-3">
        <ClockAdjust
          key={game.clock_seconds}
          gameId={game.id}
          controlToken={controlToken}
          game={game}
        />
        {game.clock_running && (
          <p className="ctl-footnote mt-2">
            Pause o cronômetro para ajustar o tempo.
          </p>
        )}
      </div>

      <p className="ctl-footnote mb-2 ml-1">Times</p>
      <div className="ctl-group mb-5 flex flex-col gap-5 p-4">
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

      <p className="ctl-footnote mb-2 ml-1">Jogo</p>
      <div className="ctl-group mb-5">
        <Link
          to={`/scoreboard/${game.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="ctl-row ctl-body"
          style={{ color: 'var(--ctl-tint)' }}
        >
          Abrir placar público
          <ExternalLink size={17} />
        </Link>
        <button
          onClick={onFinish}
          disabled={!controlToken}
          className="ctl-btn ctl-btn--destructive w-full"
          style={{ minHeight: 50, borderRadius: 0 }}
        >
          Finalizar jogo
        </button>
      </div>
    </ControlSheet>
  )
}
