"use strict";

/**
 * Pool de conexoes PostgreSQL.
 *
 * Todo acesso ao banco passa por aqui e usa consulta parametrizada. Nenhuma
 * query e montada por concatenacao de string com valor vindo do usuario.
 *
 * As consultas do sistema marcam os parametros com "?" e este modulo troca
 * pelos "$1, $2..." que o PostgreSQL espera. Assim a busca, que monta o WHERE
 * aos pedacos, nao precisa saber em que posicao cada parametro vai cair.
 */

require("dotenv").config();
const { Pool, types } = require("pg");

/* datas voltam como texto, no formato "AAAA-MM-DD HH:MM:SS": as telas e os
   CSVs recortam esse texto, e converter para Date mudaria o dia conforme o
   fuso de quem le */
const TEXTO_PURO = (valor) => valor;
types.setTypeParser(types.builtins.DATE, TEXTO_PURO);
types.setTypeParser(types.builtins.TIMESTAMP, TEXTO_PURO);
types.setTypeParser(types.builtins.TIMESTAMPTZ, TEXTO_PURO);

/* COUNT e SUM chegam como BIGINT e NUMERIC, que o driver entrega como texto
   para nao perder precisao. As contagens do acervo cabem com folga em numero. */
types.setTypeParser(types.builtins.INT8, (valor) => Number(valor));
types.setTypeParser(types.builtins.NUMERIC, (valor) => Number(valor));

function configuracao() {
  /* hospedagens entregam o endereco inteiro numa variavel so */
  const base = process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORTA || 5432),
        user: process.env.DB_USUARIO,
        password: process.env.DB_SENHA,
        database: process.env.DB_NOME || "acervo_mais",
      };

  /* banco na nuvem exige conexao cifrada; o local nao tem certificado */
  if (process.env.DB_SSL === "1") base.ssl = { rejectUnauthorized: false };

  /* CURRENT_TIMESTAMP grava a hora do fuso da sessao. Num servidor fora do
     Brasil, sem isto as buscas das 20h apareceriam como feitas a meia-noite. */
  if (process.env.DB_FUSO) base.options = `-c timezone=${process.env.DB_FUSO}`;

  return { ...base, max: 10 };
}

const pool = new Pool(configuracao());

/* conexao ociosa que cai nao pode derrubar o servidor */
pool.on("error", (erro) => {
  console.error("[banco] conexao ociosa encerrada:", erro.message);
});

/** Troca cada "?" pelo "$n" correspondente. */
function numerar(sql) {
  let posicao = 0;
  return sql.replace(/\?/g, () => "$" + ++posicao);
}

/**
 * As duas operacoes sobre um executor, que e o pool ou uma conexao em
 * transacao.
 */
function operacoes(executor) {
  return {
    /** Executa uma consulta e devolve apenas as linhas. */
    async consultar(sql, parametros = []) {
      const resultado = await executor.query(numerar(sql), parametros);
      return resultado.rows;
    },

    /**
     * Executa um comando de escrita. Devolve quantas linhas foram afetadas e
     * as linhas pedidas por RETURNING, que e como se obtem o id recem-criado.
     */
    async executar(sql, parametros = []) {
      const resultado = await executor.query(numerar(sql), parametros);
      return { afetadas: resultado.rowCount, linhas: resultado.rows };
    },
  };
}

const { consultar, executar } = operacoes(pool);

/**
 * Roda uma funcao dentro de uma transacao. Qualquer excecao desfaz tudo.
 * E o que garante a regra "erro em qualquer etapa desfaz a importacao inteira".
 *
 * A tarefa recebe { consultar, executar } presos a conexao da transacao.
 */
async function emTransacao(tarefa) {
  const conexao = await pool.connect();
  try {
    await conexao.query("BEGIN");
    const resultado = await tarefa(operacoes(conexao));
    await conexao.query("COMMIT");
    return resultado;
  } catch (erro) {
    await conexao.query("ROLLBACK");
    throw erro;
  } finally {
    conexao.release();
  }
}

async function encerrar() {
  await pool.end();
}

/* codigos de erro do PostgreSQL que as rotas tratam */
const ERRO_DUPLICADO = "23505";
const ERRO_NUMERO_FORA_DA_FAIXA = "22003";

module.exports = {
  pool,
  consultar,
  executar,
  emTransacao,
  encerrar,
  ERRO_DUPLICADO,
  ERRO_NUMERO_FORA_DA_FAIXA,
};
