import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { changePeriod, describeActionError } from '../../hooks/useGameActions'
import { periodLabel } from '../../lib/gameRules'
import { reportError } from '../../lib/telemetry'
import Button from '../ui/Button'

/**
 * Avançar e voltar período.
 *
 * O botão "OT" saiu: ele exigia um estado inalcançável (período além da
 * regulamentação com `is_overtime` falso) e nunca pôde ser clicado. Avançar
 * para além do último quarto já entra na prorrogação, e agora o banco também
 * acerta o cronômetro do OT.
 *
 * @param {{
 *   gameId: string
 *   controlToken: string | null
 *   game: import('../../types/game').Game
 * }} props
 */
export default function PeriodControls({ gameId, controlToken, game }) {
  const [busy, setBusy] = useState(false)
  const { addToast } = useToast()
  const disabled = !controlToken || busy

  async function move(direction) {
    if (!controlToken || busy) return
    setBusy(true)
    try {
      await changePeriod(gameId, controlToken, direction)
    } catch (err) {
      reportError(err, { action: 'change_period', gameId, direction })
      addToast(describeActionError(err, 'Erro ao mudar o período.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="secondary"
        onClick={() => move('previous')}
        disabled={disabled || game.period <= 1}
        aria-label="Período anterior"
      >
        <ChevronLeft size={18} />
      </Button>
      <span className="min-w-14 text-center text-sm text-foreground-muted">
        {periodLabel(game)}
      </span>
      <Button
        variant="secondary"
        onClick={() => move('next')}
        disabled={disabled}
        aria-label="Próximo período"
      >
        <ChevronRight size={18} />
      </Button>
    </div>
  )
}
