-- -------------------------------------------------------------------------
-- Acervo+ : agrupamento provisorio de areas por curso
--
-- Proposta de partida, portada do prototipo. A bibliografia real de cada
-- curso vem das coordenacoes e nao existe nos relatorios do acervo, que so
-- registram a area do conhecimento. Corrigir aqui NAO exige mexer no codigo:
-- basta alterar as linhas de curso_area.
--
-- Areas citadas que nao existem na base sao simplesmente ignoradas pelo
-- INSERT ... SELECT, entao o arquivo roda mesmo com o acervo incompleto.
-- -------------------------------------------------------------------------

INSERT INTO curso (nome) VALUES
  ('Administração'),
  ('Análise e Desenvolvimento de Sistemas'),
  ('Ciência da Computação'),
  ('Ciências Contábeis'),
  ('Direito'),
  ('Estética e Cosmética'),
  ('Fisioterapia'),
  ('Gastronomia'),
  ('Jornalismo e Comunicação'),
  ('Moda e Design'),
  ('Pedagogia e Educação'),
  ('Psicologia'),
  ('Serviço Social'),
  ('Turismo e Eventos')
ON CONFLICT (nome) DO NOTHING;

INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Administração' AND a.nome IN ('ADMINISTRAÇÃO', 'ECONOMIA', 'CONTABILIDADE', 'ESTATÍSTICA', 'MATEMÁTICA', 'COMÉRCIO, COMUNICAÇÃO E TRANSPORTE', 'ÉTICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Análise e Desenvolvimento de Sistemas' AND a.nome IN ('INFORMÁTICA', 'MATEMÁTICA', 'ESTATÍSTICA', 'ENGENHARIA', 'FÍSICA', 'ADMINISTRAÇÃO')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Ciência da Computação' AND a.nome IN ('INFORMÁTICA', 'MATEMÁTICA', 'ESTATÍSTICA', 'ENGENHARIA', 'FÍSICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Ciências Contábeis' AND a.nome IN ('CONTABILIDADE', 'ADMINISTRAÇÃO', 'ECONOMIA', 'DIREITO', 'ESTATÍSTICA', 'MATEMÁTICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Direito' AND a.nome IN ('DIREITO', 'ÉTICA', 'CIÊNCIAS SOCIAIS - SOCIOLOGIA', 'FILOSOFIA', 'OBRAS DE REFERÊNCIAS')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Estética e Cosmética' AND a.nome IN ('ESTÉTICA', 'MODA', 'BIOLOGIA', 'QUÍMICA', 'MEDICINA', 'FISIOTERAPIA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Fisioterapia' AND a.nome IN ('FISIOTERAPIA', 'MEDICINA', 'BIOLOGIA', 'ESTÉTICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Gastronomia' AND a.nome IN ('GASTRONOMIA', 'TURISMO', 'EVENTOS', 'QUÍMICA', 'BIOLOGIA', 'ADMINISTRAÇÃO')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Jornalismo e Comunicação' AND a.nome IN ('JORNALISMO', 'COMUNICAÇÃO', 'LITERATURA', 'CIÊNCIAS SOCIAIS - SOCIOLOGIA', 'ÉTICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Moda e Design' AND a.nome IN ('MODA', 'ARTE - ARQUITETURA', 'ESTÉTICA', 'COMUNICAÇÃO')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Pedagogia e Educação' AND a.nome IN ('EDUCAÇÃO', 'PSICOLOGIA', 'FILOSOFIA', 'LITERATURA', 'CIÊNCIAS SOCIAIS - SOCIOLOGIA', 'RELIGIÃO')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Psicologia' AND a.nome IN ('PSICOLOGIA', 'CIÊNCIAS SOCIAIS - SOCIOLOGIA', 'EDUCAÇÃO', 'FILOSOFIA', 'BIOLOGIA', 'MEDICINA', 'ÉTICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Serviço Social' AND a.nome IN ('SERVIÇO SOCIAL', 'CIÊNCIAS SOCIAIS - SOCIOLOGIA', 'PSICOLOGIA', 'DIREITO', 'ÉTICA')
  ON CONFLICT DO NOTHING;
INSERT INTO curso_area (curso_id, area_id)
  SELECT c.id, a.id FROM curso c CROSS JOIN area a
   WHERE c.nome = 'Turismo e Eventos' AND a.nome IN ('TURISMO', 'EVENTOS', 'GASTRONOMIA', 'ECOLOGIA / MEIO AMBIENTE/BIODIVERSIDADE', 'COMÉRCIO, COMUNICAÇÃO E TRANSPORTE', 'ADMINISTRAÇÃO')
  ON CONFLICT DO NOTHING;