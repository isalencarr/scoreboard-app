
import '../../styles/controls.css'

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
    <div className="controls-ui fixed inset-0 z-50">
      <div className="ctl-scrim" onClick={onClose} role="presentation" />
      <div
        className="absolute inset-x-3 bottom-3 mx-auto max-w-md"
        role="dialog"
        aria-modal="true"
        aria-label="Finalizar jogo"
      >
        <div
          className="ctl-group mb-2"
          style={{ borderRadius: 'var(--ctl-radius-button)' }}
        >
          <p className="ctl-footnote px-5 py-4 text-center">
            Isso encerra o jogo e salva o placar final no histórico. Não dá
            para voltar atrás.
          </p>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="ctl-btn ctl-btn--destructive w-full"
            style={{ minHeight: 56, fontSize: 20, fontWeight: 400 }}
          >
            {loading ? (
              <span className="ctl-spinner" aria-hidden="true" />
            ) : (
              'Finalizar jogo'
            )}
          </button>
        </div>
        <button
          onClick={onClose}
          disabled={loading}
          className="ctl-btn w-full"
          style={{
            minHeight: 56,
            fontSize: 20,
            background: 'var(--ctl-surface)',
            borderRadius: 'var(--ctl-radius-button)',
          }}
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}
