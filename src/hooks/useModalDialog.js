import { useCallback, useEffect, useRef } from 'react'

/**
 * Liga um `<dialog>` nativo a um booleano do React.
 *
 * `showModal()` traz foco preso, Escape e camada de topo de graça — o que a
 * folha feita de `<div>` não tinha: quem navegava por teclado saía dela com
 * Tab e mexia na tela atrás. Ver isalencarr/scoreboard-app#1.
 *
 * @param {boolean} isOpen
 * @param {() => void} onClose
 */
export function useModalDialog(isOpen, onClose) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    if (isOpen && !dialog.open) dialog.showModal()
    else if (!isOpen && dialog.open) dialog.close()
  }, [isOpen])

  // O navegador fecha sozinho no Escape; o estado do React precisa saber.
  // A guarda evita o laço quando quem fechou foi o efeito acima.
  const handleClose = useCallback(() => {
    if (isOpen) onClose()
  }, [isOpen, onClose])

  // Clique fora do painel cai no próprio `<dialog>`, que ocupa a tela toda.
  const handleClick = useCallback(
    /** @param {React.MouseEvent<HTMLDialogElement>} event */
    (event) => {
      if (event.target === ref.current) onClose()
    },
    [onClose]
  )

  return { ref, onClose: handleClose, onClick: handleClick }
}
