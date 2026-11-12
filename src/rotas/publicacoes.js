"use strict";

/**
 * Rotas publicas de consulta. Nenhuma delas exige login (RN09).
 */

const fs = require("node:fs/promises");
const path = require("node:path");
const express = require("express");
const QRCode = require("qrcode");
const { rota, ErroDeUso } = require("../middleware/erros");
const { consultar, executar } = require("../db");
const { normalizar } = require("../servicos/texto");
const busca = require("../servicos/busca");

const roteador = express.Router();

/* area e curso chegam pela URL, digitados ou vindos de QR Code: "direito" tem
   de achar "DIREITO" e "administracao", "ADMINISTRAÇÃO". O PostgreSQL compara
   texto ao pe da letra, entao a tolerancia e pedida aqui. */
const NOME_IGUAL = "unaccent(UPPER(nome)) = unaccent(UPPER(?))";

/* o mesmo parametro aceita o id. Texto que nao e inteiro vira 0, que nao
   existe, em vez de chegar ao banco e estourar a conversao para INTEGER. */
function idOuZero(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : 0;
}

/* A busca do catalogo roda enquanto o aluno digita, entao "c", "ci", "cie" e
   "ciencias" chegam como consultas separadas. Uma consulta que continua ou
   apaga a anterior da mesma pessoa, dentro desta janela, e a mesma busca. */
const JANELA_DIGITACAO_MS = 30 * 1000;
const ultimaBusca = new Map();

function quemBusca(req, usuarioId) {
  if (usuarioId) return "u:" + usuarioId;
  return "a:" + req.ip + "|" + String(req.get("user-agent") || "").slice(0, 200);
}

function esquecerBuscasAntigas(agora) {
  if (ultimaBusca.size < 1000) return;
  for (const [chave, busca] of ultimaBusca) {
    if (agora - busca.em > JANELA_DIGITACAO_MS) ultimaBusca.delete(chave);
  }
}

/**
 * Grava a consulta no busca_log.
 *
 * RN07: toda busca e registrada, inclusive a que devolve zero. E a materia
 * prima do relatorio que a biblioteca usa para decidir aquisicoes, entao a
 * falha em registrar nunca pode derrubar a resposta ao aluno.
 *
 * "Toda busca" conta o que a pessoa quis procurar, nao cada tecla: a digitacao
 * progressiva, a troca de pagina e a de ordenacao atualizam a linha da busca
 * em andamento, e fica gravado o termo final.
 */
async function registrarBusca({ quem, termo, areaId, resultados, usuarioId }) {
  const limpo = String(termo || "").trim();
  if (!limpo) return;
  const normalizado = normalizar(limpo).slice(0, 300);
  const agora = Date.now();

  try {
    const anterior = ultimaBusca.get(quem);
    const continua =
      anterior &&
      agora - anterior.em <= JANELA_DIGITACAO_MS &&
      (normalizado.startsWith(anterior.termo) || anterior.termo.startsWith(normalizado));

    if (continua) {
      await executar(
        `UPDATE busca_log
            SET termo = ?, termo_normalizado = ?, area_id = ?, resultados = ?, criado_em = NOW()
          WHERE id = ?`,
        [limpo.slice(0, 300), normalizado, areaId, resultados, anterior.id]
      );
      ultimaBusca.set(quem, { id: anterior.id, termo: normalizado, em: agora });
      return;
    }

    const resultado = await executar(
      `INSERT INTO busca_log (termo, termo_normalizado, area_id, resultados, usuario_id)
       VALUES (?, ?, ?, ?, ?)
       RETURNING id`,
      [limpo.slice(0, 300), normalizado, areaId, resultados, usuarioId]
    );
    esquecerBuscasAntigas(agora);
    ultimaBusca.set(quem, { id: resultado.linhas[0].id, termo: normalizado, em: agora });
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
        `SELECT id FROM area WHERE ${NOME_IGUAL} OR id = ? LIMIT 1`,
        [String(req.query.area), idOuZero(req.query.area)]
      );
      if (achadas.length === 0) {
        throw new ErroDeUso(404, `Area nao encontrada: ${req.query.area}`);
      }
      areaId = achadas[0].id;
    }

    let cursoId = null;
    if (req.query.curso) {
      const achados = await consultar(
        `SELECT id FROM curso WHERE ${NOME_IGUAL} OR id = ? LIMIT 1`,
        [String(req.query.curso), idOuZero(req.query.curso)]
      );
      if (achados.length === 0) {
        throw new ErroDeUso(404, `Curso nao encontrado: ${req.query.curso}`);
      }
      cursoId = achados[0].id;
    }

    const resultado = await busca.buscar({ q, areaId, cursoId, ordem, pagina, porPagina });

    /* a consulta da equipe no "Gerenciar acervo" nao e procura de aluno e
       distorceria o relatorio de demanda */
    const perfil = req.session && req.session.perfil;
    if (perfil !== "bibliotecario" && perfil !== "admin") {
      const usuarioId = req.session && req.session.usuarioId ? req.session.usuarioId : null;
      await registrarBusca({
        quem: quemBusca(req, usuarioId),
        termo: q,
        areaId,
        resultados: resultado.total,
        usuarioId,
      });
    }

    res.json({
      ...resultado,
      filtros: { q, area: req.query.area || null, curso: req.query.curso || null, ordem },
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
 * GET /api/areas/:id/qr.svg
 *
 * QR Code da area, para a bibliotecaria imprimir e colar na estante. O aluno
 * aponta o celular na prateleira de Direito e cai no catalogo ja filtrado.
 *
 * O endereco gravado no QR vem de URL_PUBLICA no .env. Sem isso, usa o
 * endereco da propria requisicao, que em desenvolvimento e localhost e NAO
 * funciona em celular nenhum: e a diferenca entre um QR de demonstracao e um
 * QR que serve na parede da biblioteca.
 */
roteador.get(
  "/areas/:id/qr.svg",
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new ErroDeUso(400, "Área inválida.");

    const achadas = await consultar("SELECT id, nome, cor FROM area WHERE id = ? LIMIT 1", [id]);
    if (!achadas.length) throw new ErroDeUso(404, "Área não encontrada.");
    const area = achadas[0];

    const base =
      process.env.URL_PUBLICA ||
      `${req.protocol}://${req.get("host")}`;
    const destino = `${base.replace(/\/+$/, "")}/acervo.html?area=${encodeURIComponent(area.nome)}`;

    const svg = await QRCode.toString(destino, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: area.cor || "#2E3BE0", light: "#FFFFFF" },
    });

    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    if (req.query.baixar) {
      const arquivo = area.nome.normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^A-Za-z0-9]+/g, "-").toLowerCase();
      res.setHeader("Content-Disposition", `attachment; filename="qr-${arquivo}.svg"`);
    }
    res.send(svg);
  })
);

/**
 * GET /api/capas
 *
 * Codigos das publicacoes que tem foto em publico/capas. A interface pergunta
 * uma vez e so pede a foto das que existem: sem isso, cada ficha da lista
 * dispara um pedido que volta 404, e numa rede lenta sao vinte viagens
 * perdidas a cada busca. A leitura da pasta vale por um minuto, para que uma
 * capa nova apareca sem reiniciar o servidor.
 */
const PASTA_CAPAS = path.join(__dirname, "..", "..", "publico", "capas");
const VALIDADE_CAPAS_MS = 60 * 1000;
let capasLidas = { em: 0, codigos: [] };

roteador.get(
  "/capas",
  rota(async (req, res) => {
    if (Date.now() - capasLidas.em > VALIDADE_CAPAS_MS) {
      const arquivos = await fs.readdir(PASTA_CAPAS).catch(() => []);
      capasLidas = {
        em: Date.now(),
        codigos: arquivos.filter((a) => a.endsWith(".jpg")).map((a) => a.slice(0, -4)),
      };
    }
    res.setHeader("Cache-Control", "public, max-age=60");
    res.json(capasLidas.codigos);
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
