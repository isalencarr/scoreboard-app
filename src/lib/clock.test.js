import { describe, it, expect } from 'vitest'
import { formatClock, parseClock, remainingSeconds } from './clock'

const ANCHOR = '2026-03-05T20:00:00.000Z'
const anchorMs = new Date(ANCHOR).getTime()

describe('remainingSeconds', () => {
  it('devolve o valor gravado quando o cronômetro está parado', () => {
    expect(
      remainingSeconds({
        clockSeconds: 480,
        clockRunning: false,
        clockUpdatedAt: ANCHOR,
        now: anchorMs + 60_000,
      }),
    ).toBe(480)
  })

  it('desconta o tempo decorrido quando está correndo', () => {
    expect(
      remainingSeconds({
        clockSeconds: 600,
        clockRunning: true,
        clockUpdatedAt: ANCHOR,
        now: anchorMs + 10_000,
      }),
    ).toBe(590)
  })

  it('para em zero em vez de ficar negativo', () => {
    expect(
      remainingSeconds({
        clockSeconds: 600,
        clockRunning: true,
        clockUpdatedAt: ANCHOR,
        now: anchorMs + 700_000,
      }),
    ).toBe(0)
  })

  // O relógio de quem assiste pode estar atrasado em relação ao do banco, e
  // sem o teto o placar mostraria mais tempo do que o período tem.
  it('não passa do tempo gravado quando o relógio local está atrasado', () => {
    expect(
      remainingSeconds({
        clockSeconds: 600,
        clockRunning: true,
        clockUpdatedAt: ANCHOR,
        now: anchorMs - 5_000,
      }),
    ).toBe(600)
  })
})

describe('formatClock', () => {
  it.each([
    [600, '10:00'],
    [65, '01:05'],
    [0, '00:00'],
    [59.9, '00:59'],
    [3600, '60:00'],
  ])('formata %s como %s', (seconds, expected) => {
    expect(formatClock(seconds)).toBe(expected)
  })
})

describe('parseClock', () => {
  it.each([
    ['10:00', 600],
    ['5:30', 330],
    ['0:00', 0],
    ['  8:00  ', 480],
    ['120:00', 7200],
  ])('lê %s como %s segundos', (text, expected) => {
    expect(parseClock(text)).toBe(expected)
  })

  it.each([['10:60'], ['10:99'], ['abc'], [''], ['10'], ['10:5'], ['-1:00']])(
    'recusa %s',
    (text) => {
      expect(parseClock(text)).toBeNull()
    },
  )
})
