import { useToast } from '../../hooks/useToast'
import { describeActionError, scorePoints } from '../../hooks/useGameActions'
import Button from '../ui/Button'
import { reportError } from '../../lib/telemetry'

/**
 * Botões de pontuação.
 *
 * Não travam enquanto a chamada está no ar: a soma acontece no banco, dentro
 * de uma transação que trava a linha, então toque repetido conta toda vez em
 * vez de se perder. Travar o botão era justamente o que fazia o operador
 * tocar de novo achando que não pegou.
 *
 * @param {{
 *   gameId: string
 *   team: 'home' | 'away'
 *   controlToken: string | null
 * }} props
 */
export default function ScoreButtons({ gameId, team, controlToken }) {
  const { addToast } = useToast()
  const label = team === 'home' ? 'Casa' : 'Visitante'

  async function changeScore(points) {
    if (!controlToken) return

    try {
      await scorePoints(gameId, controlToken, team, points)
    } catch (err) {
      reportError(err, { action: 'score_points', gameId, team, points })
      addToast(
        describeActionError(
          err,
          'Erro ao atualizar o placar. Verifique a conexão.'
        )
      )
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
      <span className="text-center text-sm text-foreground-muted">{label}</span>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((points) => (
          <Button
            key={points}
            onClick={() => changeScore(points)}
            disabled={!controlToken}
            className="min-h-14 text-lg"
          >
            +{points}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((points) => (
          <Button
            key={points}
            variant="secondary"
            onClick={() => changeScore(-points)}
            disabled={!controlToken}
            className="min-h-14 text-lg"
          >
            -{points}
          </Button>
        ))}
      </div>
    </div>
  )
}
