import { Pause, Play, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { controlClock, describeActionError } from '../../data/gameActions'
import ControlButton from './ControlButton'
import { reportError } from '../../lib/errors'

/**
 * Iniciar, pausar e zerar o cronômetro.
 *
 * Iniciar e pausar viraram um botão só, grande, na barra de baixo: são a ação
 * mais repetida do jogo e nunca estão disponíveis ao mesmo tempo, então dois
 * botões lado a lado gastavam metade do alvo com o que estava desabilitado.
 *
 * O tempo restante ao pausar é calculado no banco, a partir do `now()` do
 * servidor — antes vinha do relógio do aparelho de quem operava, então
 * celular atrasado deixava a mesa e a tela da transmissão em tempos
 * diferentes.
 *
 * @param {{
 *   gameId: string
 *   controlToken: string | null
 *   game: import('../../types/game').Game
 * }} props
 */
export default function ClockControls({ gameId, controlToken, game }) {
  const [busy, setBusy] = useState(false)
  const { addToast } = useToast()
  const disabled = !controlToken || busy

  async function run(action, fallback) {
    if (!controlToken || busy) return
    setBusy(true)
    try {
      await controlClock(action, gameId, controlToken)
    } catch (err) {
      reportError(err, { action: `${action}_clock`, gameId })
      addToast(describeActionError(err, fallback))
    } finally {
      setBusy(false)
    }
  }

  const running = game.clock_running

  return (
    <>
      <ControlButton
        variant={running ? 'tinted' : 'filled'}
        prominent
        className="flex-1"
        disabled={disabled}
        loading={busy}
        onClick={() =>
          run(
            running ? 'stop' : 'start',
            running
              ? 'Erro ao pausar o cronômetro.'
              : 'Erro ao iniciar o cronômetro.'
          )
        }
      >
        {running ? <Pause size={19} /> : <Play size={19} />}
        {running ? 'Pausar' : 'Iniciar'}
      </ControlButton>

      <ControlButton
        variant="plain"
        icon
        disabled={disabled}
        onClick={() => run('reset', 'Erro ao zerar o cronômetro.')}
        aria-label="Zerar cronômetro"
      >
        <RotateCcw size={20} />
      </ControlButton>
    </>
  )
}
