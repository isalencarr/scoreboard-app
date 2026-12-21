import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import UserMenu from '../auth/UserMenu'
import '../../styles/ui.css'

/**
 * Moldura das páginas administrativas: barra de navegação, título e conteúdo.
 *
 * @param {{
 *   title: string
 *   subtitle?: React.ReactNode
 *   actions?: React.ReactNode
 *   backTo?: string
 *   backLabel?: string
 *   children: React.ReactNode
 * }} props
 */
export default function AdminShell({
  title,
  subtitle,
  actions,
  backTo,
  backLabel = 'Voltar',
  children,
}) {
  return (
    <div className="ui-root min-h-dvh bg-background text-foreground">
      <header className="ui-nav">
        <div className="ui-nav__inner mx-auto w-full max-w-3xl">
          {backTo ? (
            <Link to={backTo} className="ui-link -ml-1 flex items-center">
              <ChevronLeft size={20} />
              {backLabel}
            </Link>
          ) : (
            <Link to="/admin" className="ui-headline">
              Scoreboard
            </Link>
          )}
          <div className="ml-auto">
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl p-4">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="ui-large-title">{title}</h1>
            {subtitle && <p className="ui-footnote mt-1">{subtitle}</p>}
          </div>
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>

        {children}
      </main>
    </div>
  )
}
