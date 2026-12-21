import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import Button from '../ui/Button'

/**
 * Mostra o e-mail da sessão e o botão de sair; sem sessão, mostra "Entrar".
 */
export default function UserMenu() {
  const { user, initializing, signOut } = useAuth()
  const { addToast } = useToast()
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
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="ui-footnote max-w-40 truncate" title={user.email}>
        {user.email}
      </span>
      <Button
        variant="plain"
        icon
        onClick={handleSignOut}
        loading={busy}
        aria-label="Sair da conta"
      >
        <LogOut size={18} />
      </Button>
    </div>
  )
}
