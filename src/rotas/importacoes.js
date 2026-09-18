"use strict";

/**
 * Importacao de listas pela tela e historico. Exige perfil da biblioteca.
 */

const express = require("express");
const multer = require("multer");

const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirBiblioteca } = require("../middleware/permissao");
const { importarArquivo } = require("../servicos/importador");
const { consultar } = require("../db");

const roteador = express.Router();

const limiteMb = Number(process.env.UPLOAD_MAX_MB || 25);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: limiteMb * 1024 * 1024 },
  fileFilter(req, arquivo, aceitar) {
    const nome = String(arquivo.originalname || "").toLowerCase();
    if (nome.endsWith(".pdf") || nome.endsWith(".csv")) return aceitar(null, true);
    aceitar(new ErroDeUso(422, "Envie um arquivo .pdf ou .csv."));
  },
});

roteador.post(
  "/importacoes",
  exigirBiblioteca,
  upload.single("arquivo"),
  rota(async (req, res) => {
    if (!req.file) {
      throw new ErroDeUso(422, "Nenhum arquivo foi enviado.");
    }

    const relatorio = await importarArquivo({
      origem: req.file.buffer,
      nomeArquivo: req.file.originalname,
      usuarioId: req.session.usuarioId,
    });

    res.status(201).json(relatorio);
  })
);

roteador.get(
  "/importacoes",
  exigirBiblioteca,
  rota(async (req, res) => {
    const itens = await consultar(
      `SELECT i.id, i.nome_arquivo, i.data_emissao_relatorio, i.data_importacao,
              i.publicacoes_lidas, i.exemplares_lidos, i.exemplares_distintos,
              i.total_declarado_relatorio, i.divergencia, i.status,
              a.nome AS area, u.nome AS usuario
         FROM importacao i
         LEFT JOIN area a ON a.id = i.area_id
         LEFT JOIN usuario u ON u.id = i.usuario_id
        ORDER BY i.data_importacao DESC, i.id DESC
        LIMIT 200`
    );
    res.json({ itens, total: itens.length });
  })
);

roteador.get(
  "/importacoes/:id",
  exigirBiblioteca,
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new ErroDeUso(400, "Importação inválida.");
    const achadas = await consultar(
      `SELECT i.*, a.nome AS area FROM importacao i
         LEFT JOIN area a ON a.id = i.area_id
        WHERE i.id = ? LIMIT 1`,
      [id]
    );
    if (!achadas.length) throw new ErroDeUso(404, "Importação não encontrada.");
    res.json(achadas[0]);
  })
);

module.exports = roteador;
