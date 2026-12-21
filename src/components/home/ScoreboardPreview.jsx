import { useEffect, useState } from 'react'
import MiniScoreboard from './MiniScoreboard'
import '../../styles/ui.css'

const HOME = { name: 'Tigres', color: '#dc2626' }
const AWAY = { name: 'Águias', color: '#2563eb' }

/**
 * Placar de mentira que roda sozinho, na home de quem ainda não entrou.
 * Mostra o produto em vez de descrevê-lo.
 */
export default function ScoreboardPreview() {
  const [state, setState] = useState({ home: 58, away: 61, seconds: 432 })

  useEffect(() => {
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )?.matches
    if (reduced) return undefined

    const id = setInterval(() => {
      setState((prev) => {
        const seconds = prev.seconds > 0 ? prev.seconds - 1 : 600
        if (Math.random() > 0.09) return { ...prev, seconds }

        const points = Math.random() < 0.6 ? 2 : Math.random() < 0.7 ? 3 : 1
        return Math.random() < 0.5
          ? { ...prev, seconds, home: prev.home + points }
          : { ...prev, seconds, away: prev.away + points }
      })
    }, 1000)

    return () => clearInterval(id)
  }, [])

  return (
    <div
      className="ui-group px-5 py-6"
      aria-label="Exemplo de placar em andamento"
    >
      <MiniScoreboard
        home={{ ...HOME, score: state.home }}
        away={{ ...AWAY, score: state.away }}
        clockLabel="Q3"
        seconds={state.seconds}
      />
    </div>
  )
}
