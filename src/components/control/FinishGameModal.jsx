
import '../../styles/ui.css'

/**
 * Confirmação de finalizar o jogo, no formato de action sheet.
 *
 * Sobe do pé da tela em vez de abrir no centro: a ação é destrutiva e fica no
 * vermelho, e "Cancelar" vem separada embaixo, onde o polegar cai primeiro.
 *
 * @param {{
 *   isOpen: boolean
 *   onClose: () => void
 *   onConfirm: () => void
 *   loading?: boolean
 * }} props
 */
export default function FinishGameModal({
  isOpen,
  onClose,
  onConfirm,
  loading = false,
}) {
  if (!isOpen) return null

  return (
    <div className="ui-root fixed inset-0 z-50">
      <div className="ui-scrim" onClick={onClose} role="presentation" />
      <div
        className="absolute inset-x-3 bottom-3 mx-auto max-w-md"
        role="dialog"
        aria-modal="true"
        aria-label="Finalizar jogo"
      >
        <div
          className="ui-group mb-2"
          style={{ borderRadius: 'var(--ui-radius-button)' }}
        >
          <p className="ui-footnote px-5 py-4 text-center">
            Isso encerra o jogo e salva o placar final no histórico. Não dá
            para voltar atrás.
          </p>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="ui-btn ui-btn--destructive w-full"
            style={{ minHeight: 56, fontSize: 20, fontWeight: 400 }}
          >
            {loading ? (
              <span className="ui-spinner" aria-hidden="true" />
            ) : (
              'Finalizar jogo'
            )}
          </button>
        </div>
        <button
          onClick={onClose}
          disabled={loading}
          className="ui-btn w-full"
          style={{
            minHeight: 56,
            fontSize: 20,
            background: 'var(--ui-surface)',
            borderRadius: 'var(--ui-radius-button)',
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}
