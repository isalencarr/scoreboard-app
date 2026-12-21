import '../../styles/ui.css'

const styles = {
  upcoming: { label: 'Agendado', className: 'ui-badge--neutral' },
  live: { label: 'Ao vivo', className: 'ui-badge--live' },
  finished: { label: 'Finalizado', className: 'ui-badge--neutral' },
}

/**
 * @param {{ status: import('../../types/game').GameStatus }} props
 */
export default function GameStatusBadge({ status }) {
  const style = styles[status] ?? styles.upcoming

  return (
    <span className={`ui-badge shrink-0 ${style.className}`}>
      {style.label}
    </span>
  )
}
