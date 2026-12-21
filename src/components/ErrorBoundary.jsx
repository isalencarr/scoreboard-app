import { Component } from 'react'
import { reportError } from '../lib/telemetry'

/**
 * Último anteparo da árvore React: sem ele um erro de render apaga a tela
 * inteira, e no meio de uma partida isso vira placar em branco no telão sem
 * ninguém saber por quê. Aqui o erro vira aviso com botão de recarregar e
 * chega ao relato de erro.
 */
export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    reportError(error, {
      action: 'render',
      componentStack: info?.componentStack,
    })
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
        <h1 className="text-2xl font-semibold">Algo quebrou nesta tela</h1>
        <p className="max-w-sm text-foreground-muted">
          O placar continua salvo. Recarregue a página para voltar ao jogo.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-primary"
        >
          Recarregar
        </button>
      </div>
    )
  }
}
