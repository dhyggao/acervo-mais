-- ---------------------------------------------------------------------------
-- Acervo+ : consulta ao acervo fisico da biblioteca do CIESA
-- Esquema completo. Compativel com MySQL 8 e MariaDB 10.5+.
--
-- Uso:
--   mysql -u root -p < sql/01_schema.sql
-- ---------------------------------------------------------------------------

DROP DATABASE IF EXISTS acervo_mais;
CREATE DATABASE acervo_mais
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE acervo_mais;

-- ---------------------------------------------------------------------------
-- area
-- ---------------------------------------------------------------------------
CREATE TABLE area (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome            VARCHAR(120)  NOT NULL,
  cor             CHAR(7)       NOT NULL DEFAULT '#2E3BE0',
  PRIMARY KEY (id),
  UNIQUE KEY uq_area_nome (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- usuario
-- ---------------------------------------------------------------------------
CREATE TABLE usuario (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome            VARCHAR(160)  NOT NULL,
  email           VARCHAR(190)  NOT NULL,
  senha_hash      VARCHAR(100)  NOT NULL,
  matricula       VARCHAR(30)   NULL,
  cpf             VARCHAR(14)   NULL,
  curso           VARCHAR(120)  NULL,
  telefone        VARCHAR(20)   NULL,
  perfil          ENUM('aluno','bibliotecario','admin') NOT NULL DEFAULT 'aluno',
  ativo           TINYINT(1)    NOT NULL DEFAULT 1,
  criado_em       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acesso   DATETIME      NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuario_email (email),
  /* CPF e matricula identificam a pessoa na fila do balcao: dois alunos nao
     podem dividir o mesmo. NULL segue permitido, porque contas de biblioteca
     e administracao nao tem matricula. */
  UNIQUE KEY uq_usuario_cpf (cpf),
  UNIQUE KEY uq_usuario_matricula (matricula)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- importacao
-- Uma linha por arquivo processado. Guarda a prestacao de contas da carga:
-- quanto o relatorio declarou, quanto foi lido e qual a divergencia.
-- ---------------------------------------------------------------------------
CREATE TABLE importacao (
  id                        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome_arquivo              VARCHAR(255) NOT NULL,
  area_id                   INT UNSIGNED NULL,
  data_emissao_relatorio    DATE         NULL,
  data_importacao           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario_id                INT UNSIGNED NULL,
  publicacoes_lidas         INT UNSIGNED NOT NULL DEFAULT 0,
  exemplares_lidos          INT UNSIGNED NOT NULL DEFAULT 0,
  exemplares_distintos      INT UNSIGNED NOT NULL DEFAULT 0,
  total_declarado_relatorio INT UNSIGNED NULL,
  divergencia               INT          NOT NULL DEFAULT 0,
  status                    ENUM('sucesso','parcial','erro') NOT NULL DEFAULT 'sucesso',
  log                       MEDIUMTEXT   NULL,
  PRIMARY KEY (id),
  KEY ix_importacao_area (area_id),
  CONSTRAINT fk_importacao_area    FOREIGN KEY (area_id)    REFERENCES area(id)    ON DELETE RESTRICT,
  CONSTRAINT fk_importacao_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- publicacao
-- titulo_busca e autor_busca guardam a forma normalizada (sem acento, minuscula)
-- calculada na importacao. E o que permite buscar "filosofia" e achar "Á FILOSOFIA"
-- sem depender de collation do servidor.
--
-- assunto, editora e titulo_original ficam nulos enquanto a fonte nao fornecer.
-- O sistema interno da biblioteca possui esses campos; os relatorios em PDF, nao.
-- ---------------------------------------------------------------------------
CREATE TABLE publicacao (
  id                     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cod_publicacao         VARCHAR(20)  NOT NULL,
  titulo                 VARCHAR(500) NOT NULL,
  titulo_busca           VARCHAR(500) NOT NULL,
  autor                  VARCHAR(300) NULL,
  autor_busca            VARCHAR(300) NULL,
  ano                    VARCHAR(30)  NULL,
  edicao                 VARCHAR(30)  NULL,
  area_id                INT UNSIGNED NOT NULL,
  assunto                VARCHAR(300) NULL,
  editora                VARCHAR(200) NULL,
  titulo_original        VARCHAR(500) NULL,
  tem_capa               TINYINT(1)   NOT NULL DEFAULT 0,
  observacao_importacao  VARCHAR(500) NULL,
  criado_em              DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_publicacao_cod_area (cod_publicacao, area_id),
  KEY ix_publicacao_titulo_busca (titulo_busca(191)),
  KEY ix_publicacao_autor_busca  (autor_busca(191)),
  KEY ix_publicacao_area         (area_id),
  KEY ix_publicacao_cod          (cod_publicacao),
  CONSTRAINT fk_publicacao_area FOREIGN KEY (area_id) REFERENCES area(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- exemplar
--
-- DIVERGENCIA DELIBERADA DA ESPECIFICACAO, ver README, secao "Correcoes de fato".
-- A especificacao pede tombo UNICO no sistema inteiro. Conferido contra as 33
-- listas reais, isso e falso: 10 numeros de tombo aparecem em duas ou tres
-- publicacoes diferentes, num total de 11 linhas em conflito. Uma UNIQUE global
-- abortaria a carga do acervo completo.
--
-- A unicidade aplicada e por publicacao, que e verdadeira no dado, e a colisao
-- entre publicacoes e registrada no log da importacao como defeito, seguindo a
-- regra da propria especificacao de nunca descartar em silencio.
-- ---------------------------------------------------------------------------
CREATE TABLE exemplar (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  publicacao_id      INT UNSIGNED NOT NULL,
  tombo              VARCHAR(30)  NULL,
  numero_sequencial  INT UNSIGNED NULL,
  edicao             VARCHAR(30)  NULL,
  ano                VARCHAR(30)  NULL,
  importacao_id      INT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_exemplar_publicacao_tombo (publicacao_id, tombo),
  KEY ix_exemplar_tombo (tombo),
  KEY ix_exemplar_publicacao (publicacao_id),
  CONSTRAINT fk_exemplar_publicacao FOREIGN KEY (publicacao_id) REFERENCES publicacao(id) ON DELETE RESTRICT,
  CONSTRAINT fk_exemplar_importacao FOREIGN KEY (importacao_id) REFERENCES importacao(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- interesse
-- ---------------------------------------------------------------------------
CREATE TABLE interesse (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id     INT UNSIGNED NULL,
  publicacao_id  INT UNSIGNED NOT NULL,
  criado_em      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notificado_em  DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_interesse_usuario_publicacao (usuario_id, publicacao_id),
  KEY ix_interesse_publicacao (publicacao_id),
  CONSTRAINT fk_interesse_usuario    FOREIGN KEY (usuario_id)    REFERENCES usuario(id)    ON DELETE SET NULL,
  CONSTRAINT fk_interesse_publicacao FOREIGN KEY (publicacao_id) REFERENCES publicacao(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- busca_log
-- Registra toda busca, inclusive as de zero resultado. E a materia-prima do
-- relatorio que a biblioteca usa para decidir compras.
-- ---------------------------------------------------------------------------
CREATE TABLE busca_log (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  termo              VARCHAR(300) NOT NULL,
  termo_normalizado  VARCHAR(300) NOT NULL,
  area_id            INT UNSIGNED NULL,
  resultados         INT UNSIGNED NOT NULL DEFAULT 0,
  usuario_id         INT UNSIGNED NULL,
  criado_em          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_busca_termo (termo_normalizado(191)),
  KEY ix_busca_criado (criado_em),
  KEY ix_busca_area (area_id),
  CONSTRAINT fk_busca_area    FOREIGN KEY (area_id)    REFERENCES area(id)    ON DELETE RESTRICT,
  CONSTRAINT fk_busca_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- circulacao
-- Criada VAZIA de proposito. Enquanto a biblioteca nao fornecer relatorio de
-- circulacao, nenhuma tela exibe situacao de emprestimo. A tabela existe para
-- que esse dado, quando chegar, entre sem redesenho.
-- ---------------------------------------------------------------------------
CREATE TABLE circulacao (
  id                       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tombo                    VARCHAR(30)  NOT NULL,
  situacao                 VARCHAR(40)  NOT NULL,
  data_prevista_devolucao  DATE         NULL,
  importacao_id            INT UNSIGNED NULL,
  atualizado_em            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_circulacao_tombo (tombo),
  CONSTRAINT fk_circulacao_importacao FOREIGN KEY (importacao_id) REFERENCES importacao(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- reserva
-- O protocolo e o unico elo entre o pedido feito no celular e o atendimento no
-- balcao. Ser UNIQUE no banco e o que garante que dois pedidos simultaneos nao
-- recebam o mesmo numero.
--
-- Reserva NAO promete disponibilidade: os relatorios nao trazem situacao de
-- emprestimo, entao o sistema registra a intencao e entrega um numero.
-- ---------------------------------------------------------------------------
CREATE TABLE reserva (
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

-- ---------------------------------------------------------------------------
-- curso e curso_area
-- O agrupamento de areas por curso e TABELA, e nao constante no codigo, porque
-- e provisorio: a bibliografia real vem das coordenacoes, e quando ela chegar a
-- correcao e feita no banco, sem tocar em programa.
-- ---------------------------------------------------------------------------
CREATE TABLE curso (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome  VARCHAR(160) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_curso_nome (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE curso_area (
  curso_id  INT UNSIGNED NOT NULL,
  area_id   INT UNSIGNED NOT NULL,
  PRIMARY KEY (curso_id, area_id),
  KEY ix_curso_area_area (area_id),
  CONSTRAINT fk_curso_area_curso FOREIGN KEY (curso_id) REFERENCES curso(id) ON DELETE CASCADE,
  CONSTRAINT fk_curso_area_area  FOREIGN KEY (area_id)  REFERENCES area(id)  ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- sessions : store do express-session em MySQL
-- Estrutura exigida pelo pacote express-mysql-session.
-- ---------------------------------------------------------------------------
CREATE TABLE sessions (
  session_id  VARCHAR(128) NOT NULL,
  expires     INT UNSIGNED NOT NULL,
  data        MEDIUMTEXT   NULL,
  PRIMARY KEY (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
