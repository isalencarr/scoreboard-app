import { useEffect, useState } from 'react'
import { fetchGame, subscribeToGameState } from '../data/games'

/**
 * Estado de um jogo, acompanhando as mudanças em tempo real.
 *
 * O canal entrega as mudanças enquanto está conectado, mas nada do que
 * aconteceu durante uma queda chega depois. Por isso o jogo é relido sempre
 * que o canal (re)assina e quando a aba volta ao primeiro plano — o caso real
 * é o tablet da transmissão que dormiu no meio do jogo e voltaria mostrando um
 * placar velho, sem avisar ninguém.
 *
 * `isOwner` vem da leitura, não do broadcast: a mensagem é a mesma para todo
 * mundo no tópico, e quem a provocou não diz nada sobre quem a recebe.
 *
 * @param {string | undefined} gameId
 * @returns {{
 *   game: import('../types/game').Game | null
 *   isOwner: boolean
 *   loading: boolean
 *   error: Error | null
 *   realtimeStatus: string
 * }}
 */
export function useGame(gameId) {
  const [game, setGame] = useState(null)
  const [isOwner, setIsOwner] = useState(false)
  const [error, setError] = useState(null)
  const [realtimeStatus, setRealtimeStatus] = useState('connecting')

  useEffect(() => {
    if (!gameId) return

    let isCancelled = false

    async function reload() {
      try {
        const data = await fetchGame(gameId)
        if (isCancelled) return

        setGame(data)
        setIsOwner(!!data?.is_owner)
        setError(null)
      } catch (err) {
        if (!isCancelled) setError(err)
      }
    }

    // A primeira leitura não espera o canal: se o tempo real não conectar, a
    // tela ainda mostra o placar.
    reload()

    const unsubscribe = subscribeToGameState(gameId, {
      onState(state) {
        if (!isCancelled) setGame((prev) => ({ ...prev, ...state }))
      },
      onStatus(status) {
        if (isCancelled) return
        setRealtimeStatus(status)
        if (status === 'SUBSCRIBED') reload()
      },
    })

    function handleVisibility() {
      if (document.visibilityState === 'visible') reload()
    }

    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      isCancelled = true
      document.removeEventListener('visibilitychange', handleVisibility)
      unsubscribe()
    }
  }, [gameId])

  const loading = game === null && error === null && !!gameId

  return { game, isOwner, loading, error, realtimeStatus }
}
