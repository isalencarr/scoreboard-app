import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { changePeriod, describeActionError } from '../../data/gameActions'
import { periodLabel } from '../../lib/gameRules'
import { reportError } from '../../lib/errors'

/**
 * Avançar e voltar período.
 *
 * Ficou um stepper, e não um controle segmentado com os quartos: a função
 * `change_period` do banco anda um período por vez, e cada passo tem regra
 * própria de falta e de cronômetro. Um segmentado prometeria pular de Q1 para
 * Q4, que é uma coisa que o banco não sabe fazer.
 *
 * O botão "OT" saiu: ele exigia um estado inalcançável (período além da
 * regulamentação com `is_overtime` falso) e nunca pôde ser clicado. Avançar
 * para além do último quarto já entra na prorrogação.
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
    <div className="flex items-center gap-3">
      <span className="ctl-headline w-14 text-center tabular-nums">
        {periodLabel(game)}
      </span>
      <div className="ctl-stepper">
        <button
          onClick={() => move('previous')}
          disabled={disabled || game.period <= 1}
          aria-label="Período anterior"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          onClick={() => move('next')}
          disabled={disabled}
          aria-label="Próximo período"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )
}
