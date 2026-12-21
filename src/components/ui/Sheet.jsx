import { useEffect } from 'react'
import '../../styles/ui.css'

/**
 * Folha que sobe do pé da tela, no lugar do diálogo centralizado.
 *
 * É o padrão que o operador já conhece do celular: a alça diz que dá para
 * arrastar, e o alcance do polegar fica no conteúdo, não num botão no topo.
 *
 * Carrega o próprio `.ui-root` em vez de herdá-lo da tela: a folha é aberta
 * de lugares diferentes, e depender do que está acima dela na árvore já fez a
 * folha do QR sair sem estilo uma vez.
 *
 * @param {{
 *   isOpen: boolean
 *   onClose: () => void
 *   title?: string
 *   closeLabel?: string
 *   children: React.ReactNode
 * }} props
 */
export default function Sheet({
  isOpen,
  onClose,
  title,
  closeLabel = 'OK',
  children,
}) {
  useEffect(() => {
    if (!isOpen) return undefined
    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="ui-root fixed inset-0 z-50">
      <div className="ui-scrim" onClick={onClose} role="presentation" />
      <div className="ui-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <span className="ui-sheet__grabber" />
        {title && (
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ui-title">{title}</h2>
            <button
              onClick={onClose}
              className="ui-btn ui-btn--plain"
              style={{ fontWeight: 600, paddingRight: 0 }}
            >
              {closeLabel}
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
