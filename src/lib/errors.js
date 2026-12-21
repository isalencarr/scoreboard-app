/**
 * Ponto único por onde passa todo erro tratado do app.
 *
 * Hoje só escreve no console, com a ação que falhou e o contexto dela.
 * Ter um ponto só é o que permite ligar um destino remoto depois sem
 * caçar `try/catch` espalhado pelos componentes — e quando esse dia
 * chegar, leia o aviso sobre o `?token=` no README antes.
 */

/**
 * Registra um erro.
 *
 * @param {unknown} error
 * @param {Record<string, unknown>} [context] ex.: `{ action: 'score_points' }`
 */
export function reportError(error, context = {}) {
  const { action, ...rest } = context
  const label = action ? `[${action}]` : '[erro]'

  if (Object.keys(rest).length > 0) {
    console.error(label, error, rest)
  } else {
    console.error(label, error)
  }
}
