import { describe, it, expect } from 'vitest'
import {
  DEFAULT_BONUS_FOUL_LIMIT,
  bonusFoulLimit,
  formatPeriod,
  isTeamInBonus,
  overtimeNumber,
  periodLabel,
} from './gameRules'

/** @returns {import('../types/game').Game} */
function game(overrides = {}) {
  return {
    period: 1,
    total_periods: 4,
    is_overtime: false,
    home_fouls: 0,
    away_fouls: 0,
    bonus_foul_limit: DEFAULT_BONUS_FOUL_LIMIT,
    ...overrides,
  }
}

describe('overtimeNumber', () => {
  it('é zero na regulamentação', () => {
    expect(overtimeNumber(game({ period: 4 }))).toBe(0)
  })

  it('conta a partir de 1 na prorrogação', () => {
    expect(overtimeNumber(game({ period: 5, is_overtime: true }))).toBe(1)
    expect(overtimeNumber(game({ period: 7, is_overtime: true }))).toBe(3)
  })

  it('nunca devolve menos de 1 com a prorrogação ligada', () => {
    expect(overtimeNumber(game({ period: 4, is_overtime: true }))).toBe(1)
  })
})

describe('periodLabel', () => {
  it('usa Q na regulamentação e OT depois', () => {
    expect(periodLabel(game({ period: 2 }))).toBe('Q2')
    expect(periodLabel(game({ period: 6, is_overtime: true }))).toBe('OT2')
  })

  it('devolve texto vazio sem jogo', () => {
    expect(periodLabel(null)).toBe('')
  })
})

describe('formatPeriod', () => {
  it('formata a partir de valores soltos', () => {
    expect(formatPeriod({ period: 3 })).toBe('Q3')
    expect(formatPeriod({ period: 5, isOvertime: true })).toBe('OT1')
    expect(
      formatPeriod({ period: 3, isOvertime: true, totalPeriods: 2 }),
    ).toBe('OT1')
  })
})

describe('bonusFoulLimit', () => {
  it('usa o limite do jogo quando ele é válido', () => {
    expect(bonusFoulLimit(game({ bonus_foul_limit: 4 }))).toBe(4)
  })

  it.each([[0], [-1], [null], [undefined], ['abc'], [NaN]])(
    'cai no padrão quando o limite é %s',
    (limit) => {
      expect(bonusFoulLimit(game({ bonus_foul_limit: limit }))).toBe(
        DEFAULT_BONUS_FOUL_LIMIT,
      )
    },
  )
})

describe('isTeamInBonus', () => {
  it('entra em bônus ao atingir o limite, não depois', () => {
    expect(isTeamInBonus(game({ home_fouls: 4 }), 'home')).toBe(false)
    expect(isTeamInBonus(game({ home_fouls: 5 }), 'home')).toBe(true)
    expect(isTeamInBonus(game({ home_fouls: 9 }), 'home')).toBe(true)
  })

  it('olha as faltas do time pedido', () => {
    const current = game({ home_fouls: 5, away_fouls: 1 })
    expect(isTeamInBonus(current, 'home')).toBe(true)
    expect(isTeamInBonus(current, 'away')).toBe(false)
  })

  it('respeita um limite de jogo diferente do padrão', () => {
    expect(
      isTeamInBonus(game({ home_fouls: 4, bonus_foul_limit: 4 }), 'home'),
    ).toBe(true)
  })

  it('é falso sem jogo', () => {
    expect(isTeamInBonus(null, 'home')).toBe(false)
  })
})
