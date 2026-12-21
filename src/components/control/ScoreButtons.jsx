import { useToast } from '../../hooks/useToast'
import { describeActionError, scorePoints } from '../../data/gameActions'
import ControlButton from './ControlButton'
import { reportError } from '../../lib/errors'

/**
 * Botões de pontuação de um time.
 *
 * Não travam enquanto a chamada está no ar: a soma acontece no banco, dentro
 * de uma transação que trava a linha, então toque repetido conta toda vez em
 * vez de se perder. Travar o botão era justamente o que fazia o operador
 * tocar de novo achando que não pegou.
 *
 * `+2` é a cesta mais comum, então é o botão cheio e mais alto. A ordem 1-2-3
 * fica como está para não brigar com o jeito de contar de quem opera. Tirar
 * ponto é discreto porque o caminho normal de corrigir é desfazer.
 *
 * @param {{
 *   gameId: string
 *   team: 'home' | 'away'
 *   controlToken: string | null
 *   teamName: string
 * }} props
 */
export default function ScoreButtons({ gameId, team, controlToken, teamName }) {
  const { addToast } = useToast()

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
    <>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2">
        {[1, 2, 3].map((points) => (
          <ControlButton
            key={points}
            variant={points === 2 ? 'filled' : 'tinted'}
            className={`ctl-score-btn ${points === 2 ? 'ctl-score-btn--key' : ''}`}
            style={{ flex: points === 2 ? '1.35 1 0' : '1 1 0' }}
            onClick={() => changeScore(points)}
            disabled={!controlToken}
            aria-label={`Somar ${points} para ${teamName}`}
          >
            +{points}
          </ControlButton>
        ))}
      </div>

      <div className="mt-1 flex">
        {[1, 2, 3].map((points) => (
          <ControlButton
            key={points}
            variant="plain"
            className="flex-1"
            style={{ padding: 0, fontSize: 15 }}
            onClick={() => changeScore(-points)}
            disabled={!controlToken}
            aria-label={`Tirar ${points} de ${teamName}`}
          >
            −{points}
          </ControlButton>
        ))}
      </div>
    </>
  )
}
