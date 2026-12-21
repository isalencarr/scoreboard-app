import { Link } from 'react-router-dom'
import { useLiveGame } from '../../hooks/useLiveGame'
import '../../styles/ui.css'

/**
 * Atalho para o jogo que está rolando agora, em qualquer tela.
 *
 * Leva direto ao controle, e não à página do jogo: o dono não precisa do
 * token na URL, a tela de controle busca o dele sozinha.
 *
 * @param {{ hideForGameId?: string }} props
 */
export default function LiveGameBadge({ hideForGameId }) {
  const { game } = useLiveGame()

  if (!game || game.id === hideForGameId) return null

  return (
    <Link
      to={`/scoreboard/${game.id}/control`}
      className="ui-live"
      title={`${game.home_team_name} x ${game.away_team_name}`}
    >
      <span className="ui-live__dot" aria-hidden="true" />
      Ao vivo
    </Link>
  )
}
