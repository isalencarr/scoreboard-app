import { useEffect, useState } from 'react'
import { supabase } from '../data/supabase'

/**
 * Estado de um jogo, acompanhando as mudanças em tempo real.
 *
 * O canal do Supabase entrega as mudanças enquanto está conectado, mas nada
 * do que aconteceu durante uma queda chega depois. Por isso a linha é relida
 * sempre que o canal (re)assina e quando a aba volta ao primeiro plano — o
 * caso real é o tablet da transmissão que dormiu no meio do jogo e voltaria
 * mostrando um placar velho, sem avisar ninguém.
 *
 * @param {string | undefined} gameId
 * @returns {{
 *   game: import('../types/game').Game | null
 *   loading: boolean
 *   error: Error | null
 *   realtimeStatus: string
 * }}
 */
export function useGame(gameId) {
  const [game, setGame] = useState(null)
  const [error, setError] = useState(null)
  const [realtimeStatus, setRealtimeStatus] = useState('connecting')

  useEffect(() => {
    if (!gameId) return

    let isCancelled = false

    async function fetchGame() {
      try {
        const { data, error: fetchError } = await supabase
          .from('games')
          .select('*')
          .eq('id', gameId)
          .single()

        if (isCancelled) return

        if (fetchError) {
          throw fetchError
        }

        setGame(data)
        setError(null)
      } catch (err) {
        if (!isCancelled) {
          setError(err)
        }
      }
    }

    // A primeira leitura não espera o canal: se o tempo real não conectar, a
    // tela ainda mostra o placar.
    fetchGame()

    const channel = supabase
      .channel(`game:${gameId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${gameId}`,
        },
        (payload) => {
          if (!isCancelled && payload.new) {
            setGame(payload.new)
          }
        }
      )
      .subscribe((status) => {
        if (isCancelled) return
        setRealtimeStatus(status)
        if (status === 'SUBSCRIBED') {
          fetchGame()
        }
      })

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchGame()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      isCancelled = true
      document.removeEventListener('visibilitychange', handleVisibility)
      supabase.removeChannel(channel)
    }
  }, [gameId])

  const loading = game === null && error === null && !!gameId

  return { game, loading, error, realtimeStatus }
}
