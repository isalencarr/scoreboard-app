import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import AdminShell from '../components/admin/AdminShell'
import { formatScoreline } from '../lib/gameEvents'
import { useMyGames } from '../hooks/useMyGames'
import '../styles/ui.css'

export default function HistoryPage() {
  const { games, loading, error } = useMyGames({ finishedOnly: true })

  return (
    <AdminShell
      title="Histórico"
      subtitle="Seus jogos finalizados, do mais recente para o mais antigo."
      backTo="/admin"
      backLabel="Meus jogos"
    >
      {loading && <p className="ui-secondary">Carregando...</p>}

      {error && (
        <p className="ui-danger-text">
          Erro ao carregar histórico: {error.message}
        </p>
      )}

      {!loading && !error && games.length === 0 && (
        <div className="ui-empty">
          <p className="ui-secondary">Nenhum jogo finalizado ainda.</p>
        </div>
      )}

      {games.length > 0 && (
        <div className="ui-group">
          {games.map((game) => (
            <Link
              key={game.id}
              to={`/admin/games/${game.id}`}
              className="ui-row ui-row--link"
            >
              <div className="min-w-0 flex-1">
                <span className="ui-headline block truncate">
                  {game.home_team_name} x {game.away_team_name}
                </span>
                <p className="ui-footnote mt-0.5">
                  {game.finished_at
                    ? new Date(game.finished_at).toLocaleString('pt-BR')
                    : '-'}
                </p>
              </div>
              <span className="ui-headline shrink-0 tabular-nums">
                {formatScoreline(game)}
              </span>
              <ChevronRight className="ui-tertiary shrink-0" size={18} />
            </Link>
          ))}
        </div>
      )}
    </AdminShell>
  )
}
