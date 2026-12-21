import { describe, it, expect } from 'vitest'
import {
  BLACK,
  SCOREBOARD_BACKGROUND,
  WHITE,
  contrastRatio,
  hexToRgb,
  needsOutline,
  normalizeHex,
  readableTextColor,
  relativeLuminance,
  teamColorScheme,
} from './contrast'

describe('normalizeHex', () => {
  it.each([
    ['#ABC', '#aabbcc'],
    ['abc', '#aabbcc'],
    ['#AABBCC', '#aabbcc'],
    ['  #ff0000  ', '#ff0000'],
  ])('normaliza %s para %s', (value, expected) => {
    expect(normalizeHex(value)).toBe(expected)
  })

  it.each([['#12345'], ['xyz'], [''], ['#gggggg'], [null], [undefined], [123]])(
    'recusa %s',
    (value) => {
      expect(normalizeHex(value)).toBeNull()
    },
  )
})

describe('hexToRgb', () => {
  it('separa os canais', () => {
    expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 })
  })

  it('devolve null para cor inválida', () => {
    expect(hexToRgb('nope')).toBeNull()
  })
})

describe('relativeLuminance', () => {
  it('vai de 0 no preto a 1 no branco', () => {
    expect(relativeLuminance(BLACK)).toBe(0)
    expect(relativeLuminance(WHITE)).toBeCloseTo(1, 5)
  })
})

describe('contrastRatio', () => {
  it('é 21 entre preto e branco', () => {
    expect(contrastRatio(WHITE, BLACK)).toBeCloseTo(21, 5)
  })

  it('é 1 entre duas cores iguais', () => {
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5)
  })

  it('não depende da ordem dos argumentos', () => {
    expect(contrastRatio('#123456', '#abcdef')).toBeCloseTo(
      contrastRatio('#abcdef', '#123456'),
      10,
    )
  })
})

describe('readableTextColor', () => {
  it.each([
    ['#ffffff', BLACK],
    ['#ffff00', BLACK],
    ['#000000', WHITE],
    ['#1d4ed8', WHITE],
  ])('escolhe sobre %s o texto %s', (background, expected) => {
    expect(readableTextColor(background)).toBe(expected)
  })
})

describe('needsOutline', () => {
  it('pede contorno para a cor do próprio fundo do placar', () => {
    expect(needsOutline(SCOREBOARD_BACKGROUND)).toBe(true)
    expect(needsOutline('#000000')).toBe(true)
  })

  it('não pede contorno para cor que se destaca', () => {
    expect(needsOutline('#ff0000')).toBe(false)
    expect(needsOutline(WHITE)).toBe(false)
  })
})

describe('teamColorScheme', () => {
  it('usa a cor do time quando ela é válida', () => {
    // Sobre vermelho puro o preto rende 5.25 de contraste e o branco só 4.0.
    const scheme = teamColorScheme('#ff0000', '#000000')
    expect(scheme.background).toBe('#ff0000')
    expect(scheme.text).toBe(BLACK)
    expect(scheme.outline).toBe(false)
    expect(scheme.ratio).toBeCloseTo(contrastRatio(BLACK, '#ff0000'), 10)
  })

  it('escolhe texto branco sobre cor escura', () => {
    const scheme = teamColorScheme('#1d4ed8', '#000000')
    expect(scheme.text).toBe(WHITE)
  })

  it('cai no fallback quando a cor do time é inválida ou ausente', () => {
    expect(teamColorScheme(null, '#00ff00').background).toBe('#00ff00')
    expect(teamColorScheme('banana', '#00ff00').background).toBe('#00ff00')
  })

  it('cai no preto quando nem o fallback presta', () => {
    expect(teamColorScheme(null, null).background).toBe(BLACK)
  })
})
