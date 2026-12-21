import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { describeActionError, setClock } from '../../data/gameActions'
import { formatClock, parseClock } from '../../lib/clock'
import { reportError } from '../../lib/errors'
import ControlButton from './ControlButton'

/**
 * @param {{
 *   gameId: string
 *   controlToken: string | null
 *   game: import('../../types/game').Game
 * }} props
 */
export default function ClockAdjust({ gameId, controlToken, game }) {
  const [value, setValue] = useState(() => formatClock(game.clock_seconds))
  const [busy, setBusy] = useState(false)
  const { addToast } = useToast()
  const disabled = !controlToken || busy || game.clock_running

  async function handleSubmit(event) {
    event.preventDefault()
    if (disabled) return

    const newSeconds = parseClock(value)
    if (newSeconds === null) {
      addToast('Tempo inválido. Use o formato MM:SS.')
      return
    }

    setBusy(true)
    try {
      await setClock(gameId, controlToken, newSeconds)
    } catch (err) {
      reportError(err, { action: 'set_clock', gameId, newSeconds })
      addToast(describeActionError(err, 'Erro ao ajustar o cronômetro.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <input
        className="ctl-input flex-1 text-center tabular-nums"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={disabled}
        placeholder="MM:SS"
        inputMode="numeric"
        aria-label="Ajustar tempo do cronômetro"
      />
      <ControlButton
        type="submit"
        variant="tinted"
        disabled={disabled}
        loading={busy}
      >
        Definir
      </ControlButton>
    </form>
  )
}
