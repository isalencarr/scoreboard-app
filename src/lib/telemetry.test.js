import { describe, it, expect } from 'vitest'
import { sanitizeEvent, scrubUrl } from './telemetry'

describe('scrubUrl', () => {
  it('cobre o token de controle, que dá acesso a operar a partida', () => {
    expect(
      scrubUrl('https://placar.app/scoreboard/abc/control?token=9f8e7d6c'),
    ).toBe('https://placar.app/scoreboard/abc/control?token=[filtrado]')
  })

  it('cobre o código e os tokens do login', () => {
    expect(scrubUrl('/auth/callback?code=xyz123')).toBe(
      '/auth/callback?code=[filtrado]',
    )
    expect(scrubUrl('/auth/callback#access_token=aaa&refresh_token=bbb')).toBe(
      '/auth/callback#access_token=[filtrado]&refresh_token=[filtrado]',
    )
  })

  it('cobre o parâmetro no meio da query, sem levar os vizinhos', () => {
    expect(scrubUrl('/scoreboard/1/control?token=segredo&view=tv')).toBe(
      '/scoreboard/1/control?token=[filtrado]&view=tv',
    )
  })

  // `access_token` não pode ser cortado pela regra de `token`, senão sobra
  // `access_` colado no valor e o scrub do token inteiro não acontece.
  it('não confunde access_token com token', () => {
    expect(scrubUrl('?access_token=aaa')).toBe('?access_token=[filtrado]')
  })

  it('deixa URL sem parâmetro sensível como está', () => {
    expect(scrubUrl('https://placar.app/scoreboard/abc?view=tv')).toBe(
      'https://placar.app/scoreboard/abc?view=tv',
    )
  })

  it('devolve valores que não são texto sem mexer', () => {
    expect(scrubUrl(null)).toBeNull()
    expect(scrubUrl(undefined)).toBeUndefined()
    expect(scrubUrl(42)).toBe(42)
  })
})

describe('sanitizeEvent', () => {
  it('limpa a URL do evento, a mensagem, a exceção e os breadcrumbs', () => {
    const event = sanitizeEvent({
      message: 'falhou em /scoreboard/1/control?token=segredo',
      request: {
        url: 'https://placar.app/scoreboard/1/control?token=segredo',
        headers: { Referer: 'https://placar.app/?code=segredo' },
      },
      exception: {
        values: [{ value: 'fetch falhou: /rpc?token=segredo' }],
      },
      breadcrumbs: [
        {
          message: 'navegou para ?token=segredo',
          data: {
            from: '/scoreboard/1?token=segredo',
            to: '/scoreboard/1/control?token=segredo',
            url: 'https://api/rest?token=segredo',
          },
        },
      ],
    })

    const serialized = JSON.stringify(event)
    expect(serialized).not.toContain('segredo')
    expect(event.request.url).toBe(
      'https://placar.app/scoreboard/1/control?token=[filtrado]',
    )
    expect(event.breadcrumbs[0].data.to).toBe(
      '/scoreboard/1/control?token=[filtrado]',
    )
  })

  it('não quebra com evento incompleto', () => {
    expect(sanitizeEvent({})).toEqual({ message: undefined })
    expect(sanitizeEvent(null)).toBeNull()
  })
})
