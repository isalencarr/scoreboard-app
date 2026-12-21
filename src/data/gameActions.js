/**
 * Ações da partida: uma função por chamada ao banco.
 *
 * Mora em `data/` e não em `hooks/` porque não é hook — são funções soltas
 * que chamam RPC, sem estado nem ciclo de vida do React. O lugar antigo
 * fazia parecer que precisavam de componente para rodar.
 */

import { supabase } from './supabase'

/**
 * @typedef {Object} CreateGameInput
 * @property {string} homeTeamName
 * @property {string} awayTeamName
 * @property {string} [homeTeamColor] hex #rrggbb
 * @property {string} [awayTeamColor] hex #rrggbb
 * @property {number} periodDurationMinutes
 * @property {number} overtimeDurationMinutes
 * @property {number} totalPeriods
 * @property {number} [bonusFoulLimit]
 */

/**
 * Cria um jogo pertencente ao usuário logado.
 *
 * @param {CreateGameInput} input
 * @returns {Promise<{ id: string, controlToken: string }>}
 */
export async function createGame(input) {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    throw new Error('É necessário entrar para criar um jogo.')
  }

  const { data, error } = await supabase
    .from('games')
    .insert({
      user_id: session.user.id,
      home_team_name: input.homeTeamName,
      away_team_name: input.awayTeamName,
      home_team_color: input.homeTeamColor,
      away_team_color: input.awayTeamColor,
      period_duration_seconds: input.periodDurationMinutes * 60,
      overtime_duration_seconds: input.overtimeDurationMinutes * 60,
      total_periods: input.totalPeriods,
      bonus_foul_limit: input.bonusFoulLimit,
      clock_seconds: input.periodDurationMinutes * 60,
    })
    .select('id')
    .single()

  if (error) {
    throw error
  }

  // O token é criado por trigger em game_control_tokens e só o dono lê.
  const controlToken = await fetchGameControlToken(data.id)

  return { id: data.id, controlToken }
}

/**
 * Lê o control_token de um jogo. Só funciona para o dono (RLS).
 *
 * @param {string} gameId
 * @returns {Promise<string>}
 */
export async function fetchGameControlToken(gameId) {
  const { data, error } = await supabase
    .from('game_control_tokens')
    .select('token')
    .eq('game_id', gameId)
    .single()

  if (error) {
    throw error
  }

  return data.token
}

/**
 * Gera um novo token de controle e invalida o anterior. Só o dono.
 *
 * @param {string} gameId
 * @returns {Promise<string>} o token novo
 */
export async function rotateControlToken(gameId) {
  const { data, error } = await supabase.rpc('rotate_control_token', {
    p_game_id: gameId,
  })

  if (error) {
    throw error
  }

  return data
}

/**
 * Mensagem de erro para mostrar a quem opera.
 *
 * As funções do banco recusam em pt-BR ("Este jogo já foi finalizado"), então
 * vale mais repassar a mensagem delas do que um texto genérico. Falha de rede
 * não tem `code` e cai no texto da própria tela.
 *
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
export function describeActionError(error, fallback) {
  const isDatabaseError =
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    'message' in error &&
    typeof error.message === 'string'

  return isDatabaseError && error.message ? error.message : fallback
}

/**
 * Edita a ficha do jogo: nomes, cores e limite de bônus. O estado da partida
 * (placar, faltas, período, cronômetro) só muda pelas ações abaixo.
 *
 * @param {string} gameId
 * @param {string | null} controlToken
 * @param {{
 *   home_team_name?: string
 *   away_team_name?: string
 *   home_team_color?: string
 *   away_team_color?: string
 *   bonus_foul_limit?: number
 * }} updates
 */
export async function updateGame(gameId, controlToken, updates) {
  const { error } = await supabase.rpc('update_game_with_token', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
    p_updates: updates,
  })

  if (error) {
    throw error
  }
}

/**
 * Pontua.
 *
 * Cada ação da partida é uma transação no banco: ela confere a permissão,
 * trava a linha do jogo, calcula o novo valor e grava o evento do log junto.
 * Por isso o cliente manda a variação (`+2`) e não o resultado — dois
 * operadores ao mesmo tempo somam, em vez de um sobrescrever o outro.
 *
 * @param {string} gameId
 * @param {string | null} controlToken
 * @param {import('../types/game').TeamSide} team
 * @param {number} points de -3 a 3, sem zero
 */
export async function scorePoints(gameId, controlToken, team, points) {
  const { error } = await supabase.rpc('score_points', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
    p_team: team,
    p_points: points,
  })

  if (error) {
    throw error
  }
}

/**
 * @param {string} gameId
 * @param {string | null} controlToken
 * @param {import('../types/game').TeamSide} team
 * @param {number} delta
 */
export async function addFouls(gameId, controlToken, team, delta) {
  const { error } = await supabase.rpc('add_fouls', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
    p_team: team,
    p_delta: delta,
  })

  if (error) {
    throw error
  }
}

/**
 * Avança ou volta um período. A regra FIBA de zerar faltas e a entrada na
 * prorrogação (cronômetro do OT, parado) ficam no banco.
 *
 * @param {string} gameId
 * @param {string | null} controlToken
 * @param {'next' | 'previous'} direction
 */
export async function changePeriod(gameId, controlToken, direction) {
  const { error } = await supabase.rpc('change_period', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
    p_direction: direction,
  })

  if (error) {
    throw error
  }
}

/**
 * Cronômetro. A marcação de tempo vem do `now()` do servidor, então todas as
 * telas contam a partir do mesmo instante.
 *
 * @param {'start' | 'stop' | 'reset'} action
 * @param {string} gameId
 * @param {string | null} controlToken
 */
export async function controlClock(action, gameId, controlToken) {
  const { error } = await supabase.rpc(`${action}_clock`, {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
  })

  if (error) {
    throw error
  }
}

/**
 * Ajuste manual do tempo, só com o cronômetro parado.
 *
 * @param {string} gameId
 * @param {string | null} controlToken
 * @param {number} seconds
 */
export async function setClock(gameId, controlToken, seconds) {
  const { error } = await supabase.rpc('set_clock', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
    p_seconds: seconds,
  })

  if (error) {
    throw error
  }
}

/**
 * Desfaz a última pontuação ou falta que ainda não foi desfeita.
 *
 * @param {string} gameId
 * @param {string | null} controlToken
 */
export async function undoLastAction(gameId, controlToken) {
  const { error } = await supabase.rpc('undo_last_action', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
  })

  if (error) {
    throw error
  }
}

/**
 * Finaliza o jogo, congela o placar final e registra o evento.
 *
 * @param {string} gameId
 * @param {string | null} controlToken
 */
export async function finishGame(gameId, controlToken) {
  const { error } = await supabase.rpc('finish_game_with_token', {
    p_game_id: gameId,
    p_control_token: controlToken ?? null,
  })

  if (error) {
    throw error
  }
}

/**
 * Jogos do usuário logado, mais recentes primeiro.
 *
 * @param {{ status?: import('../types/game').GameStatus }} [options]
 * @returns {Promise<import('../types/game').Game[]>}
 */
export async function fetchMyGames(options = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return []
  }

  let query = supabase.from('games').select('*').eq('user_id', session.user.id)

  if (options.status) {
    query = query.eq('status', options.status)
  }

  const { data, error } = await query.order('created_at', {
    ascending: false,
  })

  if (error) {
    throw error
  }

  return data || []
}

/**
 * Jogos finalizados do usuário logado, do mais recente para o mais antigo.
 *
 * @returns {Promise<import('../types/game').Game[]>}
 */
export async function fetchMyFinishedGames() {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return []
  }

  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('user_id', session.user.id)
    .eq('status', 'finished')
    .order('finished_at', { ascending: false })

  if (error) {
    throw error
  }

  return data || []
}
