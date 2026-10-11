-- ---------------------------------------------------------------------------
-- Acervo+ : limpeza unica do busca_log
--
-- Ate 26/09/2026 a busca gravava uma linha a cada pausa na digitacao ("c",
-- "ci", "cie", "ciencias"...) e tambem as consultas da equipe na gestao. O
-- servidor agora grava so o termo final e ignora a equipe. Este script aplica
-- a mesma regra ao historico antigo:
--
--   1. apaga as buscas feitas por contas de bibliotecario ou admin;
--   2. apaga cada busca que foi continuada ou apagada pela mesma pessoa em ate
--      30 segundos, mantendo so a ultima de cada sequencia.
--
-- Faca backup antes. Uso:
--   mysql -u root -p --default-character-set=utf8mb4 acervo_mais < sql/05_limpar_busca_log.sql
-- ---------------------------------------------------------------------------

DELETE b
  FROM busca_log b
  JOIN usuario u ON u.id = b.usuario_id
 WHERE u.perfil IN ('bibliotecario', 'admin');

DELETE b1
  FROM busca_log b1
  JOIN busca_log b2
    ON b2.id > b1.id
   AND b2.usuario_id <=> b1.usuario_id
   AND b2.criado_em BETWEEN b1.criado_em AND b1.criado_em + INTERVAL 30 SECOND
   AND (LEFT(b2.termo_normalizado, CHAR_LENGTH(b1.termo_normalizado)) = b1.termo_normalizado
        OR LEFT(b1.termo_normalizado, CHAR_LENGTH(b2.termo_normalizado)) = b2.termo_normalizado);

SELECT COUNT(*) AS buscas_restantes FROM busca_log;
