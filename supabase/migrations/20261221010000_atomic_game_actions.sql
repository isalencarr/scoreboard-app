-- Cada ação do placar vira uma transação do banco.
--
-- Antes, marcar uma cesta eram duas chamadas de rede: o cliente gravava o
-- estado e depois o evento. Falhando a segunda, o placar mudava e o log
-- perdia a ação. Pior, o placar novo vinha somado no navegador a partir da
-- cópia que ele tinha da linha, então dois operadores (ou um toque duplo
-- durante atraso do tempo real) sobrescreviam um ao outro.
--
-- Agora existe uma função por ação de domínio. Ela confere a permissão,
-- trava a linha do jogo, calcula no banco e grava estado e evento juntos.
-- O horário do cronômetro passa a ser o `now()` do servidor, e não o relógio
-- do celular de quem opera.

-- 1. Marca de evento desfeito ---------------------------------------------

ALTER TABLE game_events
  ADD COLUMN undone_at timestamptz;

COMMENT ON COLUMN game_events.undone_at IS
  'Quando a ação foi desfeita por undo_last_action. O evento continua no '
  'log: desfazer não apaga história.';

-- 2. Trava compartilhada ---------------------------------------------------
--
-- Toda ação começa igual: confere quem está pedindo, trava a linha até o fim
-- da transação e recusa jogo já finalizado. Não é exposta a ninguém — seria
-- um oráculo para testar control_tokens, como can_control_game.

CREATE OR REPLACE FUNCTION lock_game_for_control(
  p_game_id uuid,
  p_control_token uuid
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
BEGIN
  IF NOT can_control_game(p_game_id, p_control_token) THEN
    RAISE EXCEPTION 'Sem permissão para controlar este jogo'
      USING errcode = '42501';
  END IF;

  SELECT * INTO v_game FROM games WHERE id = p_game_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Jogo não encontrado' USING errcode = 'P0002';
  END IF;

  IF v_game.status = 'finished' THEN
    RAISE EXCEPTION 'Este jogo já foi finalizado' USING errcode = '42501';
  END IF;

  RETURN v_game;
END;
$$;

REVOKE ALL ON FUNCTION lock_game_for_control(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

-- 3. Pontuação e faltas ----------------------------------------------------

CREATE OR REPLACE FUNCTION score_points(
  p_game_id uuid,
  p_control_token uuid,
  p_team team_side,
  p_points integer
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_previous integer;
  v_new integer;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  IF p_points = 0 OR abs(p_points) > 3 THEN
    RAISE EXCEPTION 'Pontuação inválida: %', p_points USING errcode = '22023';
  END IF;

  v_previous := CASE WHEN p_team = 'home'
    THEN v_game.home_score ELSE v_game.away_score END;
  v_new := GREATEST(0, v_previous + p_points);

  UPDATE games SET
    home_score = CASE WHEN p_team = 'home' THEN v_new ELSE home_score END,
    away_score = CASE WHEN p_team = 'away' THEN v_new ELSE away_score END,
    -- A primeira cesta põe o jogo no ar.
    status = CASE WHEN status = 'upcoming' THEN 'live'::game_status ELSE status END
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  INSERT INTO game_events (game_id, type, team, value, payload)
  VALUES (
    p_game_id, 'score', p_team, p_points,
    jsonb_build_object('previous_score', v_previous, 'new_score', v_new)
  );

  RETURN v_game;
END;
$$;

CREATE OR REPLACE FUNCTION add_fouls(
  p_game_id uuid,
  p_control_token uuid,
  p_team team_side,
  p_delta integer
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_previous integer;
  v_new integer;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  IF p_delta = 0 OR abs(p_delta) > 5 THEN
    RAISE EXCEPTION 'Variação de faltas inválida: %', p_delta
      USING errcode = '22023';
  END IF;

  v_previous := CASE WHEN p_team = 'home'
    THEN v_game.home_fouls ELSE v_game.away_fouls END;
  v_new := GREATEST(0, v_previous + p_delta);

  UPDATE games SET
    home_fouls = CASE WHEN p_team = 'home' THEN v_new ELSE home_fouls END,
    away_fouls = CASE WHEN p_team = 'away' THEN v_new ELSE away_fouls END
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  INSERT INTO game_events (game_id, type, team, value, payload)
  VALUES (
    p_game_id, 'foul', p_team, p_delta,
    jsonb_build_object('previous_fouls', v_previous, 'new_fouls', v_new)
  );

  RETURN v_game;
END;
$$;

-- 4. Período ---------------------------------------------------------------
--
-- A regra FIBA fica aqui, não no botão: faltas coletivas zeram ao avançar
-- para um quarto da regulamentação, e cada prorrogação estende o 4º quarto,
-- então entrar no OT (ou passar de um OT para outro) mantém a contagem e
-- começa com o cronômetro cheio da prorrogação, parado.
--
-- Isso também encerra o botão "OT" do controle, que era inalcançável: avançar
-- período já era o único caminho para a prorrogação, mas não acertava o
-- cronômetro.

CREATE OR REPLACE FUNCTION change_period(
  p_game_id uuid,
  p_control_token uuid,
  p_direction text
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_to integer;
  v_overtime boolean;
  v_reset_fouls boolean;
  v_entering_overtime boolean;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  IF p_direction NOT IN ('next', 'previous') THEN
    RAISE EXCEPTION 'Direção inválida: %', p_direction USING errcode = '22023';
  END IF;

  v_to := v_game.period + CASE WHEN p_direction = 'next' THEN 1 ELSE -1 END;

  IF v_to < 1 THEN
    RAISE EXCEPTION 'O jogo já está no primeiro período'
      USING errcode = '22023';
  END IF;

  v_overtime := v_to > v_game.total_periods;
  v_reset_fouls := p_direction = 'next' AND v_to <= v_game.total_periods;
  v_entering_overtime := p_direction = 'next' AND v_overtime;

  UPDATE games SET
    period = v_to,
    is_overtime = v_overtime,
    home_fouls = CASE WHEN v_reset_fouls THEN 0 ELSE home_fouls END,
    away_fouls = CASE WHEN v_reset_fouls THEN 0 ELSE away_fouls END,
    clock_running = CASE WHEN v_entering_overtime THEN false ELSE clock_running END,
    clock_seconds = CASE WHEN v_entering_overtime
      THEN overtime_duration_seconds ELSE clock_seconds END,
    clock_updated_at = CASE WHEN v_entering_overtime THEN now() ELSE clock_updated_at END
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  -- Um evento por ação, para que desfazer e o log andem juntos.
  INSERT INTO game_events (game_id, type, value, payload)
  VALUES (
    p_game_id,
    CASE WHEN v_entering_overtime
      THEN 'overtime_start'::game_event_type
      ELSE 'period_change'::game_event_type END,
    v_to,
    jsonb_build_object(
      'direction', p_direction,
      'previous_period', v_game.period - CASE WHEN p_direction = 'next' THEN 1 ELSE -1 END,
      'fouls_reset', v_reset_fouls,
      'clock_reset', v_entering_overtime
    )
  );

  RETURN v_game;
END;
$$;

-- 5. Cronômetro ------------------------------------------------------------
--
-- O tempo restante é derivado de clock_seconds + clock_updated_at, e a
-- marcação agora vem do servidor. Antes vinha do `new Date()` do navegador
-- de quem operava, então relógio de celular atrasado deixava a tela da
-- transmissão e a mesa com tempos diferentes.

CREATE OR REPLACE FUNCTION start_clock(
  p_game_id uuid,
  p_control_token uuid
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  IF v_game.clock_running THEN
    RETURN v_game;
  END IF;

  IF v_game.clock_seconds <= 0 THEN
    RAISE EXCEPTION 'O cronômetro está zerado' USING errcode = '22023';
  END IF;

  UPDATE games SET
    clock_running = true,
    clock_updated_at = now(),
    status = CASE WHEN status = 'upcoming' THEN 'live'::game_status ELSE status END
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  INSERT INTO game_events (game_id, type, value)
  VALUES (p_game_id, 'clock_start', v_game.clock_seconds);

  RETURN v_game;
END;
$$;

CREATE OR REPLACE FUNCTION stop_clock(
  p_game_id uuid,
  p_control_token uuid
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_remaining integer;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  IF NOT v_game.clock_running THEN
    RETURN v_game;
  END IF;

  v_remaining := GREATEST(0, LEAST(
    v_game.clock_seconds,
    round(v_game.clock_seconds - EXTRACT(EPOCH FROM (now() - v_game.clock_updated_at)))
  ))::integer;

  UPDATE games SET
    clock_running = false,
    clock_seconds = v_remaining,
    clock_updated_at = now()
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  INSERT INTO game_events (game_id, type, value)
  VALUES (p_game_id, 'clock_stop', v_remaining);

  RETURN v_game;
END;
$$;

CREATE OR REPLACE FUNCTION reset_clock(
  p_game_id uuid,
  p_control_token uuid
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_base integer;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  v_base := CASE WHEN v_game.is_overtime
    THEN v_game.overtime_duration_seconds
    ELSE v_game.period_duration_seconds END;

  UPDATE games SET
    clock_running = false,
    clock_seconds = v_base,
    clock_updated_at = now()
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  INSERT INTO game_events (game_id, type, value)
  VALUES (p_game_id, 'clock_reset', v_base);

  RETURN v_game;
END;
$$;

CREATE OR REPLACE FUNCTION set_clock(
  p_game_id uuid,
  p_control_token uuid,
  p_seconds integer
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_previous integer;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  IF p_seconds IS NULL OR p_seconds < 0 OR p_seconds > 7200 THEN
    RAISE EXCEPTION 'Tempo fora do intervalo permitido' USING errcode = '22023';
  END IF;

  -- Ajustar com o cronômetro correndo reiniciaria a contagem a partir de
  -- agora e confundiria quem está vendo; o controle já desabilita o campo.
  IF v_game.clock_running THEN
    RAISE EXCEPTION 'Pause o cronômetro antes de ajustar o tempo'
      USING errcode = '22023';
  END IF;

  v_previous := v_game.clock_seconds;

  UPDATE games SET
    clock_seconds = p_seconds,
    clock_updated_at = now()
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  INSERT INTO game_events (game_id, type, value, payload)
  VALUES (
    p_game_id, 'clock_set', p_seconds,
    jsonb_build_object('previous_seconds', v_previous, 'new_seconds', p_seconds)
  );

  RETURN v_game;
END;
$$;

-- 6. Desfazer --------------------------------------------------------------
--
-- Desfaz a última pontuação ou falta ainda não desfeita. O erro de quem
-- opera no celular é o toque errado, e corrigir marcando o inverso dobra o
-- log e exige raciocínio no meio do jogo.
--
-- Só pontuação e falta: desfazer cronômetro ou período exigiria guardar o
-- estado anterior inteiro, e meio desfeito é pior que não desfeito.

CREATE OR REPLACE FUNCTION undo_last_action(
  p_game_id uuid,
  p_control_token uuid
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_event game_events;
BEGIN
  v_game := lock_game_for_control(p_game_id, p_control_token);

  SELECT * INTO v_event
  FROM game_events
  WHERE game_id = p_game_id
    AND undone_at IS NULL
    AND type IN ('score', 'foul')
  ORDER BY created_at DESC, id DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nenhuma pontuação ou falta para desfazer'
      USING errcode = 'P0002';
  END IF;

  IF v_event.type = 'score' THEN
    UPDATE games SET
      home_score = CASE WHEN v_event.team = 'home'
        THEN GREATEST(0, home_score - v_event.value) ELSE home_score END,
      away_score = CASE WHEN v_event.team = 'away'
        THEN GREATEST(0, away_score - v_event.value) ELSE away_score END
    WHERE id = p_game_id
    RETURNING * INTO v_game;
  ELSE
    UPDATE games SET
      home_fouls = CASE WHEN v_event.team = 'home'
        THEN GREATEST(0, home_fouls - v_event.value) ELSE home_fouls END,
      away_fouls = CASE WHEN v_event.team = 'away'
        THEN GREATEST(0, away_fouls - v_event.value) ELSE away_fouls END
    WHERE id = p_game_id
    RETURNING * INTO v_game;
  END IF;

  UPDATE game_events SET undone_at = now() WHERE id = v_event.id;

  INSERT INTO game_events (game_id, type, team, value, payload)
  VALUES (
    p_game_id, 'undo', v_event.team, v_event.value,
    jsonb_build_object('undone_event_id', v_event.id, 'undone_type', v_event.type)
  );

  RETURN v_game;
END;
$$;

-- 7. Permissões das novas funções ------------------------------------------
--
-- Quem opera pode não ter conta, então anon executa; a permissão real é
-- conferida dentro, pelo control_token ou pela posse.

REVOKE ALL ON FUNCTION score_points(uuid, uuid, team_side, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION add_fouls(uuid, uuid, team_side, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION change_period(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION start_clock(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION stop_clock(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION reset_clock(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION set_clock(uuid, uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION undo_last_action(uuid, uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION score_points(uuid, uuid, team_side, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION add_fouls(uuid, uuid, team_side, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION change_period(uuid, uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION start_clock(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION stop_clock(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION reset_clock(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION set_clock(uuid, uuid, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION undo_last_action(uuid, uuid) TO anon, authenticated;
