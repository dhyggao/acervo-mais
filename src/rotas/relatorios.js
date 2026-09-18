"use strict";

/**
 * Relatorios da biblioteca. Exige perfil da biblioteca.
 *
 * Todos sao AGREGADOS: contam termos e publicacoes, nunca listam o que uma
 * pessoa especifica pesquisou. E o compromisso de dados pessoais da secao 9.
 */

const express = require("express");
const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirBiblioteca } = require("../middleware/permissao");
const { consultar } = require("../db");

const roteador = express.Router();

/**
 * Converte linhas em CSV para Excel em pt-BR: separador ponto e virgula e BOM,
 * senao o Excel abre tudo numa coluna so e come os acentos.
 */
function paraCsv(cabecalho, linhas) {
  const escapar = (valor) => {
    const texto = valor === null || valor === undefined ? "" : String(valor);
    return /[";\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  };
  const corpo = [cabecalho.join(";")]
    .concat(linhas.map((linha) => linha.map(escapar).join(";")))
    .join("\r\n");
  return "﻿" + corpo;
}

function periodo(req) {
  const de = String(req.query.de || "").slice(0, 10);
  const ate = String(req.query.ate || "").slice(0, 10);
  const condicoes = [];
  const parametros = [];
  if (/^\d{4}-\d{2}-\d{2}$/.test(de)) {
    condicoes.push("b.criado_em >= ?");
    parametros.push(de + " 00:00:00");
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(ate)) {
    condicoes.push("b.criado_em <= ?");
    parametros.push(ate + " 23:59:59");
  }
  return { condicoes, parametros };
}

/**
 * GET /api/relatorios/buscas-sem-resultado
 * A lacuna entre o que os alunos procuram e o que o acervo tem.
 */
roteador.get(
  "/relatorios/buscas-sem-resultado",
  exigirBiblioteca,
  rota(async (req, res) => {
    const { condicoes, parametros } = periodo(req);
    const filtro = ["b.resultados = 0"].concat(condicoes).join(" AND ");

    const linhas = await consultar(
      `SELECT b.termo_normalizado AS termo,
              COUNT(*) AS vezes,
              MAX(b.criado_em) AS ultima
         FROM busca_log b
        WHERE ${filtro}
        GROUP BY b.termo_normalizado
        ORDER BY vezes DESC, ultima DESC
        LIMIT 500`,
      parametros
    );

    if (String(req.query.formato).toLowerCase() === "csv") {
      const csv = paraCsv(
        ["Termo pesquisado", "Buscas", "Ultima consulta"],
        linhas.map((l) => [l.termo, l.vezes, l.ultima])
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="buscas-sem-resultado.csv"');
      return res.send(csv);
    }

    res.json({ itens: linhas, total: linhas.length });
  })
);

/**
 * GET /api/relatorios/mais-buscados
 */
roteador.get(
  "/relatorios/mais-buscados",
  exigirBiblioteca,
  rota(async (req, res) => {
    const { condicoes, parametros } = periodo(req);
    const filtro = condicoes.length ? "WHERE " + condicoes.join(" AND ") : "";

    const linhas = await consultar(
      `SELECT b.termo_normalizado AS termo,
              COUNT(*) AS vezes,
              MAX(b.resultados) AS resultados,
              MAX(b.criado_em) AS ultima
         FROM busca_log b
         ${filtro}
        GROUP BY b.termo_normalizado
        ORDER BY vezes DESC, ultima DESC
        LIMIT 500`,
      parametros
    );

    if (String(req.query.formato).toLowerCase() === "csv") {
      const csv = paraCsv(
        ["Termo", "Buscas", "Resultados", "Ultima consulta"],
        linhas.map((l) => [l.termo, l.vezes, l.resultados, l.ultima])
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="termos-mais-buscados.csv"');
      return res.send(csv);
    }

    res.json({ itens: linhas, total: linhas.length });
  })
);

/**
 * GET /api/relatorios/interesses
 * Publicacoes mais marcadas pelos alunos, somadas. Sem identificar ninguem.
 */
roteador.get(
  "/relatorios/interesses",
  exigirBiblioteca,
  rota(async (req, res) => {
    const linhas = await consultar(
      `SELECT p.cod_publicacao, p.titulo, p.autor, a.nome AS area,
              COUNT(i.id) AS marcacoes,
              (SELECT COUNT(*) FROM exemplar e WHERE e.publicacao_id = p.id) AS exemplares
         FROM interesse i
         JOIN publicacao p ON p.id = i.publicacao_id
         JOIN area a ON a.id = p.area_id
        GROUP BY p.id, p.cod_publicacao, p.titulo, p.autor, a.nome
        ORDER BY marcacoes DESC, p.titulo
        LIMIT 500`
    );

    if (String(req.query.formato).toLowerCase() === "csv") {
      const csv = paraCsv(
        ["Codigo", "Titulo", "Autoria", "Area", "Marcacoes", "Exemplares"],
        linhas.map((l) => [l.cod_publicacao, l.titulo, l.autor, l.area, l.marcacoes, l.exemplares])
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="listas-de-interesse.csv"');
      return res.send(csv);
    }

    res.json({ itens: linhas, total: linhas.length });
  })
);

/**
 * GET /api/relatorios/resumo
 * Numeros do topo do painel.
 */
roteador.get(
  "/relatorios/resumo",
  exigirBiblioteca,
  rota(async (req, res) => {
    const [numeros] = await consultar(
      `SELECT (SELECT COUNT(*) FROM publicacao) AS publicacoes,
              (SELECT COUNT(*) FROM exemplar) AS exemplares,
              (SELECT COUNT(*) FROM busca_log) AS buscas,
              (SELECT COUNT(*) FROM busca_log WHERE resultados = 0) AS buscasSemResultado,
              (SELECT COUNT(*) FROM interesse) AS interesses,
              (SELECT COUNT(*) FROM usuario WHERE perfil = 'aluno') AS alunos`
    );
    res.json(numeros);
  })
);

module.exports = roteador;
