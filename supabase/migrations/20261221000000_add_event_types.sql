-- Novos tipos de evento: ajuste manual do cronômetro e desfazer.
--
-- Os valores entram sozinhos neste arquivo porque o Postgres não deixa usar
-- um valor de enum na mesma transação em que ele é adicionado, e o CLI do
-- Supabase roda cada migração em uma transação. As funções que gravam estes
-- eventos ficam na migração seguinte.

ALTER TYPE game_event_type ADD VALUE IF NOT EXISTS 'clock_set';
ALTER TYPE game_event_type ADD VALUE IF NOT EXISTS 'undo';
