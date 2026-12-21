import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const captureException = vi.fn()
const init = vi.fn()
const setUser = vi.fn()

vi.mock('@sentry/browser', () => ({ init, captureException, setUser }))

/**
 * O módulo guarda estado próprio (SDK carregado, fila, usuário), então cada
 * teste reimporta uma cópia limpa.
 */
async function freshTelemetry() {
  vi.resetModules()
  return import('./telemetry')
}

describe('telemetria com DSN configurado', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SENTRY_DSN', 'https://exemplo@o0.ingest.sentry.io/0')
    captureException.mockClear()
    init.mockClear()
    setUser.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('segura o erro na fila e envia quando o SDK chega', async () => {
    const { reportError } = await freshTelemetry()
    const error = new Error('placar falhou')

    reportError(error, { action: 'score_points', gameId: 'g1' })
    expect(captureException).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(captureException).toHaveBeenCalledTimes(1))
    expect(init).toHaveBeenCalledTimes(1)
    expect(captureException).toHaveBeenCalledWith(error, {
      tags: { action: 'score_points' },
      extra: { action: 'score_points', gameId: 'g1' },
    })
  })

  it('envia direto, sem fila, depois que o SDK carregou', async () => {
    const { reportError } = await freshTelemetry()

    reportError(new Error('primeiro'), { action: 'a' })
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledTimes(1))

    reportError(new Error('segundo'), { action: 'b' })
    expect(captureException).toHaveBeenCalledTimes(2)
    expect(init).toHaveBeenCalledTimes(1)
  })

  it('passa o scrub no contexto que nós mesmos anexamos', async () => {
    const { reportError } = await freshTelemetry()

    reportError(new Error('x'), {
      action: 'fetch_control_token',
      url: '/scoreboard/1/control?token=segredo',
    })

    await vi.waitFor(() => expect(captureException).toHaveBeenCalledTimes(1))
    const [, options] = captureException.mock.calls[0]
    expect(options.extra.url).toBe('/scoreboard/1/control?token=[filtrado]')
  })

  it('identifica a conta só pelo id, e aplica o id pendente ao carregar', async () => {
    const { reportError, setTelemetryUser } = await freshTelemetry()

    setTelemetryUser('user-123')
    expect(setUser).not.toHaveBeenCalled()

    reportError(new Error('x'), { action: 'a' })
    await vi.waitFor(() => expect(setUser).toHaveBeenCalledWith({ id: 'user-123' }))

    setTelemetryUser(null)
    expect(setUser).toHaveBeenLastCalledWith(null)
  })
})

describe('telemetria sem DSN', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SENTRY_DSN', '')
    captureException.mockClear()
    init.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('não carrega o SDK e deixa o erro só no console', async () => {
    const { reportError, initTelemetry } = await freshTelemetry()

    initTelemetry()
    reportError(new Error('x'), { action: 'a' })

    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(init).not.toHaveBeenCalled()
    expect(captureException).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalled()
  })
})
