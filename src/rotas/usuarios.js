"use strict";

/**
 * Alunos cadastrados, para a equipe da biblioteca.
 *
 * A linha que este modulo respeita:
 *
 *   PODE  saber quem esta cadastrado. E dado administrativo e necessario para
 *         operar o servico: um pedido no balcao precisa ter dono.
 *
 *   NAO   ligar uma pessoa ao que ela pesquisou ou leu. Nenhuma rota aqui
 *         devolve termos de busca por aluno, nem os titulos que ele marcou.
 *         O numero de marcacoes aparece; a lista de quais, nao.
 *
 * Senha nunca sai daqui em nenhuma forma, nem o hash. A unica excecao e a
 * senha provisoria da redefinicao, devolvida uma vez a quem a gerou.
 */

const express = require("express");
const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirBiblioteca } = require("../middleware/permissao");
const { consultar, executar } = require("../db");
const { normalizar } = require("../servicos/texto");
const bcrypt = require("bcrypt");
const limitador = require("../middleware/limitador");
const { gerarSenhaProvisoria } = require("../servicos/senha");

const roteador = express.Router();

/* o mesmo custo do cadastro, em rotas/auth.js */
const CUSTO_BCRYPT = 12;

const POR_PAGINA = 50;

function paraCsv(cabecalho, linhas) {
  const escapar = (valor) => {
    const t = valor === null || valor === undefined ? "" : String(valor);
    return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  return (
    "﻿" +
    [cabecalho.join(";")].concat(linhas.map((l) => l.map(escapar).join(";"))).join("\r\n")
  );
}

/**
 * GET /api/usuarios
 * Parametros: q (nome, e-mail ou matricula), perfil, pagina
 */
roteador.get(
  "/usuarios",
  exigirBiblioteca,
  rota(async (req, res) => {
    const termo = normalizar(req.query.q || "");
    const perfil = String(req.query.perfil || "").trim();
    const pagina = Math.max(Number(req.query.pagina) || 1, 1);

    const condicoes = [];
    const parametros = [];

    if (termo) {
      /* o termo chega sem acento e minusculo; unaccent faz o mesmo com o nome
         gravado, para "joao" achar "João" */
      condicoes.push(
        "(unaccent(LOWER(u.nome)) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.matricula) LIKE ?)"
      );
      parametros.push(`%${termo}%`, `%${termo}%`, `%${termo}%`);
    }
    if (["aluno", "bibliotecario", "admin"].includes(perfil)) {
      condicoes.push("u.perfil = ?");
      parametros.push(perfil);
    }
    const onde = condicoes.length ? "WHERE " + condicoes.join(" AND ") : "";

    const [{ total }] = await consultar(
      `SELECT COUNT(*) AS total FROM usuario u ${onde}`,
      parametros
    );

    const itens = await consultar(
      `SELECT u.id, u.nome, u.email, u.matricula, u.perfil, u.ativo,
              u.criado_em, u.ultimo_acesso,
              (SELECT COUNT(*) FROM interesse i WHERE i.usuario_id = u.id) AS marcacoes
         FROM usuario u
         ${onde}
        ORDER BY u.criado_em DESC
        LIMIT ? OFFSET ?`,
      [...parametros, POR_PAGINA, (pagina - 1) * POR_PAGINA]
    );

    if (String(req.query.formato).toLowerCase() === "csv") {
      const todos = await consultar(
        `SELECT u.nome, u.email, u.matricula, u.perfil, u.ativo, u.criado_em, u.ultimo_acesso
           FROM usuario u ${onde} ORDER BY u.nome`,
        parametros
      );
      const csv = paraCsv(
        ["Nome", "E-mail", "Matricula", "Perfil", "Ativo", "Cadastro", "Ultimo acesso"],
        todos.map((u) => [
          u.nome, u.email, u.matricula, u.perfil,
          u.ativo ? "sim" : "nao", u.criado_em, u.ultimo_acesso,
        ])
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="alunos-cadastrados.csv"');
      return res.send(csv);
    }

    res.json({ itens, total: Number(total), pagina, porPagina: POR_PAGINA });
  })
);

/**
 * PATCH /api/usuarios/:id
 * Ativa ou desativa uma conta. Nao apaga: apagar quebraria o vinculo das
 * reservas ja atendidas e o historico da biblioteca.
 *
 * Exige perfil admin, nao apenas bibliotecario: mexer em conta alheia e mais
 * sensivel do que ler relatorio.
 */
roteador.patch(
  "/usuarios/:id",
  exigirBiblioteca,
  rota(async (req, res) => {
    if (req.session.perfil !== "admin") {
      throw new ErroDeUso(403, "Apenas o administrador pode ativar ou desativar contas.");
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new ErroDeUso(400, "Conta inválida.");
    if (id === req.session.usuarioId) {
      throw new ErroDeUso(422, "Você não pode desativar a sua própria conta.");
    }

    const ativo = Boolean(req.body.ativo);
    const resultado = await executar("UPDATE usuario SET ativo = ? WHERE id = ?", [ativo, id]);
    if (resultado.afetadas === 0) throw new ErroDeUso(404, "Conta não encontrada.");

    res.json({ ok: true, ativo });
  })
);

/**
 * POST /api/usuarios/:id/redefinir-senha
 * Para quem esqueceu a senha: o sistema nao envia e-mail, entao o aluno vai ao
 * balcao com documento, e o bibliotecario gera aqui uma senha provisoria.
 *
 * A senha nova aparece uma unica vez, nesta resposta, para ser passada ao
 * aluno; no banco fica so o hash, como todas as outras. Quem estiver logado
 * naquela conta e desconectado, e o bloqueio por tentativas erradas e
 * liberado, porque foi justamente errando a senha que o aluno chegou aqui.
 *
 * Quem pode: bibliotecario e admin, em contas de aluno; so o admin, em contas
 * de bibliotecario. Conta de admin nao e redefinida por aqui (para isso
 * existe npm run criar-admin, no servidor), nem a propria conta.
 */
roteador.post(
  "/usuarios/:id/redefinir-senha",
  exigirBiblioteca,
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new ErroDeUso(400, "Conta inválida.");
    if (id === req.session.usuarioId) {
      throw new ErroDeUso(422, "A sua própria senha não é redefinida por aqui.");
    }

    const [conta] = await consultar(
      "SELECT id, email, matricula, perfil FROM usuario WHERE id = ?",
      [id]
    );
    if (!conta) throw new ErroDeUso(404, "Conta não encontrada.");
    if (conta.perfil === "admin") {
      throw new ErroDeUso(403, "A senha do administrador não é redefinida pelo painel.");
    }
    if (conta.perfil === "bibliotecario" && req.session.perfil !== "admin") {
      throw new ErroDeUso(403, "Apenas o administrador redefine a senha de bibliotecários.");
    }

    const senha = gerarSenhaProvisoria();
    const hash = await bcrypt.hash(senha, CUSTO_BCRYPT);
    await executar("UPDATE usuario SET senha_hash = ? WHERE id = ?", [hash, id]);

    /* derruba as sessoes abertas daquela conta: se alguem entrou com a senha
       antiga, deixa de entrar */
    await executar("DELETE FROM sessions WHERE (sess::jsonb ->> 'usuarioId') = ?", [String(id)]);

    limitador.limparSucesso(conta.email);
    if (conta.matricula) limitador.limparSucesso(conta.matricula);

    res.json({ ok: true, senha });
  })
);

module.exports = roteador;
