import { useEffect, useState } from 'react'
import { useAuth } from './useAuth'
import { fetchMyGames } from '../data/gameActions'

/**
 * O jogo ao vivo do usuário, se houver.
 *
 * Consulta própria em vez de filtrar a lista de `useMyGames`: quem precisa
 * disso é a barra de navegação, presente em telas que não carregam lista
 * nenhuma, e um filtro no banco é mais barato que trazer tudo.
 *
 * @returns {{ game: import('../types/game').Game | null, loading: boolean }}
 */
export function useLiveGame() {
  const { session, initializing } = useAuth()
  const userId = session?.user?.id ?? null
  const [result, setResult] = useState({ game: null, loadedFor: null })

  useEffect(() => {
    if (initializing || !userId) return undefined

    let isCancelled = false

    fetchMyGames({ status: 'live' })
      .then((games) => {
        if (!isCancelled) {
          setResult({ game: games[0] ?? null, loadedFor: userId })
        }
      })
      // Um selo que não apareceu não merece interromper a tela.
      .catch(() => {
        if (!isCancelled) setResult({ game: null, loadedFor: userId })
      })

    return () => {
      isCancelled = true
    }
  }, [userId, initializing])

  const isCurrent = result.loadedFor === userId

  return {
    game: isCurrent ? result.game : null,
    loading: !initializing && !!userId && !isCurrent,
  }
}
