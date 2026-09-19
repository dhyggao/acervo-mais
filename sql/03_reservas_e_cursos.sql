-- ---------------------------------------------------------------------------
-- Acervo+ : reservas, cadastro completo do aluno e cursos
--
-- Migracao para bancos que ja existem. Instalacoes novas ja recebem tudo pelo
-- 01_schema.sql; este arquivo serve para nao perder os dados de quem ja usa.
--
-- Uso:
--   mysql -u root -p < sql/03_reservas_e_cursos.sql
-- ---------------------------------------------------------------------------

USE acervo_mais;

-- ---------------------------------------------------------------- usuario
-- Campos que o balcao precisa para atender: sem curso e telefone, a
-- bibliotecaria nao consegue avisar ninguem nem entender qual curso puxa
-- qual parte do acervo.
ALTER TABLE usuario
  ADD COLUMN cpf      VARCHAR(14) NULL AFTER matricula,
  ADD COLUMN curso    VARCHAR(120) NULL AFTER cpf,
  ADD COLUMN telefone VARCHAR(20) NULL AFTER curso;

-- CPF e matricula identificam a pessoa na fila: dois alunos nao podem
-- dividir o mesmo. NULL continua permitido, porque contas de biblioteca e
-- administracao nao tem matricula.
ALTER TABLE usuario
  ADD UNIQUE KEY uq_usuario_cpf (cpf),
  ADD UNIQUE KEY uq_usuario_matricula (matricula);

-- ---------------------------------------------------------------- reserva
-- O protocolo e o que liga o pedido feito no celular ao atendimento no
-- balcao. Ele e unico no sistema inteiro, e essa restricao e o que impede
-- dois pedidos simultaneos receberem o mesmo numero.
CREATE TABLE IF NOT EXISTS reserva (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  protocolo      VARCHAR(20)  NOT NULL,
  usuario_id     INT UNSIGNED NOT NULL,
  publicacao_id  INT UNSIGNED NOT NULL,
  situacao       ENUM('solicitada','retirada','cancelada') NOT NULL DEFAULT 'solicitada',
  observacao     VARCHAR(300) NULL,
  criado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atendida_em    DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reserva_protocolo (protocolo),
  KEY ix_reserva_usuario (usuario_id),
  KEY ix_reserva_publicacao (publicacao_id),
  KEY ix_reserva_situacao (situacao, criado_em),
  CONSTRAINT fk_reserva_usuario    FOREIGN KEY (usuario_id)    REFERENCES usuario(id)    ON DELETE RESTRICT,
  CONSTRAINT fk_reserva_publicacao FOREIGN KEY (publicacao_id) REFERENCES publicacao(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------ curso
-- O agrupamento de areas por curso vira TABELA, e nao constante no codigo,
-- justamente porque e provisorio: a bibliografia real vem das coordenacoes,
-- e quando ela chegar a correcao e feita no banco, sem tocar em programa.
CREATE TABLE IF NOT EXISTS curso (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome  VARCHAR(160) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_curso_nome (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS curso_area (
  curso_id  INT UNSIGNED NOT NULL,
  area_id   INT UNSIGNED NOT NULL,
  PRIMARY KEY (curso_id, area_id),
  KEY ix_curso_area_area (area_id),
  CONSTRAINT fk_curso_area_curso FOREIGN KEY (curso_id) REFERENCES curso(id) ON DELETE CASCADE,
  CONSTRAINT fk_curso_area_area  FOREIGN KEY (area_id)  REFERENCES area(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
