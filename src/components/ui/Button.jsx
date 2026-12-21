import { useCallback } from 'react'
import '../../styles/ui.css'

const variants = {
  filled: 'ui-btn--filled',
  tinted: 'ui-btn--tinted',
  gray: 'ui-btn--gray',
  plain: 'ui-btn--plain',
  destructive: 'ui-btn--destructive',
}

/**
 * Botão do app.
 *
 * A vibração mora aqui porque o navegador não a dá sozinha; o resto do
 * retorno de toque — encolher e voltar com mola — é CSS, em `.ui-btn:active`.
 *
 * @param {{
 *   variant?: 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive'
 *   loading?: boolean
 *   icon?: boolean
 *   prominent?: boolean
 *   children?: React.ReactNode
 * } & React.ButtonHTMLAttributes<HTMLButtonElement>} props
 */
export default function Button({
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
      navigator.vibrate?.(8)
    },
    [onPointerDown, disabled, loading]
  )

  const classes = [
    'ui-btn',
    variants[variant] ?? variants.filled,
    icon ? 'ui-btn--icon' : '',
    prominent ? 'ui-btn--prominent' : '',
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
      {loading ? <span className="ui-spinner" aria-hidden="true" /> : children}
    </button>
  )
}
