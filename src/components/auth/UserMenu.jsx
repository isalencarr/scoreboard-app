import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import Button from '../ui/Button'
import Sheet from '../ui/Sheet'
import '../../styles/ui.css'

/**
 * A conta, atrás de um avatar.
 *
 * O e-mail saiu da barra: ele ocupava a largura inteira e só interessa uma
 * vez, no primeiro login. A barra ficou livre para a ação da tela e para o
 * selo de jogo ao vivo.
 */
export default function UserMenu() {
  const { user, initializing, signOut } = useAuth()
  const { addToast } = useToast()
  const [isOpen, setIsOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  if (initializing) return null

  if (!user) {
    return (
      <Link to="/login">
        <Button variant="plain">Entrar</Button>
      </Link>
    )
  }

  async function handleSignOut() {
    setBusy(true)
    try {
      await signOut()
    } catch (err) {
      addToast(`Erro ao sair: ${err.message}`)
    } finally {
      // No sucesso o menu troca para "Entrar" e o estado deixa de importar,
      // mas só se a sessão realmente limpar. Sem o finally, um sucesso que
      // não derruba a sessão deixa o avatar girando para sempre.
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="ui-avatar"
        onClick={() => setIsOpen(true)}
        aria-label={`Conta de ${user.email}`}
      >
        {user.email?.[0] ?? '?'}
      </button>

      <Sheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Conta"
        closeLabel="Fechar"
      >
        <div className="ui-group mb-4">
          <div className="ui-row">
            <span className="ui-body">E-mail</span>
            <span className="ui-footnote truncate">{user.email}</span>
          </div>
        </div>

        <Button
          variant="destructive"
          prominent
          className="w-full"
          style={{ background: 'var(--ui-fill)' }}
          onClick={handleSignOut}
          loading={busy}
        >
          Sair
        </Button>
      </Sheet>
    </>
  )
}
