"use strict";

/**
 * Copia os dados do banco antigo, em MariaDB ou MySQL, para o PostgreSQL.
 *
 *   npm run migrar-do-mariadb
 *
 * O destino e o banco do .env e ja precisa ter as tabelas do 01_schema.sql.
 * A origem vem de ORIGEM_HOST, ORIGEM_PORTA, ORIGEM_USUARIO, ORIGEM_SENHA e
 * ORIGEM_NOME; sem elas, vale localhost:3306, usuario root, a mesma senha do
 * destino e o banco acervo_mais.
 *
 * ATENCAO: esvazia as tabelas do destino antes de copiar. Os ids sao
 * mantidos, para que reservas e marcacoes continuem apontando para as mesmas
 * publicacoes. As sessoes de login nao sao copiadas: todos entram de novo.
 *
 * Tudo acontece numa transacao: se uma tabela falhar, o destino fica como
 * estava.
 */

require("dotenv").config();
const mysql = require("mysql2/promise");
const { pool, encerrar } = require("../db");

/* na ordem das dependencias: quem e referenciado vem antes */
const TABELAS = [
  { nome: "area" },
  { nome: "usuario", booleanas: ["ativo"] },
  { nome: "importacao" },
  { nome: "publicacao", booleanas: ["tem_capa"] },
  { nome: "exemplar" },
  { nome: "interesse" },
  { nome: "busca_log" },
  { nome: "circulacao" },
  { nome: "reserva" },
  { nome: "curso" },
  { nome: "curso_area", semId: true },
];

const LINHAS_POR_LOTE = 500;

async function copiarTabela(origem, destino, tabela) {
  const [linhas] = await origem.query(`SELECT * FROM \`${tabela.nome}\``);
  if (linhas.length === 0) return 0;

  const colunas = Object.keys(linhas[0]);
  for (let inicio = 0; inicio < linhas.length; inicio += LINHAS_POR_LOTE) {
    const lote = linhas.slice(inicio, inicio + LINHAS_POR_LOTE);
    const valores = [];
    const grupos = lote.map((linha) => {
      const marcas = colunas.map((coluna) => {
        let valor = linha[coluna];
        /* TINYINT(1) do MariaDB vira BOOLEAN */
        if ((tabela.booleanas || []).includes(coluna)) valor = Boolean(valor);
        valores.push(valor);
        return "$" + valores.length;
      });
      return "(" + marcas.join(", ") + ")";
    });
    await destino.query(
      `INSERT INTO ${tabela.nome} (${colunas.join(", ")}) VALUES ${grupos.join(", ")}`,
      valores
    );
  }
  return linhas.length;
}

async function principal() {
  const origem = await mysql.createConnection({
    host: process.env.ORIGEM_HOST || "localhost",
    port: Number(process.env.ORIGEM_PORTA || 3306),
    user: process.env.ORIGEM_USUARIO || "root",
    password: process.env.ORIGEM_SENHA || process.env.DB_SENHA,
    database: process.env.ORIGEM_NOME || "acervo_mais",
    charset: "utf8mb4",
    /* datas como texto, sem passar por Date e trocar de dia pelo fuso */
    dateStrings: true,
  });
  const destino = await pool.connect();

  try {
    await destino.query("BEGIN");
    await destino.query(
      `TRUNCATE ${TABELAS.map((t) => t.nome).join(", ")}, sessions RESTART IDENTITY CASCADE`
    );

    console.log("");
    console.log("tabela".padEnd(16) + "origem".padStart(8) + "destino".padStart(9));
    console.log("-".repeat(33));

    let divergentes = 0;
    for (const tabela of TABELAS) {
      const copiadas = await copiarTabela(origem, destino, tabela);
      const conferencia = await destino.query(`SELECT COUNT(*) AS total FROM ${tabela.nome}`);
      const noDestino = Number(conferencia.rows[0].total);
      if (noDestino !== copiadas) divergentes++;
      console.log(
        tabela.nome.padEnd(16) + String(copiadas).padStart(8) + String(noDestino).padStart(9)
      );

      /* os ids vieram prontos: a sequencia precisa continuar depois do maior,
         senao o proximo INSERT tentaria repetir o id 1 */
      if (!tabela.semId) {
        await destino.query(
          `SELECT setval(pg_get_serial_sequence('${tabela.nome}', 'id'),
                         COALESCE((SELECT MAX(id) FROM ${tabela.nome}), 0) + 1, false)`
        );
      }
    }

    if (divergentes > 0) {
      throw new Error(`${divergentes} tabela(s) com contagem diferente entre origem e destino.`);
    }

    await destino.query("COMMIT");
    console.log("-".repeat(33));
    console.log("Copia concluida. Contagens conferem em todas as tabelas.");
    console.log("");
  } catch (erro) {
    await destino.query("ROLLBACK");
    throw erro;
  } finally {
    destino.release();
    await origem.end();
  }
}

principal()
  .catch((erro) => {
    console.error("Falha na copia. Nada foi alterado no destino.");
    console.error(erro.message);
    process.exitCode = 1;
  })
  .finally(encerrar);
