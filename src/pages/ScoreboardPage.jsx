import { useParams } from 'react-router-dom'
import ScoreboardLayout from '../components/scoreboard/ScoreboardLayout'
import { useGame } from '../hooks/useGame'

export default function ScoreboardPage() {
  const { id } = useParams()
  const { game, loading, error, realtimeStatus } = useGame(id)

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background text-foreground">
        Carregando...
      </div>
    )
  }

  if (error || !game) {
    return (
      <div className="flex h-screen items-center justify-center bg-background text-danger">
        Jogo não encontrado.
      </div>
    )
  }

  return (
    <div className="relative">
      {game.status === 'finished' && (
        <div className="absolute inset-0 z-10 flex items-start justify-center pt-8">
          <span className="rounded bg-background/80 px-6 py-2 text-2xl font-bold text-foreground backdrop-blur-sm">
            JOGO FINALIZADO
          </span>
        </div>
      )}

      {/* Esta é a tela que fica na transmissão, sem ninguém olhando de perto:
          travar em silêncio é a pior falha possível, então a queda de conexão
          aparece — discreta, mas aparece. */}
      {realtimeStatus !== 'SUBSCRIBED' && (
        <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded bg-background/80 px-3 py-1.5 text-sm text-yellow-500 backdrop-blur-sm">
          <span className="h-2 w-2 animate-pulse rounded-full bg-yellow-500" />
          {realtimeStatus === 'CHANNEL_ERROR' || realtimeStatus === 'TIMED_OUT'
            ? 'Sem conexão — o placar pode estar desatualizado'
            : 'Conectando...'}
        </div>
      )}

      <ScoreboardLayout game={game} />
    </div>
  )
}
