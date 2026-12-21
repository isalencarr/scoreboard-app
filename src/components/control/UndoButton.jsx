import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { describeActionError, undoLastAction } from '../../data/gameActions'
import ControlButton from './ControlButton'
import { reportError } from '../../lib/errors'

/**
 * Desfaz a última pontuação ou falta.
 *
 * O erro de quem opera no celular é o toque errado, e corrigir marcando o
 * inverso dobra o log e exige fazer a conta no meio do jogo. Cronômetro e
 * período ficam de fora: desfazê-los exigiria guardar o estado anterior
 * inteiro, e meio desfeito é pior que não desfeito.
 *
 * Mora na barra de baixo, ao alcance do polegar: é a correção de um toque
 * errado, e um toque errado precisa ser desfeito rápido.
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
    <ControlButton
      variant="plain"
      icon
      onClick={handleUndo}
      disabled={!controlToken}
      loading={busy}
      aria-label="Desfazer última ação"
    >
      <Undo2 size={20} />
    </ControlButton>
  )
}
