import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import UserMenu from '../auth/UserMenu'
import LiveGameBadge from './LiveGameBadge'
import '../../styles/ui.css'

/**
 * Moldura das páginas administrativas: barra de navegação, título e conteúdo.
 *
 * `navAction` fica na barra e `actions` ao lado do título grande. São dois
 * lugares porque servem a coisas diferentes: na barra vai o que a pessoa faz
 * nesta tela, junto do título; ao lado do título vai o que descreve o que
 * ela está olhando, como o estado do jogo.
 *
 * @param {{
 *   title: string
 *   subtitle?: React.ReactNode
 *   actions?: React.ReactNode
 *   navAction?: React.ReactNode
 *   backTo?: string
 *   backLabel?: string
 *   liveBadgeHideFor?: string
 *   children: React.ReactNode
 * }} props
 */
export default function AdminShell({
  title,
  subtitle,
  actions,
  navAction,
  backTo,
  backLabel = 'Voltar',
  liveBadgeHideFor,
  children,
}) {
  const titleRef = useRef(null)
  const [isCollapsed, setIsCollapsed] = useState(false)

  // O título grande sai da tela ao rolar e reaparece dentro da barra.
  useEffect(() => {
    const node = titleRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(
      ([entry]) => setIsCollapsed(!entry.isIntersecting),
      { rootMargin: '-52px 0px 0px 0px', threshold: 0 }
    )
    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  return (
    <div className="ui-root min-h-dvh bg-background text-foreground">
      <header className="ui-nav">
        <div className="ui-nav__inner mx-auto w-full max-w-3xl">
          {backTo && (
            <Link to={backTo} className="ui-link -ml-1 flex items-center">
              <ChevronLeft size={20} />
              {backLabel}
            </Link>
          )}

          <span
            className={`ui-nav__title ${isCollapsed ? 'ui-nav__title--shown' : ''}`}
            aria-hidden="true"
          >
            {title}
          </span>

          <div className="ml-auto flex items-center gap-2">
            <LiveGameBadge hideForGameId={liveBadgeHideFor} />
            {navAction}
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl p-4">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 ref={titleRef} className="ui-large-title">
              {title}
            </h1>
            {subtitle && <p className="ui-footnote mt-1">{subtitle}</p>}
          </div>
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>

        {children}
      </main>
    </div>
  )
}
