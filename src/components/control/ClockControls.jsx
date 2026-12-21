import { Pause, Play, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { controlClock, describeActionError } from '../../hooks/useGameActions'
import Button from '../ui/Button'
import { reportError } from '../../lib/telemetry'

/**
 * Iniciar, pausar e zerar o cronômetro.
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

  return (
    <div className="flex items-center gap-2">
      <Button
        onClick={() => run('start', 'Erro ao iniciar o cronômetro.')}
        disabled={disabled || game.clock_running}
        className="gap-2"
      >
        <Play size={18} />
        Iniciar
      </Button>
      <Button
        variant="secondary"
        onClick={() => run('stop', 'Erro ao pausar o cronômetro.')}
        disabled={disabled || !game.clock_running}
        className="gap-2"
      >
        <Pause size={18} />
        Pausar
      </Button>
      <Button
        variant="ghost"
        onClick={() => run('reset', 'Erro ao zerar o cronômetro.')}
        disabled={disabled}
        aria-label="Zerar cronômetro"
      >
        <RotateCcw size={18} />
      </Button>
    </div>
  )
}
