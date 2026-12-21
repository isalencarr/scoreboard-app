import { formatClock } from '../../lib/clock'
import '../../styles/ui.css'

/**
 * Placar reduzido da home: dois times, o período e o relógio.
 *
 * Só desenha o que recebe; quem decide se os números são de verdade é quem
 * usa. Não compartilha nada com `components/scoreboard/`, que é o placar do
 * telão e ainda vai ser redesenhado por conta própria.
 *
 * @param {{
 *   home: { name: string, color: string, score: number }
 *   away: { name: string, color: string, score: number }
 *   clockLabel: string
 *   seconds: number
 * }} props
 */
export default function MiniScoreboard({ home, away, clockLabel, seconds }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <Side team={home} />

      <div className="shrink-0 pb-1 text-center">
        <p className="ui-footnote">{clockLabel}</p>
        <p className="bowlby-one text-2xl tabular-nums">
          {formatClock(seconds)}
        </p>
      </div>

      <Side team={away} align="right" />
    </div>
  )
}

/**
 * @param {{
 *   team: { name: string, color: string, score: number }
 *   align?: 'left' | 'right'
 * }} props
 */
function Side({ team, align = 'left' }) {
  const isRight = align === 'right'

  return (
    <div className={`min-w-0 flex-1 ${isRight ? 'text-right' : ''}`}>
      <div className={`flex items-center gap-2 ${isRight ? 'justify-end' : ''}`}>
        <span
          className="h-3 w-1 shrink-0 rounded-full"
          style={{ background: team.color }}
        />
        <span className="ui-footnote truncate">{team.name}</span>
      </div>
      <p className="bowlby-one text-5xl leading-none tabular-nums">
        {team.score}
      </p>
    </div>
  )
}
