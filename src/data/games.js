/**
 * Leitura e acompanhamento do estado de um jogo.
 *
 * A leitura é por função no banco, não por SELECT na tabela: assim existe só
 * a consulta por id, e não uma versão sem filtro capaz de listar os jogos de
 * todo mundo. O tempo real vem por broadcast pelo mesmo motivo — enquanto
 * dependia de postgres_changes, a entrega exigia deixar a tabela legível.
 */

import { supabase } from './supabase'

/**
 * Estado público de um jogo, mais `is_owner` para quem está pedindo.
 *
 * @param {string} gameId
 * @returns {Promise<import('../types/game').Game>}
 */
export async function fetchGame(gameId) {
  const { data, error } = await supabase.rpc('get_public_game', {
    p_game_id: gameId,
  })

  if (error) throw error
  return data
}

/**
 * Escuta as mudanças de um jogo.
 *
 * O canal é privado, então o socket precisa do token antes do join; sem o
 * setAuth o servidor recusa a entrada no tópico.
 *
 * @param {string} gameId
 * @param {{
 *   onState: (state: import('../types/game').Game) => void
 *   onStatus?: (status: string) => void
 * }} handlers
 * @returns {() => void} função para encerrar a assinatura
 */
export function subscribeToGameState(gameId, { onState, onStatus }) {
  let channel = null
  let isCancelled = false

  Promise.resolve(supabase.realtime.setAuth()).then(() => {
    if (isCancelled) return

    channel = supabase
      .channel(`game:${gameId}`, { config: { private: true } })
      .on('broadcast', { event: 'state' }, (message) => {
        const state = message?.payload
        // Ignora mensagem fora de forma em vez de apagar o placar da tela:
        // quem assiste prefere um placar atrasado a um placar vazio.
        if (state && state.id === gameId) onState(state)
      })
      .subscribe((status) => {
        if (!isCancelled) onStatus?.(status)
      })
  })

  return () => {
    isCancelled = true
    if (channel) supabase.removeChannel(channel)
  }
}
