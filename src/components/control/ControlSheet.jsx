import { useEffect } from 'react'
import '../../styles/controls.css'

/**
 * Folha que sobe do pé da tela, no lugar do diálogo centralizado.
 *
 * É o padrão que o operador já conhece do celular: a alça diz que dá para
 * arrastar, e o alcance do polegar fica no conteúdo, não num botão no topo.
 *
 * Carrega o próprio estilo e o próprio escopo (`.controls-ui`) em vez de
 * herdá-los da tela: a folha do QR também é aberta pela área administrativa,
 * que não fala esta linguagem, e sem isso lá ela sai sem estilo nenhum.
 *
 * @param {{
 *   isOpen: boolean
 *   onClose: () => void
 *   title?: string
 *   closeLabel?: string
 *   children: React.ReactNode
 * }} props
 */
export default function ControlSheet({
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
    <div className="controls-ui fixed inset-0 z-50">
      <div className="ctl-scrim" onClick={onClose} role="presentation" />
      <div className="ctl-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <span className="ctl-sheet__grabber" />
        {title && (
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ctl-title">{title}</h2>
            <button
              onClick={onClose}
              className="ctl-btn ctl-btn--plain"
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
