import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reportError } from './errors'

describe('reportError', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('prefixa com a ação que falhou e separa o contexto do erro', () => {
    const error = new Error('placar falhou')
    reportError(error, { action: 'score_points', gameId: 'g1', team: 'home' })

    expect(console.error).toHaveBeenCalledWith('[score_points]', error, {
      gameId: 'g1',
      team: 'home',
    })
  })

  it('omite o contexto vazio em vez de imprimir um objeto à toa', () => {
    const error = new Error('x')
    reportError(error, { action: 'undo_last_action' })

    expect(console.error).toHaveBeenCalledWith('[undo_last_action]', error)
  })

  it('funciona sem contexto nenhum', () => {
    const error = new Error('x')
    reportError(error)

    expect(console.error).toHaveBeenCalledWith('[erro]', error)
  })
})
