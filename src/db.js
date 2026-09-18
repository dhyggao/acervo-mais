"use strict";

/**
 * Pool de conexoes MySQL / MariaDB.
 *
 * Todo acesso ao banco passa por aqui e usa consulta parametrizada. Nenhuma
 * query e montada por concatenacao de string com valor vindo do usuario.
 */

require("dotenv").config();
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORTA || 3306),
  user: process.env.DB_USUARIO,
  password: process.env.DB_SENHA,
  database: process.env.DB_NOME || "acervo_mais",
  charset: "utf8mb4",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  /* datas voltam como texto: o acervo guarda ano como string e nao queremos
     o driver convertendo "[s.d]" em nada */
  dateStrings: true,
});

/**
 * Executa uma consulta e devolve apenas as linhas.
 */
async function consultar(sql, parametros = []) {
  const [linhas] = await pool.query(sql, parametros);
  return linhas;
}

/**
 * Executa e devolve o resultado bruto (util para insertId e affectedRows).
 */
async function executar(sql, parametros = []) {
  const [resultado] = await pool.query(sql, parametros);
  return resultado;
}

/**
 * Roda uma funcao dentro de uma transacao. Qualquer excecao desfaz tudo.
 * E o que garante a regra "erro em qualquer etapa desfaz a importacao inteira".
 */
async function emTransacao(tarefa) {
  const conexao = await pool.getConnection();
  try {
    await conexao.beginTransaction();
    const resultado = await tarefa(conexao);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

async function encerrar() {
  await pool.end();
}

module.exports = { pool, consultar, executar, emTransacao, encerrar };
