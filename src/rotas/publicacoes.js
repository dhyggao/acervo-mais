"use strict";

/**
 * Rotas publicas de consulta. Nenhuma delas exige login (RN09).
 */

const express = require("express");
const { rota, ErroDeUso } = require("../middleware/erros");
const { consultar, executar } = require("../db");
const { normalizar } = require("../servicos/texto");
const busca = require("../servicos/busca");

const roteador = express.Router();

/**
 * Grava a consulta no busca_log.
 *
 * RN07: toda busca e registrada, inclusive a que devolve zero. E a materia
 * prima do relatorio que a biblioteca usa para decidir aquisicoes, entao a
 * falha em registrar nunca pode derrubar a resposta ao aluno.
 */
async function registrarBusca({ termo, areaId, resultados, usuarioId }) {
  const limpo = String(termo || "").trim();
  if (!limpo) return;
  try {
    await executar(
      `INSERT INTO busca_log (termo, termo_normalizado, area_id, resultados, usuario_id)
       VALUES (?, ?, ?, ?, ?)`,
      [limpo.slice(0, 300), normalizar(limpo).slice(0, 300), areaId, resultados, usuarioId]
    );
  } catch (erro) {
    console.error("[busca_log] nao foi possivel registrar a busca:", erro.message);
  }
}

/**
 * GET /api/publicacoes
 * Parametros: q, area, ordem (titulo|exemplares|ano), pagina, porPagina
 */
roteador.get(
  "/publicacoes",
  rota(async (req, res) => {
    const q = String(req.query.q || "");
    const ordem = String(req.query.ordem || "titulo");
    const pagina = Number(req.query.pagina || 1);
    const porPagina = req.query.porPagina ? Number(req.query.porPagina) : undefined;

    if (req.query.porPagina && Number(req.query.porPagina) > busca.POR_PAGINA_MAXIMO) {
      throw new ErroDeUso(
        422,
        `O maximo por requisicao e ${busca.POR_PAGINA_MAXIMO} itens.`
      );
    }

    let areaId = null;
    if (req.query.area) {
      const achadas = await consultar(
        "SELECT id FROM area WHERE nome = ? OR id = ? LIMIT 1",
        [String(req.query.area), Number(req.query.area) || 0]
      );
      if (achadas.length === 0) {
        throw new ErroDeUso(404, `Area nao encontrada: ${req.query.area}`);
      }
      areaId = achadas[0].id;
    }

    const resultado = await busca.buscar({ q, areaId, ordem, pagina, porPagina });

    await registrarBusca({
      termo: q,
      areaId,
      resultados: resultado.total,
      usuarioId: req.session && req.session.usuarioId ? req.session.usuarioId : null,
    });

    res.json({
      ...resultado,
      filtros: { q, area: req.query.area || null, ordem },
    });
  })
);

/**
 * GET /api/publicacoes/:id
 */
roteador.get(
  "/publicacoes/:id",
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      throw new ErroDeUso(400, "Identificador de publicacao invalido.");
    }
    const encontrada = await busca.ficha(id);
    if (!encontrada) {
      throw new ErroDeUso(404, "Publicacao nao encontrada.");
    }
    res.json(encontrada);
  })
);

/**
 * GET /api/areas
 */
roteador.get(
  "/areas",
  rota(async (req, res) => {
    res.json(await busca.areas());
  })
);

/**
 * GET /api/estatisticas
 */
roteador.get(
  "/estatisticas",
  rota(async (req, res) => {
    res.json(await busca.estatisticas());
  })
);

module.exports = roteador;
