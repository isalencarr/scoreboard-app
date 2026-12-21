import { Minus, Plus } from 'lucide-react'
import { useToast } from '../../hooks/useToast'
import { addFouls, describeActionError } from '../../hooks/useGameActions'
import { bonusFoulLimit } from '../../lib/gameRules'
import { reportError } from '../../lib/telemetry'
import Button from '../ui/Button'

/**
 * @param {{
 *   gameId: string
 *   team: 'home' | 'away'
 *   controlToken: string | null
 *   currentFouls: number
 *   game: import('../../types/game').Game
 * }} props
 */
export default function FoulControls({
  gameId,
  team,
  controlToken,
  currentFouls,
  game,
}) {
  const { addToast } = useToast()
  const label = team === 'home' ? 'Faltas Casa' : 'Faltas Visitante'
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
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-col">
        <span className="text-sm text-foreground-muted">{label}</span>
        <span className="text-xs text-foreground-subtle">
          bônus a partir de {limit}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          onClick={() => changeFouls(-1)}
          disabled={!controlToken}
          className="min-h-12 min-w-12"
          aria-label="Remover falta"
        >
          <Minus size={20} />
        </Button>
        {inBonus && (
          <span className="rounded bg-danger/20 px-2 py-0.5 text-xs font-bold text-danger">
            BÔNUS
          </span>
        )}
        <span
          className={`min-w-[1.5ch] text-center text-xl font-bold ${
            inBonus ? 'text-danger' : ''
          }`}
        >
          {currentFouls}
        </span>
        <Button
          variant="ghost"
          onClick={() => changeFouls(1)}
          disabled={!controlToken}
          className="min-h-12 min-w-12"
          aria-label="Adicionar falta"
        >
          <Plus size={20} />
        </Button>
      </div>
    </div>
  )
}
