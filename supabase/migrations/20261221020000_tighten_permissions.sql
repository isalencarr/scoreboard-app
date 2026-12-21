-- Fecha o que o control_token podia fazer e o que o anônimo podia ler.
--
-- Com uma função por ação de domínio, o operador não precisa mais de um
-- caminho genérico de escrita. update_game_with_token passa a cuidar só da
-- aparência e da regra de bônus; placar, faltas, período, cronômetro e
-- status saem da lista. Em especial o status: dava para marcar 'finished'
-- por fora de finish_game_with_token, sem congelar o placar final e sem o
-- evento de encerramento.

-- 1. update_game_with_token vira edição de ficha ---------------------------

CREATE OR REPLACE FUNCTION update_game_with_token(
  p_game_id uuid,
  p_control_token uuid,
  p_updates jsonb
)
RETURNS games
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
  v_before games;
BEGIN
  IF NOT can_control_game(p_game_id, p_control_token) THEN
    RAISE EXCEPTION 'Sem permissão para controlar este jogo'
      USING errcode = '42501';
  END IF;

  SELECT * INTO v_before FROM games WHERE id = p_game_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Jogo não encontrado' USING errcode = 'P0002';
  END IF;

  -- Nomes, cores e limite de bônus. O estado da partida só muda pelas
  -- funções de ação (score_points, add_fouls, change_period, *_clock).
  UPDATE games SET
    home_team_name  = COALESCE(p_updates->>'home_team_name', home_team_name),
    away_team_name  = COALESCE(p_updates->>'away_team_name', away_team_name),
    home_team_color = COALESCE(p_updates->>'home_team_color', home_team_color),
    away_team_color = COALESCE(p_updates->>'away_team_color', away_team_color),
    bonus_foul_limit = COALESCE(
      (p_updates->>'bonus_foul_limit')::integer,
      bonus_foul_limit
    )
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  -- O evento entra na mesma transação da mudança: antes o cliente gravava o
  -- log em uma segunda chamada, que podia falhar sozinha.
  IF (v_before.home_team_name, v_before.away_team_name, v_before.home_team_color,
      v_before.away_team_color, v_before.bonus_foul_limit)
     IS DISTINCT FROM
     (v_game.home_team_name, v_game.away_team_name, v_game.home_team_color,
      v_game.away_team_color, v_game.bonus_foul_limit)
  THEN
    INSERT INTO game_events (game_id, type, payload)
    VALUES (
      p_game_id,
      'team_edit',
      jsonb_strip_nulls(jsonb_build_object(
        'home_team_name', CASE WHEN v_before.home_team_name IS DISTINCT FROM v_game.home_team_name
          THEN jsonb_build_object('from', v_before.home_team_name, 'to', v_game.home_team_name) END,
        'away_team_name', CASE WHEN v_before.away_team_name IS DISTINCT FROM v_game.away_team_name
          THEN jsonb_build_object('from', v_before.away_team_name, 'to', v_game.away_team_name) END,
        'home_team_color', CASE WHEN v_before.home_team_color IS DISTINCT FROM v_game.home_team_color
          THEN jsonb_build_object('from', v_before.home_team_color, 'to', v_game.home_team_color) END,
        'away_team_color', CASE WHEN v_before.away_team_color IS DISTINCT FROM v_game.away_team_color
          THEN jsonb_build_object('from', v_before.away_team_color, 'to', v_game.away_team_color) END,
        'bonus_foul_limit', CASE WHEN v_before.bonus_foul_limit IS DISTINCT FROM v_game.bonus_foul_limit
          THEN jsonb_build_object('from', v_before.bonus_foul_limit, 'to', v_game.bonus_foul_limit) END
      ))
    );
  END IF;

  RETURN v_game;
END;
$$;

REVOKE ALL ON FUNCTION update_game_with_token(uuid, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION update_game_with_token(uuid, uuid, jsonb)
  TO anon, authenticated;

-- 2. O log de eventos sai da leitura pública -------------------------------
--
-- A política era `USING (true)`, então qualquer um com a chave anônima —
-- que viaja no pacote do front — baixava o histórico de todos os jogos de
-- todo mundo. O log só é lido na área do dono; o placar público não usa.
-- As funções de ação são SECURITY DEFINER e gravam sem depender disto.

DROP POLICY IF EXISTS "game_events_public_read" ON game_events;

CREATE POLICY "game_events_owner_read"
  ON game_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM games
      WHERE games.id = game_events.game_id
        AND games.user_id = auth.uid()
    )
  );

-- `games` segue com leitura pública de propósito: o placar existe para ser
-- transmitido e o tempo real do Supabase confere a mesma política para
-- entregar as mudanças ao público. Quem tem a chave anônima consegue listar
-- os jogos (nomes de time e horários) — é o preço de não ter servidor
-- próprio, e está aceito conscientemente neste tamanho.

-- 3. Girar o token de controle ---------------------------------------------
--
-- O QR code do controle circula em grupo de time e não havia como revogar.
-- Só o dono gira, e o token antigo para de valer na hora.

CREATE OR REPLACE FUNCTION rotate_control_token(p_game_id uuid)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_token uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM games
    WHERE id = p_game_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Só o dono do jogo pode gerar um novo link de controle'
      USING errcode = '42501';
  END IF;

  UPDATE game_control_tokens
  SET token = uuid_generate_v4(), created_at = now()
  WHERE game_id = p_game_id
  RETURNING token INTO v_token;

  RETURN v_token;
END;
$$;

REVOKE ALL ON FUNCTION rotate_control_token(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rotate_control_token(uuid) TO authenticated;

-- 4. Teto de criação de jogos ----------------------------------------------
--
-- Não substitui limite de requisição de verdade, que precisaria de outra
-- camada; evita só que uma conta (ou um script com a chave anônima e uma
-- sessão) encha a tabela sem ninguém perceber.

CREATE OR REPLACE FUNCTION enforce_game_creation_rate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF (
    SELECT count(*) FROM games
    WHERE user_id = NEW.user_id
      AND created_at > now() - interval '1 hour'
  ) >= 20 THEN
    RAISE EXCEPTION 'Muitos jogos criados na última hora. Tente mais tarde.'
      USING errcode = '53400';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER games_creation_rate
  BEFORE INSERT ON games
  FOR EACH ROW
  EXECUTE FUNCTION enforce_game_creation_rate();

-- 5. A escrita avulsa no log sai -------------------------------------------
--
-- add_game_event_with_token existia para o cliente gravar o evento numa
-- segunda chamada, depois de mudar o estado. Agora cada ação grava o seu
-- evento na mesma transação, e deixar a função de pé daria a quem tem o
-- token um jeito de encher o log com eventos que nunca aconteceram.

DROP FUNCTION IF EXISTS add_game_event_with_token(
  uuid, uuid, game_event_type, team_side, integer, jsonb
);
