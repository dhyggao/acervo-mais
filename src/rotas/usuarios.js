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
 * Senha nunca sai daqui em nenhuma forma, nem o hash.
 */

const express = require("express");
const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirBiblioteca } = require("../middleware/permissao");
const { consultar, executar } = require("../db");
const { normalizar } = require("../servicos/texto");

const roteador = express.Router();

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

module.exports = roteador;
