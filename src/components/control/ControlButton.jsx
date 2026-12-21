import { useCallback } from 'react'

const variants = {
  filled: 'ctl-btn--filled',
  tinted: 'ctl-btn--tinted',
  gray: 'ctl-btn--gray',
  plain: 'ctl-btn--plain',
  destructive: 'ctl-btn--destructive',
}

/**
 * Botão da tela de controle.
 *
 * Separado do `ui/Button` compartilhado porque só esta tela fala a linguagem
 * derivada da HIG; as outras páginas continuam com os botões do tema. O
 * encolher-e-voltar do toque é CSS (`.ctl-btn:active`); aqui mora só a
 * vibração, que o navegador não dá sozinho.
 *
 * @param {{
 *   variant?: 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive'
 *   loading?: boolean
 *   icon?: boolean
 *   prominent?: boolean
 *   children?: React.ReactNode
 * } & React.ButtonHTMLAttributes<HTMLButtonElement>} props
 */
export default function ControlButton({
  variant = 'filled',
  loading = false,
  icon = false,
  prominent = false,
  className = '',
  children,
  disabled,
  onPointerDown,
  ...props
}) {
  const handlePointerDown = useCallback(
    /** @param {React.PointerEvent<HTMLButtonElement>} event */
    (event) => {
      onPointerDown?.(event)
      if (disabled || loading) return
      // Quem opera olha a quadra, não a tela: o tranco confirma o toque sem
      // exigir que o olho volte para o celular.
      navigator.vibrate?.(8)
    },
    [onPointerDown, disabled, loading]
  )

  const classes = [
    'ctl-btn',
    variants[variant],
    icon ? 'ctl-btn--icon' : '',
    prominent ? 'ctl-btn--prominent' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      className={classes}
      disabled={disabled || loading}
      onPointerDown={handlePointerDown}
      {...props}
    >
      {loading ? <span className="ctl-spinner" aria-hidden="true" /> : children}
    </button>
  )
}
