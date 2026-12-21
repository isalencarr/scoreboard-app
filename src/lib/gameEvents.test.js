import { describe, it, expect } from 'vitest'
import {
  describeGameEvent,
  formatEventTime,
  formatScoreline,
  groupEventsByDay,
} from './gameEvents'

const GAME = {
  home_team_name: 'Leões',
  away_team_name: 'Tigres',
  home_score: 10,
  away_score: 8,
  final_home_score: null,
  final_away_score: null,
  period: 1,
  total_periods: 4,
  is_overtime: false,
  clock_seconds: 600,
}

/** @returns {import('../types/game').GameEvent} */
function event(overrides) {
  return {
    id: '1',
    game_id: 'g',
    created_at: '2026-03-05T20:00:00.000Z',
    team: null,
    value: null,
    payload: {},
    undone_at: null,
    ...overrides,
  }
}

describe('describeGameEvent', () => {
  it('descreve pontuação com o antes e o depois', () => {
    const text = describeGameEvent(
      event({
        type: 'score',
        team: 'home',
        value: 2,
        payload: { previous_score: 10, new_score: 12 },
      }),
      GAME,
    )
    expect(text).toBe('Leões +2 (10 → 12)')
  })

  it('descreve pontuação sem payload', () => {
    const text = describeGameEvent(
      event({ type: 'score', team: 'away', value: -1, payload: {} }),
      GAME,
    )
    expect(text).toBe('Tigres -1')
  })

  it('usa nome genérico quando não recebe o jogo', () => {
    expect(
      describeGameEvent(event({ type: 'score', team: 'home', value: 3 })),
    ).toBe('Casa +3')
  })

  it('concorda o singular e o plural de falta', () => {
    expect(
      describeGameEvent(
        event({
          type: 'foul',
          team: 'home',
          value: 1,
          payload: { new_fouls: 3 },
        }),
        GAME,
      ),
    ).toBe('Leões +1 falta (total 3)')

    expect(
      describeGameEvent(
        event({
          type: 'foul',
          team: 'home',
          value: 2,
          payload: { new_fouls: 5 },
        }),
        GAME,
      ),
    ).toBe('Leões +2 faltas (total 5)')
  })

  it('diz quando a troca de período zerou as faltas', () => {
    expect(
      describeGameEvent(
        event({
          type: 'period_change',
          value: 2,
          payload: { direction: 'next', fouls_reset: true },
        }),
      ),
    ).toBe('Período avançou para 2 — faltas zeradas')

    expect(
      describeGameEvent(
        event({
          type: 'period_change',
          value: 1,
          payload: { direction: 'previous', fouls_reset: false },
        }),
      ),
    ).toBe('Período voltou para 1')
  })

  it('descreve o ajuste de tempo em minutos e segundos', () => {
    expect(
      describeGameEvent(
        event({
          type: 'clock_set',
          payload: { previous_seconds: 600, new_seconds: 125 },
        }),
      ),
    ).toBe('Tempo ajustado de 10:00 para 02:05')
  })

  it('descreve o desfazer com o time e o valor revertido', () => {
    expect(
      describeGameEvent(
        event({
          type: 'undo',
          team: 'home',
          value: -2,
          payload: { undone_type: 'score' },
        }),
        GAME,
      ),
    ).toBe('Desfeito: pontuação de Leões (-2)')

    expect(
      describeGameEvent(
        event({
          type: 'undo',
          team: 'away',
          value: -1,
          payload: { undone_type: 'foul' },
        }),
        GAME,
      ),
    ).toBe('Desfeito: falta de Tigres (-1)')
  })

  // O log em produção tem eventos gravados pelo cliente antigo, com uma
  // chave `field`, e os novos, com um objeto por campo alterado.
  it('lê os dois formatos de edição de ficha', () => {
    expect(
      describeGameEvent(
        event({ type: 'team_edit', payload: { field: 'home_team_color' } }),
      ),
    ).toBe('Ficha editada: cor da casa')

    expect(
      describeGameEvent(
        event({
          type: 'team_edit',
          payload: {
            home_team_name: { from: 'A', to: 'B' },
            bonus_foul_limit: { from: 5, to: 4 },
          },
        }),
      ),
    ).toBe('Ficha editada: nome da casa, limite de bônus')

    expect(describeGameEvent(event({ type: 'team_edit', payload: {} }))).toBe(
      'Ficha editada',
    )
  })

  it('descreve o encerramento com o placar final', () => {
    expect(
      describeGameEvent(
        event({
          type: 'game_finished',
          payload: { final_home_score: 77, final_away_score: 70 },
        }),
      ),
    ).toBe('Jogo finalizado — 77 x 70')
  })

  it.each([
    ['clock_start', 'Cronômetro iniciado'],
    ['clock_stop', 'Cronômetro pausado'],
    ['clock_reset', 'Cronômetro zerado'],
    ['overtime_start', 'Início da prorrogação'],
  ])('descreve %s', (type, expected) => {
    expect(describeGameEvent(event({ type }))).toBe(expected)
  })

  it('devolve o próprio tipo quando não conhece o evento', () => {
    expect(describeGameEvent(event({ type: 'futuro' }))).toBe('futuro')
  })

  it('não quebra com payload nulo', () => {
    expect(
      describeGameEvent(
        event({ type: 'score', team: 'home', value: 2, payload: null }),
        GAME,
      ),
    ).toBe('Leões +2')
  })
})

describe('groupEventsByDay', () => {
  it('junta eventos do mesmo dia e preserva a ordem', () => {
    const groups = groupEventsByDay([
      event({ id: '1', type: 'clock_start', created_at: '2026-03-05T20:00:00Z' }),
      event({ id: '2', type: 'clock_stop', created_at: '2026-03-05T21:00:00Z' }),
      event({ id: '3', type: 'clock_start', created_at: '2026-03-06T20:00:00Z' }),
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0].day).toBe('05/03/2026')
    expect(groups[0].events.map((e) => e.id)).toEqual(['1', '2'])
    expect(groups[1].day).toBe('06/03/2026')
    expect(groups[1].events.map((e) => e.id)).toEqual(['3'])
  })

  it('abre um grupo novo quando o dia se repete fora de sequência', () => {
    const groups = groupEventsByDay([
      event({ id: '1', created_at: '2026-03-05T20:00:00Z', type: 'clock_start' }),
      event({ id: '2', created_at: '2026-03-06T20:00:00Z', type: 'clock_start' }),
      event({ id: '3', created_at: '2026-03-05T22:00:00Z', type: 'clock_start' }),
    ])
    expect(groups.map((group) => group.day)).toEqual([
      '05/03/2026',
      '06/03/2026',
      '05/03/2026',
    ])
  })

  it('devolve lista vazia sem eventos', () => {
    expect(groupEventsByDay([])).toEqual([])
  })
})

describe('formatScoreline', () => {
  it('usa o placar corrente enquanto não há final', () => {
    expect(formatScoreline(GAME)).toBe('10 x 8')
  })

  it('prefere o placar final quando ele existe', () => {
    expect(
      formatScoreline({ ...GAME, final_home_score: 77, final_away_score: 70 }),
    ).toBe('77 x 70')
  })

  it('mostra o zero final em vez de cair no corrente', () => {
    expect(
      formatScoreline({ ...GAME, final_home_score: 0, final_away_score: 0 }),
    ).toBe('0 x 0')
  })
})

describe('formatEventTime', () => {
  it('formata a hora no fuso local', () => {
    expect(formatEventTime('2026-03-05T20:00:00.000Z')).toBe('17:00:00')
  })
})
