-- Teto de ações por jogo
--
-- Criar jogo já tinha teto; operar não tinha nenhum. Quem está com o token
-- de controle podia chamar as funções de ação em sequência à vontade, e no
-- plano gratuito isso vira custo e ruído no log antes de qualquer alarme.
--
-- O teto mora num trigger de inserção no log, não dentro de cada função:
-- toda ação grava o seu evento na mesma transação, então uma peça só cobre
-- as oito que existem hoje, a edição de ficha e as que vierem depois.
--
-- 40 ações em 10 segundos é folgado para a mesa — são quatro por segundo,
-- e nem dois operadores juntos chegam lá — e corta por ordens de grandeza
-- o que um script faria. Não substitui limite de requisição de verdade,
-- que precisaria de outra camada.

CREATE OR REPLACE FUNCTION enforce_game_action_rate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (
    SELECT count(*) FROM game_events
    WHERE game_id = NEW.game_id
      AND created_at > now() - interval '10 seconds'
  ) >= 40 THEN
    RAISE EXCEPTION 'Muitas ações seguidas neste jogo. Espere alguns segundos.'
      USING errcode = '53400';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER game_events_action_rate
  BEFORE INSERT ON game_events
  FOR EACH ROW
  EXECUTE FUNCTION enforce_game_action_rate();
