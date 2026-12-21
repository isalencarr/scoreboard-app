import { useModalDialog } from '../../hooks/useModalDialog'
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
  const dialogProps = useModalDialog(isOpen, onClose)

  return (
    <dialog {...dialogProps} className="ui-root ui-dialog" aria-label={title}>
      {/* O conteúdo só existe enquanto a folha está aberta, como antes: há
          folha que monta QR code e campo com estado próprio. */}
      {isOpen && (
        <div className="ui-sheet">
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
      )}
    </dialog>
  )
}
