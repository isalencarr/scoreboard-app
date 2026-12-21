import { Link } from 'react-router-dom'
import MiniScoreboard from '../components/home/MiniScoreboard'
import ScoreboardPreview from '../components/home/ScoreboardPreview'
import UserMenu from '../components/auth/UserMenu'
import Button from '../components/ui/Button'
import { useAuth } from '../hooks/useAuth'
import { useGameClock } from '../hooks/useGameClock'
import { useLiveGame } from '../hooks/useLiveGame'
import { formatPeriodLabel } from '../lib/gameEvents'
import '../styles/ui.css'

/**
 * A home deixou de se apresentar e passou a levar para o jogo.
 *
 * Quem já entrou não precisa ler o que o produto faz: se existe jogo ao
 * vivo, ele é o herói da tela e um toque abre o controle. Quem ainda não
 * entrou vê um placar correndo, que explica o produto melhor que a frase
 * que estava aqui antes.
 */
export default function HomePage() {
  const { session, initializing } = useAuth()
  const { game } = useLiveGame()

  const seconds = useGameClock({
    seconds: game?.clock_seconds ?? 0,
    running: game?.clock_running ?? false,
    updatedAt: game?.clock_updated_at,
  })

  return (
    <div className="ui-root flex min-h-dvh flex-col bg-background text-foreground">
      <header className="ui-nav">
        <div className="ui-nav__inner mx-auto w-full max-w-md">
          {/* Para o visitante o nome já é o herói da tela; repeti-lo aqui
              só gastaria a barra. */}
          {session && (
            <span className="bowlby-one text-[17px] uppercase">Scoreboard</span>
          )}
          <div className="ml-auto">
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-4">
        {initializing && null}

        {!initializing && !session && (
          <>
            <div className="text-center">
              <h1 className="bowlby-one text-4xl uppercase">Scoreboard</h1>
              <p className="ui-footnote mt-2">
                O placar da quadra no telão, controlado pelo celular.
              </p>
            </div>

            <ScoreboardPreview />

            <Link to="/login">
              <Button prominent className="w-full">
                Entrar para começar
              </Button>
            </Link>
          </>
        )}

        {!initializing && session && game && (
          <>
            <div className="ui-group px-5 py-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="ui-live">
                  <span className="ui-live__dot" aria-hidden="true" />
                  Ao vivo
                </span>
                <span className="ui-footnote">{formatPeriodLabel(game)}</span>
              </div>

              <MiniScoreboard
                home={{
                  name: game.home_team_name,
                  color: game.home_team_color,
                  score: game.home_score,
                }}
                away={{
                  name: game.away_team_name,
                  color: game.away_team_color,
                  score: game.away_score,
                }}
                clockLabel={game.clock_running ? 'rodando' : 'parado'}
                seconds={seconds}
              />
            </div>

            {/* Sem token na URL: a tela de controle busca o do dono. */}
            <Link to={`/scoreboard/${game.id}/control`}>
              <Button prominent className="w-full">
                Abrir controle
              </Button>
            </Link>

            <Link to="/admin" className="ui-link text-center">
              Meus jogos
            </Link>
          </>
        )}

        {!initializing && session && !game && (
          <div className="flex flex-col gap-3">
            <Link to="/scoreboard/new">
              <Button prominent className="w-full">
                Novo jogo
              </Button>
            </Link>
            <Link to="/admin">
              <Button variant="gray" prominent className="w-full">
                Meus jogos
              </Button>
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}
