import {
  Copy,
  ExternalLink,
  QrCode,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AdminShell from '../../components/admin/AdminShell'
import GameStatusBadge from '../../components/admin/GameStatusBadge'
import ControlQRModal from '../../components/control/ControlQRModal'
import Button from '../../components/ui/Button'
import Sheet from '../../components/ui/Sheet'
import { useGame } from '../../hooks/useGame'
import { useGameClock } from '../../hooks/useGameClock'
import { useGameEvents } from '../../hooks/useGameEvents'
import {
  describeActionError,
  fetchGameControlToken,
  rotateControlToken,
} from '../../data/gameActions'
import { useToast } from '../../hooks/useToast'
import { formatClock } from '../../lib/clock'
import { reportError } from '../../lib/errors'
import '../../styles/ui.css'
import {
  describeGameEvent,
  formatEventTime,
  formatPeriodLabel,
  groupEventsByDay,
} from '../../lib/gameEvents'

export default function AdminGamePage() {
  const { id } = useParams()
  const { addToast } = useToast()
  const { game, isOwner, loading, error } = useGame(id)
  const {
    events,
    loading: eventsLoading,
    error: eventsError,
  } = useGameEvents(id)

  const [controlToken, setControlToken] = useState(null)
  const [showQRModal, setShowQRModal] = useState(false)
  const [showRotateModal, setShowRotateModal] = useState(false)
  const [rotating, setRotating] = useState(false)


  useEffect(() => {
    if (!isOwner || !id) return

    let isCancelled = false

    fetchGameControlToken(id)
      .then((token) => {
        if (!isCancelled) setControlToken(token)
      })
      .catch((err) => {
        reportError(err, { action: 'fetch_control_token', gameId: id })
      })

    return () => {
      isCancelled = true
    }
  }, [isOwner, id])

  const clockSeconds = useGameClock({
    seconds: game?.clock_seconds ?? 0,
    running: game?.clock_running ?? false,
    updatedAt: game?.clock_updated_at,
  })

  const controlPath = controlToken
    ? `/scoreboard/${id}/control?token=${controlToken}`
    : `/scoreboard/${id}/control`
  const controlUrl =
    typeof window === 'undefined'
      ? ''
      : `${window.location.origin}${controlPath}`

  // O QR code circula em grupo de time e antes não havia como revogar.
  async function handleRotateToken() {
    setRotating(true)
    try {
      setControlToken(await rotateControlToken(id))
      setShowRotateModal(false)
      addToast('Novo link gerado. O anterior deixou de funcionar.', 'success')
    } catch (err) {
      reportError(err, { action: 'rotate_control_token', gameId: id })
      addToast(describeActionError(err, 'Não foi possível gerar um novo link.'))
    } finally {
      setRotating(false)
    }
  }

  async function handleCopyControlUrl() {
    try {
      await navigator.clipboard.writeText(controlUrl)
      addToast('Link de controle copiado.', 'success')
    } catch {
      addToast('Não foi possível copiar o link.')
    }
  }

  if (loading) {
    return (
      <AdminShell title="Carregando..." backTo="/admin" backLabel="Meus jogos">
        <p className="ui-secondary">Carregando jogo...</p>
      </AdminShell>
    )
  }

  if (error || !game) {
    return (
      <AdminShell
        title="Jogo não encontrado"
        backTo="/admin"
        backLabel="Meus jogos"
      >
        <p className="ui-danger-text">
          {error ? error.message : 'Este jogo não existe.'}
        </p>
      </AdminShell>
    )
  }

  if (!isOwner) {
    return (
      <AdminShell title="Sem acesso" backTo="/admin" backLabel="Meus jogos">
        <p className="ui-secondary">
          Este jogo pertence a outra conta. Você pode ver o{' '}
          <Link to={`/scoreboard/${game.id}`} className="ui-link">
            placar público
          </Link>
          , mas não administrá-lo.
        </p>
      </AdminShell>
    )
  }

  const eventGroups = groupEventsByDay(events)

  return (
    <AdminShell
      title={`${game.home_team_name} x ${game.away_team_name}`}
      subtitle={
        game.status === 'finished' && game.finished_at
          ? `Finalizado em ${new Date(game.finished_at).toLocaleString('pt-BR')}`
          : `Criado em ${new Date(game.created_at).toLocaleString('pt-BR')}`
      }
      backTo="/admin"
      backLabel="Meus jogos"
      actions={<GameStatusBadge status={game.status} />}
      liveBadgeHideFor={game.id}
    >
      {/* Estado atual, atualizado em tempo real */}
      <section className="ui-group mb-5 p-5">
        <div className="flex items-center justify-center gap-5 text-center">
          <div className="min-w-0 flex-1">
            <p className="ui-footnote truncate">{game.home_team_name}</p>
            <p className="ui-large-title tabular-nums">{game.home_score}</p>
            <p className="ui-footnote">{game.home_fouls} faltas</p>
          </div>

          <div className="shrink-0">
            <p className="ui-footnote">{formatPeriodLabel(game)}</p>
            <p className="ui-title tabular-nums">{formatClock(clockSeconds)}</p>
            <p className="ui-footnote">
              {game.clock_running ? 'rodando' : 'parado'}
            </p>
          </div>

          <div className="min-w-0 flex-1">
            <p className="ui-footnote truncate">{game.away_team_name}</p>
            <p className="ui-large-title tabular-nums">{game.away_score}</p>
            <p className="ui-footnote">{game.away_fouls} faltas</p>
          </div>
        </div>
      </section>

      {/* Ações sobre o jogo */}
      <Link to={controlPath} className="mb-5 block">
        <Button prominent className="w-full gap-2">
          <SlidersHorizontal size={18} />
          Abrir controle
        </Button>
      </Link>

      {/* As ações de link viram uma lista: são cinco, e cinco botões soltos
          numa linha viram uma parede sem hierarquia no celular. */}
      <p className="ui-footnote mb-2 ml-1">Compartilhar</p>
      <section className="ui-group mb-6">
        <Link
          to={`/scoreboard/${game.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="ui-row ui-row--link"
        >
          <span className="ui-body">Placar público</span>
          <ExternalLink className="ui-tertiary" size={18} />
        </Link>

        <button
          type="button"
          onClick={handleCopyControlUrl}
          disabled={!controlToken}
          className="ui-row ui-row--link w-full disabled:opacity-40"
        >
          <span className="ui-body">Copiar link de controle</span>
          <Copy className="ui-tertiary" size={18} />
        </button>

        <button
          type="button"
          onClick={() => setShowQRModal(true)}
          disabled={!controlToken}
          className="ui-row ui-row--link w-full disabled:opacity-40"
        >
          <span className="ui-body">QR do controle</span>
          <QrCode className="ui-tertiary" size={18} />
        </button>

        <button
          type="button"
          onClick={() => setShowRotateModal(true)}
          disabled={!controlToken}
          className="ui-row ui-row--link w-full disabled:opacity-40"
        >
          <span className="ui-body ui-danger-text">Gerar novo link</span>
          <RefreshCw className="ui-tertiary" size={18} />
        </button>
      </section>

      {/* Histórico do jogo */}
      <section>
        <h2 className="ui-title mb-3">
          Histórico
          {!eventsLoading && events.length > 0 && (
            <span className="ui-footnote ml-2">
              {events.length} {events.length === 1 ? 'evento' : 'eventos'}
            </span>
          )}
        </h2>

        {eventsLoading && <p className="ui-secondary">Carregando histórico...</p>}

        {eventsError && (
          <p className="ui-danger-text">
            Erro ao carregar histórico: {eventsError.message}
          </p>
        )}

        {!eventsLoading && !eventsError && events.length === 0 && (
          <div className="ui-empty">
            <p className="ui-secondary">
              Nenhum evento registrado ainda. As ações do controle aparecem
              aqui.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-5">
          {eventGroups.map((group) => (
            <div key={group.day}>
              <p className="ui-footnote mb-2 ml-1">{group.day}</p>
              <ol className="ui-group">
                {group.events.map((event) => (
                  <li key={event.id} className="ui-row">
                    <span className="ui-body">
                      {describeGameEvent(event, game)}
                    </span>
                    <time
                      dateTime={event.created_at}
                      className="ui-footnote shrink-0 tabular-nums"
                    >
                      {formatEventTime(event.created_at)}
                    </time>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <ControlQRModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        url={controlUrl}
      />

      <Sheet
        isOpen={showRotateModal}
        onClose={() => setShowRotateModal(false)}
        title="Novo link"
        closeLabel="Cancelar"
      >
        <p className="ui-footnote mb-5">
          O link e o QR code atuais deixam de funcionar na hora. Quem estiver
          operando o placar precisa receber o link novo para continuar.
        </p>
        <Button
          variant="destructive"
          prominent
          className="w-full"
          onClick={handleRotateToken}
          loading={rotating}
          style={{ background: 'var(--ui-fill)' }}
        >
          Gerar novo link de controle
        </Button>
      </Sheet>
    </AdminShell>
  )
}
