"use strict";

/**
 * Lista de interesse do aluno.
 *
 * Nao e reserva. O aluno marca o que pretende buscar na biblioteca, e a soma
 * dessas marcacoes mostra a demanda para a equipe, sem prometer que o exemplar
 * esta livre (RN06).
 */

const express = require("express");
const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirAluno } = require("../middleware/permissao");
const { consultar, executar } = require("../db");

const roteador = express.Router();

roteador.get(
  "/interesses",
  exigirAluno,
  rota(async (req, res) => {
    const itens = await consultar(
      `SELECT i.id, i.criado_em,
              p.id AS publicacao_id, p.cod_publicacao, p.titulo, p.autor, p.ano,
              a.nome AS area, a.cor AS area_cor,
              (SELECT COUNT(*) FROM exemplar e WHERE e.publicacao_id = p.id) AS exemplares
         FROM interesse i
         JOIN publicacao p ON p.id = i.publicacao_id
         JOIN area a ON a.id = p.area_id
        WHERE i.usuario_id = ?
        ORDER BY i.criado_em DESC`,
      [req.session.usuarioId]
    );
    res.json({ itens, total: itens.length });
  })
);

roteador.post(
  "/interesses",
  exigirAluno,
  rota(async (req, res) => {
    const publicacaoId = Number(req.body.publicacaoId);
    if (!Number.isInteger(publicacaoId) || publicacaoId < 1) {
      throw new ErroDeUso(400, "Publicação inválida.");
    }

    const existe = await consultar("SELECT id FROM publicacao WHERE id = ? LIMIT 1", [
      publicacaoId,
    ]);
    if (!existe.length) throw new ErroDeUso(404, "Publicação não encontrada.");

    const repetido = await consultar(
      "SELECT id FROM interesse WHERE usuario_id = ? AND publicacao_id = ? LIMIT 1",
      [req.session.usuarioId, publicacaoId]
    );
    if (repetido.length) {
      throw new ErroDeUso(409, "Esta publicação já está na sua lista.");
    }

    const criado = await executar(
      "INSERT INTO interesse (usuario_id, publicacao_id) VALUES (?, ?) RETURNING id",
      [req.session.usuarioId, publicacaoId]
    );
    res.status(201).json({ id: criado.linhas[0].id });
  })
);

roteador.delete(
  "/interesses/:id",
  exigirAluno,
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      throw new ErroDeUso(400, "Item inválido.");
    }
    /* o filtro por usuario_id e o que impede alguem apagar item de outro */
    const resultado = await executar(
      "DELETE FROM interesse WHERE id = ? AND usuario_id = ?",
      [id, req.session.usuarioId]
    );
    if (resultado.afetadas === 0) {
      throw new ErroDeUso(404, "Item não encontrado na sua lista.");
    }
    res.json({ ok: true });
  })
);

module.exports = roteador;
