import { Minus, Plus } from 'lucide-react'
import { useToast } from '../../hooks/useToast'
import { addFouls, describeActionError } from '../../data/gameActions'
import { bonusFoulLimit } from '../../lib/gameRules'
import { reportError } from '../../lib/errors'

/**
 * @param {{
 *   gameId: string
 *   team: 'home' | 'away'
 *   controlToken: string | null
 *   currentFouls: number
 *   game: import('../../types/game').Game
 *   teamName: string
 * }} props
 */
export default function FoulControls({
  gameId,
  team,
  controlToken,
  currentFouls,
  game,
  teamName,
}) {
  const { addToast } = useToast()
  const limit = bonusFoulLimit(game)
  const inBonus = currentFouls >= limit

  async function changeFouls(delta) {
    if (!controlToken) return

    try {
      await addFouls(gameId, controlToken, team, delta)
    } catch (err) {
      reportError(err, { action: 'add_fouls', gameId, team, delta })
      addToast(
        describeActionError(
          err,
          'Erro ao atualizar as faltas. Verifique a conexão.'
        )
      )
    }
  }

  return (
    <div className="mt-2">
      {/* Altura fixa no cabeçalho: sem ela, o selo de bônus em um dos times
          empurra a linha e desalinha as duas colunas. */}
      <div className="mb-1 flex min-h-6 items-center gap-2">
        <span className="ctl-footnote">Faltas</span>
        {inBonus && <span className="ctl-badge">BÔNUS</span>}
      </div>
      <div className="flex items-center gap-2">
        <div className="ctl-stepper flex-1">
          <button
            onClick={() => changeFouls(-1)}
            disabled={!controlToken || currentFouls <= 0}
            aria-label={`Remover falta de ${teamName}`}
          >
            <Minus size={18} />
          </button>
          <button
            onClick={() => changeFouls(1)}
            disabled={!controlToken}
            aria-label={`Marcar falta de ${teamName}`}
          >
            <Plus size={18} />
          </button>
        </div>
        {/* O limite fica junto do número em vez de virar uma legenda por
            coluna: a mesma frase repetida dos dois lados só ocupava altura. */}
        <span
          className="text-[22px] font-semibold tabular-nums"
          style={inBonus ? { color: 'var(--ctl-danger)' } : undefined}
        >
          {currentFouls}
          <span className="ctl-footnote">/{limit}</span>
        </span>
      </div>
    </div>
  )
}
