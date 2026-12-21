-- O log passa a ter uma fonte só, e forma conferida
--
-- 1. Quem escreve
--
-- A política de inserção deixava o dono autenticado gravar qualquer evento
-- direto na tabela: tipo, valor e payload à escolha. Desde que cada ação
-- virou transação no banco, nada no app usa esse caminho, e mantê-lo aberto
-- significa que o log pode receber um "jogo finalizado 99 x 0" que nunca
-- aconteceu. Agora só as funções SECURITY DEFINER escrevem no log.
--
-- 2. Que forma
--
-- O payload era jsonb livre e cada lugar escrevia as chaves que queria. Isso
-- passou a importar quando o desfazer virou funcionalidade: ele lê
-- previous_score e previous_fouls para reverter, então uma pontuação gravada
-- sem essas chaves não é desfeita e o operador descobre no meio do jogo.
--
-- A constraint entra como NOT VALID de propósito. O log em produção tem
-- eventos do cliente antigo, com outro formato, e eles são história: vale
-- garantir a forma do que entra daqui para frente sem reescrever o passado.

DROP POLICY IF EXISTS "game_events_owner_insert" ON game_events;

ALTER TABLE game_events
  ADD CONSTRAINT game_events_payload_shape CHECK (
    CASE type
      WHEN 'score' THEN
        team IS NOT NULL AND value IS NOT NULL
        AND payload ? 'previous_score' AND payload ? 'new_score'
      WHEN 'foul' THEN
        team IS NOT NULL AND value IS NOT NULL
        AND payload ? 'previous_fouls' AND payload ? 'new_fouls'
      WHEN 'period_change' THEN
        value IS NOT NULL
        AND payload ? 'direction' AND payload ? 'fouls_reset'
      WHEN 'overtime_start' THEN
        value IS NOT NULL
        AND payload ? 'direction' AND payload ? 'fouls_reset'
      WHEN 'clock_start' THEN value IS NOT NULL
      WHEN 'clock_stop' THEN value IS NOT NULL
      WHEN 'clock_reset' THEN value IS NOT NULL
      WHEN 'clock_set' THEN
        value IS NOT NULL
        AND payload ? 'previous_seconds' AND payload ? 'new_seconds'
      WHEN 'undo' THEN
        payload ? 'undone_event_id' AND payload ? 'undone_type'
      WHEN 'team_edit' THEN
        payload <> '{}'::jsonb
      WHEN 'game_finished' THEN
        payload ? 'final_home_score' AND payload ? 'final_away_score'
      -- Tipo novo de evento passa sem conferência até entrar nesta lista.
      -- Preferir isso a barrar: a lista esquecida derrubaria a ação em
      -- produção, e o que depende da forma é o desfazer, acima.
      ELSE true
    END
  ) NOT VALID;

COMMENT ON CONSTRAINT game_events_payload_shape ON game_events IS
  'Chaves que cada tipo de evento precisa ter. NOT VALID: o log anterior a '
  'esta migração tem eventos gravados pelo cliente, com outro formato.';
