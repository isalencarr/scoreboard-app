import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { describeActionError, undoLastAction } from '../../hooks/useGameActions'
import Button from '../ui/Button'
import { reportError } from '../../lib/telemetry'

/**
 * Desfaz a última pontuação ou falta.
 *
 * O erro de quem opera no celular é o toque errado, e corrigir marcando o
 * inverso dobra o log e exige fazer a conta no meio do jogo. Cronômetro e
 * período ficam de fora: desfazê-los exigiria guardar o estado anterior
 * inteiro, e meio desfeito é pior que não desfeito.
 *
 * @param {{ gameId: string, controlToken: string | null }} props
 */
export default function UndoButton({ gameId, controlToken }) {
  const [busy, setBusy] = useState(false)
  const { addToast } = useToast()

  async function handleUndo() {
    if (!controlToken || busy) return
    setBusy(true)
    try {
      await undoLastAction(gameId, controlToken)
      addToast('Última ação desfeita.', 'success')
    } catch (err) {
      reportError(err, { action: 'undo_last_action', gameId })
      addToast(describeActionError(err, 'Erro ao desfazer a última ação.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="secondary"
      onClick={handleUndo}
      disabled={!controlToken || busy}
      className="gap-2"
    >
      <Undo2 size={18} />
      Desfazer
    </Button>
  )
}
