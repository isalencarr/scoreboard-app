import { QrCode } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import ClockControls from '../components/control/ClockControls'
import ControlClock from '../components/control/ControlClock'
import ControlMoreSheet from '../components/control/ControlMoreSheet'
import ControlQRModal from '../components/control/ControlQRModal'
import FinishGameModal from '../components/control/FinishGameModal'
import FoulControls from '../components/control/FoulControls'
import PeriodControls from '../components/control/PeriodControls'
import ScoreButtons from '../components/control/ScoreButtons'
import UndoButton from '../components/control/UndoButton'
import { useToast } from '../hooks/useToast'
import { useGame } from '../hooks/useGame'
import { reportError } from '../lib/errors'
import { fetchGameControlToken, finishGame } from '../data/gameActions'
import '../styles/controls.css'

/**
 * Tela de controle do placar.
 *
 * Desenhada para celular em pé, segurado com uma mão à beira da quadra: a
 * pontuação ocupa a altura livre, desfazer e o cronômetro ficam na barra de
 * baixo, ao alcance do polegar, e o que acontece poucas vezes por jogo foi
 * para a folha "Mais". A linguagem visual vem da HIG da Apple e vive em
 * `src/styles/controls.css`, no escopo `.controls-ui`.
 */
export default function ControlPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [showQRModal, setShowQRModal] = useState(false)
  const [showMoreSheet, setShowMoreSheet] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [ownerToken, setOwnerToken] = useState(null)
  const { addToast } = useToast()

  const { game, isOwner, loading, error, realtimeStatus } = useGame(id)

  const urlToken = searchParams.get('token')

  // O dono chega pela área administrativa sem token na URL: busca o dele.
  useEffect(() => {
    if (urlToken || !isOwner || !id) return

    let isCancelled = false

    fetchGameControlToken(id)
      .then((value) => {
        if (!isCancelled) setOwnerToken(value)
      })
      .catch((err) => {
        reportError(err, { action: 'fetch_control_token', gameId: id })
      })

    return () => {
      isCancelled = true
    }
  }, [urlToken, isOwner, id])

  const token = urlToken ?? ownerToken
  const controlUrl =
    typeof window === 'undefined'
      ? ''
      : token
        ? `${window.location.origin}/scoreboard/${id}/control?token=${token}`
        : window.location.href

  async function handleFinishGame() {
    if (!token || !id) return
    setFinishing(true)
    try {
      await finishGame(id, token)
      setShowFinishModal(false)
      // O operador pode não ter conta, então o destino é o placar público.
      window.location.href = `/scoreboard/${id}`
    } catch (err) {
      reportError(err, { action: 'finish_game', gameId: id })
      addToast('Erro ao finalizar jogo. Verifique o token de controle.')
    } finally {
      setFinishing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-foreground-muted">
        Carregando...
      </div>
    )
  }

  if (error || !game) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-danger">
        Jogo não encontrado.
      </div>
    )
  }

  return (
    <div className="controls-ui flex h-dvh flex-col bg-background text-foreground">
      <header className="ctl-bar ctl-bar--top sticky top-0 z-10">
        <div className="mx-auto flex w-full max-w-lg items-center gap-2 px-4 py-2">
          <h1 className="ctl-title">Controle</h1>
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={() => setShowQRModal(true)}
              className="ctl-btn ctl-btn--plain ctl-btn--icon"
              aria-label="QR code para controle no celular"
            >
              <QrCode size={20} />
            </button>
            <button
              onClick={() => setShowMoreSheet(true)}
              className="ctl-btn ctl-btn--plain"
              style={{ fontWeight: 600, paddingRight: 0 }}
            >
              Mais
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full min-h-0 max-w-lg flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        {!token && !isOwner && (
          <p className="ctl-badge w-full justify-center" role="status">
            Modo visualização — token não encontrado
          </p>
        )}
        {realtimeStatus !== 'SUBSCRIBED' && (
          <p className="ctl-badge ctl-badge--muted w-full justify-center" role="status">
            {realtimeStatus === 'CHANNEL_ERROR'
              ? 'Erro de conexão em tempo real'
              : 'Conectando...'}
          </p>
        )}

        {/* Período e tempo: leitura do estado mais o passo de período. */}
        <div className="ctl-group">
          <div className="ctl-row">
            <PeriodControls
              gameId={game.id}
              controlToken={token}
              game={game}
            />
            <span className="ctl-title ml-auto text-[32px] leading-none">
              <ControlClock
                seconds={game.clock_seconds}
                running={game.clock_running}
                updatedAt={game.clock_updated_at}
              />
            </span>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
          {['home', 'away'].map((team) => {
            const name =
              team === 'home' ? game.home_team_name : game.away_team_name
            const score = team === 'home' ? game.home_score : game.away_score
            const fouls = team === 'home' ? game.home_fouls : game.away_fouls
            const color =
              team === 'home' ? game.home_team_color : game.away_team_color

            return (
              <section key={team} className="ctl-group flex flex-col p-2.5">
                <div className="mb-2 flex items-center gap-2">
                  {/* Barra, e não um ponto: com a tinta azul, um ponto azul ao
                      lado do nome se confunde com os controles. */}
                  <span
                    className="h-9 w-1 shrink-0 rounded-full"
                    style={{ background: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="ctl-footnote truncate">{name}</p>
                    <p className="ctl-score">{score}</p>
                  </div>
                </div>

                <ScoreButtons
                  gameId={game.id}
                  team={team}
                  controlToken={token}
                  teamName={name}
                />

                <FoulControls
                  gameId={game.id}
                  team={team}
                  controlToken={token}
                  currentFouls={fouls}
                  game={game}
                  teamName={name}
                />
              </section>
            )
          })}
        </div>
      </main>

      <footer className="ctl-bar ctl-bar--bottom">
        <div
          className="mx-auto flex w-full max-w-lg items-center gap-3 px-4 py-2"
          style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
        >
          <UndoButton gameId={game.id} controlToken={token} />
          <ClockControls
            gameId={game.id}
            controlToken={token}
            game={game}
          />
        </div>
      </footer>

      <ControlMoreSheet
        isOpen={showMoreSheet}
        onClose={() => setShowMoreSheet(false)}
        game={game}
        controlToken={token}
        onFinish={() => {
          setShowMoreSheet(false)
          setShowFinishModal(true)
        }}
      />

      <FinishGameModal
        isOpen={showFinishModal}
        onClose={() => setShowFinishModal(false)}
        onConfirm={handleFinishGame}
        loading={finishing}
      />

      <ControlQRModal
        isOpen={showQRModal}
        onClose={() => setShowQRModal(false)}
        url={controlUrl}
      />
    </div>
  )
}
