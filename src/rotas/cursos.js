"use strict";

/**
 * Cursos: agrupamento de areas do conhecimento.
 *
 * O aluno de Analise e Desenvolvimento de Sistemas nao sabe se o livro que ele
 * precisa esta em Informatica, Matematica ou Estatistica. O curso reune essas
 * areas num recorte so.
 *
 * O agrupamento vive em tabela, nao em codigo, porque e provisorio: a
 * bibliografia real vem das coordenacoes, e quando chegar a correcao e feita
 * no banco.
 */

const express = require("express");
const { rota } = require("../middleware/erros");
const { consultar } = require("../db");

const roteador = express.Router();

roteador.get(
  "/cursos",
  rota(async (req, res) => {
    const itens = await consultar(
      `SELECT c.id, c.nome,
              COUNT(DISTINCT ca.area_id) AS areas,
              COUNT(DISTINCT p.id) AS publicacoes
         FROM curso c
         LEFT JOIN curso_area ca ON ca.curso_id = c.id
         LEFT JOIN publicacao p ON p.area_id = ca.area_id
        GROUP BY c.id, c.nome
       HAVING COUNT(DISTINCT p.id) > 0
        ORDER BY c.nome`
    );
    res.json({
      itens,
      total: itens.length,
      aviso:
        "Agrupamento proposto pelo sistema, a validar com as coordenações. " +
        "A bibliografia por disciplina não existe nos relatórios do acervo.",
    });
  })
);

module.exports = roteador;
