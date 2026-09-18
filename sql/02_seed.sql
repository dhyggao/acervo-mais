-- -------------------------------------------------------------------------
-- Acervo+ : dados iniciais
--
-- Popula APENAS as areas do conhecimento. O acervo em si nunca entra por
-- seed: ele entra exclusivamente pela importacao dos relatorios reais
-- colocados em dados/, conforme a secao 12 da especificacao.
--
-- As 32 areas abaixo sao as que existem de fato nas 33 listas da
-- biblioteca, e as cores ja foram validadas para contraste.
--
-- O usuario administrador NAO e criado aqui: a senha precisa de hash
-- bcrypt, que depende do Node. Crie-o com:
--   npm run criar-admin
-- lendo a senha da variavel de ambiente ADMIN_SENHA, nunca fixa no codigo.
-- -------------------------------------------------------------------------

USE acervo_mais;

INSERT INTO area (nome, cor) VALUES
  ('ADMINISTRAÇÃO', '#272986'),
  ('ARTE - ARQUITETURA', '#3C801E'),
  ('BIOLOGIA', '#862760'),
  ('CIÊNCIAS SOCIAIS - SOCIOLOGIA', '#207D88'),
  ('COMUNICAÇÃO', '#827126'),
  ('COMÉRCIO, COMUNICAÇÃO E TRANSPORTE', '#59218C'),
  ('CONTABILIDADE', '#26823B'),
  ('DIREITO', '#8C2127'),
  ('ECOLOGIA / MEIO AMBIENTE/BIODIVERSIDADE', '#274886'),
  ('ECONOMIA', '#5A7C1D'),
  ('EDUCAÇÃO', '#862780'),
  ('ENGENHARIA', '#1E806A'),
  ('ESTATÍSTICA', '#865527'),
  ('ESTÉTICA', '#35218C'),
  ('EVENTOS', '#2F8226'),
  ('FILOSOFIA', '#8C214B'),
  ('FISIOTERAPIA', '#276886'),
  ('FÍSICA', '#72741B'),
  ('GASTRONOMIA', '#6D2786'),
  ('INFORMÁTICA', '#1E8049'),
  ('JORNALISMO', '#863527'),
  ('LITERATURA', '#21308C'),
  ('MATEMÁTICA', '#4C7E25'),
  ('MEDICINA', '#8C216F'),
  ('MODA', '#247B79'),
  ('OBRAS DE REFERÊNCIAS', '#8C6B21'),
  ('PSICOLOGIA', '#4D2786'),
  ('QUÍMICA', '#1E8028'),
  ('RELIGIÃO', '#862739'),
  ('SERVIÇO SOCIAL', '#21548C'),
  ('TURISMO', '#637722'),
  ('ÉTICA', '#86218C')
ON DUPLICATE KEY UPDATE cor = VALUES(cor);
