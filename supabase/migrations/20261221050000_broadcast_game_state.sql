-- O tempo real do placar passa a sair por broadcast
--
-- Por que mudar: `postgres_changes` só entrega a linha que o papel do
-- assinante poderia ler por SELECT. Como quem assiste o placar é anônimo,
-- isso obriga a manter `games` legível por `anon` — e leitura aberta por
-- linha é leitura aberta para listar tudo, de todo mundo. Enquanto o fanout
-- depender da política de SELECT, não há como fechar a listagem.
--
-- Com broadcast, a entrega deixa de depender da tabela: o gatilho publica num
-- tópico por jogo e a autorização passa a ser por tópico, em
-- `realtime.messages`. Quem assiste precisa saber o id do jogo, que é o mesmo
-- segredo de hoje, e não ganha com isso nenhum jeito de descobrir outros ids.
--
-- Esta migração é aditiva de propósito. Ela adiciona o broadcast e a leitura
-- por função, mas NÃO fecha o SELECT: o app em produção ainda usa
-- postgres_changes, e banco e app compartilham o mesmo projeto. Fechar é a
-- migração seguinte, que só deve ser aplicada depois que a versão nova do app
-- estiver no ar.

-- 1. A forma do estado público -------------------------------------------
--
-- Uma fonte só para a leitura inicial e para o broadcast, para as duas nunca
-- divergirem. `user_id` fica de fora: é o que liga o jogo a uma conta, e o
-- placar não precisa dele para desenhar nada.

CREATE OR REPLACE FUNCTION public_game_state(p_game games)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT to_jsonb(p_game) - 'user_id';
$$;

COMMENT ON FUNCTION public_game_state(games) IS
  'Estado do jogo como o público pode vê-lo: a linha inteira menos user_id.';

-- 2. Leitura por id --------------------------------------------------------
--
-- Substitui o SELECT direto na tabela. Devolve um jogo só, o pedido, então
-- não existe versão sem filtro para listar os outros.
--
-- `is_owner` é resolvido aqui, e não dentro do estado, porque depende de quem
-- pergunta. No broadcast ele seria o dono da *ação*, não o de quem recebe, e
-- a tela de quem assiste passaria a se achar dona do jogo.

CREATE OR REPLACE FUNCTION get_public_game(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_game games;
BEGIN
  SELECT * INTO v_game FROM games WHERE id = p_game_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Jogo não encontrado' USING errcode = 'P0002';
  END IF;

  -- coalesce porque auth.uid() é nulo para quem não tem conta, e
  -- `true AND null` daria null: um booleano que às vezes não é booleano.
  RETURN public_game_state(v_game) || jsonb_build_object(
    'is_owner', coalesce(v_game.user_id = auth.uid(), false)
  );
END;
$$;

REVOKE ALL ON FUNCTION get_public_game(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_public_game(uuid) TO anon, authenticated;

-- 3. O gatilho que publica -------------------------------------------------
--
-- O envio vai dentro de um bloco que engole qualquer erro: o fanout é entrega
-- de melhor esforço e não pode derrubar a ação de quem está na mesa. O placar
-- no banco é a verdade, e o app relê a linha ao reassinar e ao voltar do
-- segundo plano.
--
-- Só UPDATE: INSERT acontece antes de alguém abrir a tela, e DELETE não tinha
-- tratamento no cliente nem com postgres_changes.

CREATE OR REPLACE FUNCTION broadcast_game_state()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    PERFORM realtime.send(
      public_game_state(NEW),
      'state',
      'game:' || NEW.id::text,
      true
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS games_broadcast_state ON games;

CREATE TRIGGER games_broadcast_state
  AFTER UPDATE ON games
  FOR EACH ROW
  EXECUTE FUNCTION broadcast_game_state();

-- 4. Quem pode escutar -----------------------------------------------------
--
-- `realtime.messages` não tinha política nenhuma, então nenhum canal privado
-- funcionava. Os exemplos da Supabase liberam só `authenticated`; aqui quem
-- assiste a transmissão não tem conta, então `anon` entra junto.
--
-- Só SELECT: receber, nunca enviar. Sem política de INSERT ninguém consegue
-- publicar no tópico de um jogo e injetar um placar falso na tela de quem
-- está assistindo.

DROP POLICY IF EXISTS "game_state_broadcast_read" ON realtime.messages;

CREATE POLICY "game_state_broadcast_read"
  ON realtime.messages FOR SELECT
  TO anon, authenticated
  USING (
    realtime.messages.extension = 'broadcast'
    AND (SELECT realtime.topic()) LIKE 'game:%'
  );
