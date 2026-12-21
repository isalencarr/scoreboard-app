-- A publicação do Realtime passa a existir no repositório
--
-- `game_events` e `games` foram adicionadas à publicação `supabase_realtime`
-- pelo painel, e nenhuma migração registrava isso. Quem recriasse o banco a
-- partir de `supabase/migrations/` ficava com um app mudo: o log não
-- atualizava sozinho na área do dono e nada no erro apontava a causa.
--
-- Só `game_events` é garantida aqui. O estado do jogo saiu de
-- `postgres_changes` e vai por broadcast, que não depende de publicação; a
-- entrada de `games` continua de pé porque o app em produção ainda pode estar
-- na versão anterior, e sai junto com a leitura pública.
--
-- A publicação é objeto do projeto, não do schema: num banco novo do Supabase
-- ela já existe. O bloco cobre os dois casos sem supor qual é.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'game_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE game_events;
  END IF;
END $$;
