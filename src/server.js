"use strict";

/**
 * Acervo+ : servidor HTTP.
 *
 * Sobe com:  npm start
 * Endereco:  http://localhost:3000 (local)
 *            https://acervo-ciesa.onrender.com (hospedado, ver render.yaml)
 *
 * Ele serve os arquivos de publico/ e responde a API em /api. A unica conexao
 * para fora e com o banco, quando DATABASE_URL aponta para um banco hospedado;
 * o servidor nao chama nenhum outro servico.
 */

require("dotenv").config();
const path = require("node:path");
const express = require("express");
const compression = require("compression");

const { naoEncontrado, tratarErros } = require("./middleware/erros");
const { criarSessao } = require("./middleware/sessao");
const rotasPublicacoes = require("./rotas/publicacoes");
const rotasAuth = require("./rotas/auth");
const rotasInteresses = require("./rotas/interesses");
const rotasImportacoes = require("./rotas/importacoes");
const rotasRelatorios = require("./rotas/relatorios");
const rotasUsuarios = require("./rotas/usuarios");
const rotasReservas = require("./rotas/reservas");
const rotasCursos = require("./rotas/cursos");
const rotasAvaliacoes = require("./rotas/avaliacoes");
const { consultar } = require("./db");

const app = express();
/* PORT e a variavel que servicos de hospedagem, como o Render, usam para
   dizer em que porta o sistema deve escutar */
const PORTA = Number(process.env.PORTA || process.env.PORT || 3000);

app.disable("x-powered-by");

/* hospedado, o HTTPS termina no proxy do servico e o pedido chega aqui em
   http. Sem confiar no proxy, o Express acha que a conexao nao e segura e
   nao grava o cookie de sessao, que em producao e secure: ninguem entraria. */
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

/* compacta as respostas: o CSS cai de 46 KB para 11 KB, o que decide se a
   pagina carrega inteira num celular em rede movel ou atras de um tunel */
app.use(compression());

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));

/* a sessao vem antes das rotas: /api/publicacoes le req.session para associar
   a busca ao aluno quando ha login */
app.use(criarSessao());

/* arquivos da interface */
app.use(express.static(path.join(__dirname, "..", "publico")));

/* API */
app.use("/api", rotasPublicacoes);
app.use("/api", rotasAuth);
app.use("/api", rotasInteresses);
app.use("/api", rotasImportacoes);
app.use("/api", rotasRelatorios);
app.use("/api", rotasUsuarios);
app.use("/api", rotasReservas);
app.use("/api", rotasCursos);
app.use("/api", rotasAvaliacoes);

/* saude do servico, util para conferir se o banco responde */
app.get("/api/saude", async (req, res) => {
  try {
    const [linha] = await consultar("SELECT COUNT(*) AS publicacoes FROM publicacao");
    res.json({ ok: true, banco: "conectado", publicacoes: linha.publicacoes });
  } catch (erro) {
    res.status(503).json({
      ok: false,
      erro:
        "O servidor subiu, mas nao conseguiu falar com o banco. " +
        "Confira DB_USUARIO, DB_SENHA e DB_NOME no arquivo .env.",
    });
  }
});

app.use(naoEncontrado);
app.use(tratarErros);

if (require.main === module) {
  app.listen(PORTA, () => {
    console.log("");
    console.log("  Acervo+ no ar");
    console.log(`  Catalogo : http://localhost:${PORTA}`);
    console.log(`  API      : http://localhost:${PORTA}/api/publicacoes?q=chaui`);
    console.log("");
    console.log("  Para encerrar, pressione Ctrl+C nesta janela.");
    console.log("");
  });
}

module.exports = app;
