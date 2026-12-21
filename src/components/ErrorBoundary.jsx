import { Component } from 'react'
import { reportError } from '../lib/errors'
import './../styles/ui.css'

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
      <div className="ui-root flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
        <h1 className="ui-title">Algo quebrou nesta tela</h1>
        <p className="ui-body max-w-sm ui-secondary">
          O placar continua salvo. Recarregue a página para voltar ao jogo.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="ui-btn ui-btn--filled ui-btn--prominent"
        >
          Recarregar
        </button>
      </div>
    )
  }
}
