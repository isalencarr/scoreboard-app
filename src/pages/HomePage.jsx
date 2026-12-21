import { Link } from 'react-router-dom'
import UserMenu from '../components/auth/UserMenu'
import Button from '../components/ui/Button'
import { useAuth } from '../hooks/useAuth'
import '../styles/ui.css'

export default function HomePage() {
  const { session, initializing } = useAuth()

  return (
    <div className="ui-root flex min-h-dvh flex-col bg-background text-foreground">
      <header className="ui-nav">
        <div className="ui-nav__inner mx-auto w-full max-w-2xl justify-end">
          <UserMenu />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 p-6">
        <div className="text-center">
          <h1 className="ui-large-title">Scoreboard</h1>
          <p className="ui-body mt-3 ui-secondary">
            Crie um jogo, controle o placar em tempo real e transmita para o
            público.
          </p>
        </div>

        {!initializing && (
          <div className="flex flex-col gap-3">
            {session ? (
              <>
                <Link to="/admin">
                  <Button prominent className="w-full">
                    Meus jogos
                  </Button>
                </Link>
                <Link to="/scoreboard/new">
                  <Button variant="gray" prominent className="w-full">
                    Novo jogo
                  </Button>
                </Link>
              </>
            ) : (
              <Link to="/login">
                <Button prominent className="w-full">
                  Entrar para começar
                </Button>
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
