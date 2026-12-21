import { ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminShell from '../../components/admin/AdminShell'
import GameStatusBadge from '../../components/admin/GameStatusBadge'
import Button from '../../components/ui/Button'
import { formatScoreline } from '../../lib/gameEvents'
import { useMyGames } from '../../hooks/useMyGames'
import '../../styles/ui.css'

const FILTERS = [
  { key: 'all', label: 'Todos' },
  { key: 'live', label: 'Ao vivo' },
  { key: 'upcoming', label: 'Agendados' },
  { key: 'finished', label: 'Finalizados' },
]

export default function AdminGamesPage() {
  const { games, loading, error } = useMyGames()
  const [filter, setFilter] = useState('all')

  const counts = useMemo(
    () =>
      games.reduce(
        (acc, game) => ({ ...acc, [game.status]: (acc[game.status] ?? 0) + 1 }),
        { all: games.length }
      ),
    [games]
  )

  const visible = useMemo(
    () => (filter === 'all' ? games : games.filter((g) => g.status === filter)),
    [games, filter]
  )

  return (
    <AdminShell
      title="Meus jogos"
      subtitle="Controle o placar, acompanhe o histórico e transmita a tela pública."
      navAction={
        <Link to="/scoreboard/new" aria-label="Novo jogo">
          <Button icon variant="plain" aria-label="Novo jogo">
            <Plus size={22} />
          </Button>
        </Link>
      }
    >
      <div className="ui-segmented ui-segmented--compact mb-5" role="tablist" aria-label="Filtro">
        {FILTERS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}
            <span className="ui-tertiary ml-1 text-[13px]">
              {counts[key] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {loading && <p className="ui-secondary">Carregando...</p>}

      {error && (
        <p className="ui-danger-text">
          Erro ao carregar jogos: {error.message}
        </p>
      )}

      {!loading && !error && games.length === 0 && (
        <div className="ui-empty">
          <p className="ui-secondary">Você ainda não criou nenhum jogo.</p>
          <Link to="/scoreboard/new">
            <Button prominent>Criar o primeiro jogo</Button>
          </Link>
        </div>
      )}

      {!loading && !error && games.length > 0 && visible.length === 0 && (
        <p className="ui-secondary">Nenhum jogo nesse filtro.</p>
      )}

      {visible.length > 0 && (
        <div className="ui-group">
          {visible.map((game) => (
            <Link
              key={game.id}
              to={`/admin/games/${game.id}`}
              className="ui-row ui-row--link"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="ui-headline truncate">
                    {game.home_team_name} x {game.away_team_name}
                  </span>
                  <GameStatusBadge status={game.status} />
                </div>
                <p className="ui-footnote mt-0.5">
                  {game.status === 'finished' && game.finished_at
                    ? `Finalizado em ${new Date(game.finished_at).toLocaleString('pt-BR')}`
                    : `Criado em ${new Date(game.created_at).toLocaleString('pt-BR')}`}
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
