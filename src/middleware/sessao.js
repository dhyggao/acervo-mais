"use strict";

/**
 * Sessao gravada em MySQL, na tabela sessions.
 *
 * O cookie e httpOnly e sameSite=lax: httpOnly impede que qualquer script da
 * pagina leia o identificador da sessao, e sameSite=lax evita que outro site
 * dispare uma acao em nome de quem esta logado.
 */

const session = require("express-session");
const MySQLStore = require("express-mysql-session")(session);

function criarSessao() {
  const horas = Number(process.env.SESSAO_HORAS || 12);

  const armazenamento = new MySQLStore({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORTA || 3306),
    user: process.env.DB_USUARIO,
    password: process.env.DB_SENHA,
    database: process.env.DB_NOME || "acervo_mais",
    createDatabaseTable: false,
    schema: {
      tableName: "sessions",
      columnNames: { session_id: "session_id", expires: "expires", data: "data" },
    },
  });

  const segredo = process.env.SESSAO_SEGREDO;
  if (!segredo) {
    throw new Error(
      "SESSAO_SEGREDO nao esta definido no .env. Sem ele as sessoes nao sao seguras."
    );
  }

  return session({
    name: "acervomais.sid",
    secret: segredo,
    store: armazenamento,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      /* secure exige HTTPS. Em desenvolvimento local o endereco e http, entao
         ligar isso aqui impediria qualquer login. */
      secure: process.env.NODE_ENV === "production",
      maxAge: horas * 60 * 60 * 1000,
    },
  });
}

module.exports = { criarSessao };
