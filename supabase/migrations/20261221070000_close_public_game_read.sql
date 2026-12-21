-- A leitura de games deixa de ser pública
--
-- ATENÇÃO À ORDEM. Esta migração só pode ser aplicada DEPOIS que a versão do
-- app que lê por `get_public_game` e assina broadcast estiver em produção.
-- Banco e app compartilham o mesmo projeto Supabase: aplicar antes deixa o
-- placar público sem leitura e sem tempo real até a publicação sair.
--
-- O que muda: `games_public_read` era `USING (true)`, então qualquer um com a
-- chave anônima — que está no pacote do front — listava os jogos de todo
-- mundo, com nome de time e horário. Agora a tabela só é lida pelo dono; o
-- público lê um jogo por vez, por id, pela função.
--
-- De quebra, saem privilégios que o Supabase concede por padrão e que esta
-- aplicação nunca usou. TRUNCATE não passa por RLS, e embora o PostgREST não
-- exponha caminho para ele, um privilégio que ninguém usa não devia existir.

DROP POLICY IF EXISTS "games_public_read" ON games;

DROP POLICY IF EXISTS "games_owner_read" ON games;

CREATE POLICY "games_owner_read"
  ON games FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- `anon` perde a tabela inteira: quem opera sem conta escreve pelas funções
-- SECURITY DEFINER, que rodam como dono e não dependem destes privilégios.
-- O RLS já barrava a escrita por falta de política, mas um privilégio que
-- ninguém usa só espera uma policy escrita por engano.
REVOKE ALL ON TABLE games FROM anon;

-- O dono escreve pela RLS, então ficam SELECT, INSERT, UPDATE e DELETE.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON TABLE games FROM authenticated;

COMMENT ON POLICY "games_owner_read" ON games IS
  'Só o dono lê a tabela. O público lê um jogo por id em get_public_game, e '
  'acompanha as mudanças por broadcast, sem precisar de SELECT.';

-- `games` sai da publicação do Realtime: o estado vai por broadcast, e sem
-- SELECT para `anon` a replicação da tabela não tem mais a quem servir.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'games'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE games;
  END IF;
END $$;
