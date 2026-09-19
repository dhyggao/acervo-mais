"use strict";

/**
 * Reservas com protocolo.
 *
 * O protocolo e o unico elo entre o pedido feito no celular e o atendimento no
 * balcao. Por isso ele e unico no banco, e nao apenas gerado com cuidado: em
 * dois pedidos simultaneos, a restricao do banco e o que garante que ninguem
 * recebe numero repetido.
 *
 * Reserva NAO promete disponibilidade. Os relatorios da biblioteca nao trazem
 * situacao de emprestimo, entao o que o sistema faz e registrar a intencao e
 * entregar um numero para o balcao resolver.
 */

const express = require("express");
const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirAluno, exigirBiblioteca } = require("../middleware/permissao");
const { consultar, emTransacao } = require("../db");
const cpf = require("../servicos/cpf");

const roteador = express.Router();

const TENTATIVAS_PROTOCOLO = 5;

function hojeCompacto() {
  const d = new Date();
  return (
    String(d.getFullYear()).slice(2) +
    String(d.getMonth() + 1).padStart(2, "0") +
    String(d.getDate()).padStart(2, "0")
  );
}

/**
 * Cria a reserva dentro de uma transacao, tentando de novo se o protocolo
 * colidir com outro pedido feito no mesmo instante.
 */
async function criarReserva(usuarioId, publicacaoId) {
  const dia = hojeCompacto();

  for (let tentativa = 1; tentativa <= TENTATIVAS_PROTOCOLO; tentativa++) {
    try {
      return await emTransacao(async (conexao) => {
        const [contagem] = await conexao.query(
          "SELECT COUNT(*) AS feitas FROM reserva WHERE protocolo LIKE ?",
          [`R${dia}-%`]
        );
        const sequencia = String(Number(contagem[0].feitas) + tentativa).padStart(3, "0");
        const protocolo = `R${dia}-${sequencia}`;

        const [criada] = await conexao.query(
          "INSERT INTO reserva (protocolo, usuario_id, publicacao_id) VALUES (?, ?, ?)",
          [protocolo, usuarioId, publicacaoId]
        );
        return { id: criada.insertId, protocolo };
      });
    } catch (erro) {
      if (erro && erro.code === "ER_DUP_ENTRY" && tentativa < TENTATIVAS_PROTOCOLO) {
        continue;
      }
      throw erro;
    }
  }
  throw new ErroDeUso(503, "Não foi possível gerar o protocolo. Tente novamente.");
}

/**
 * POST /api/reservas   { publicacaoId }
 */
roteador.post(
  "/reservas",
  exigirAluno,
  rota(async (req, res) => {
    const publicacaoId = Number(req.body.publicacaoId);
    if (!Number.isInteger(publicacaoId) || publicacaoId < 1) {
      throw new ErroDeUso(400, "Publicação inválida.");
    }

    const publicacoes = await consultar(
      `SELECT p.id, p.titulo,
              (SELECT COUNT(*) FROM exemplar e WHERE e.publicacao_id = p.id) AS exemplares
         FROM publicacao p WHERE p.id = ? LIMIT 1`,
      [publicacaoId]
    );
    if (!publicacoes.length) throw new ErroDeUso(404, "Publicação não encontrada.");
    if (Number(publicacoes[0].exemplares) === 0) {
      throw new ErroDeUso(
        422,
        "Esta publicação não tem exemplar registrado, então não há o que retirar."
      );
    }

    const jaTem = await consultar(
      `SELECT protocolo FROM reserva
        WHERE usuario_id = ? AND publicacao_id = ? AND situacao = 'solicitada'
        LIMIT 1`,
      [req.session.usuarioId, publicacaoId]
    );
    if (jaTem.length) {
      throw new ErroDeUso(
        409,
        `Você já tem uma reserva em aberto para esta obra, protocolo ${jaTem[0].protocolo}.`
      );
    }

    const reserva = await criarReserva(req.session.usuarioId, publicacaoId);

    res.status(201).json({
      ...reserva,
      titulo: publicacoes[0].titulo,
      recado:
        "Apresente este protocolo no balcão da biblioteca. O sistema não confirma " +
        "se o exemplar está livre: isso é verificado no atendimento.",
    });
  })
);

/**
 * GET /api/reservas  : as minhas
 */
roteador.get(
  "/reservas",
  exigirAluno,
  rota(async (req, res) => {
    const itens = await consultar(
      `SELECT r.id, r.protocolo, r.situacao, r.criado_em, r.atendida_em,
              p.id AS publicacao_id, p.cod_publicacao, p.titulo, p.autor,
              a.nome AS area, a.cor AS area_cor
         FROM reserva r
         JOIN publicacao p ON p.id = r.publicacao_id
         JOIN area a ON a.id = p.area_id
        WHERE r.usuario_id = ?
        ORDER BY r.criado_em DESC`,
      [req.session.usuarioId]
    );
    res.json({ itens, total: itens.length });
  })
);

/**
 * DELETE /api/reservas/:id  : o aluno desiste
 */
roteador.delete(
  "/reservas/:id",
  exigirAluno,
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new ErroDeUso(400, "Reserva inválida.");

    const { executar } = require("../db");
    const resultado = await executar(
      `UPDATE reserva SET situacao = 'cancelada', atendida_em = NOW()
        WHERE id = ? AND usuario_id = ? AND situacao = 'solicitada'`,
      [id, req.session.usuarioId]
    );
    if (resultado.affectedRows === 0) {
      throw new ErroDeUso(404, "Reserva não encontrada ou já encerrada.");
    }
    res.json({ ok: true });
  })
);

/**
 * GET /api/reservas/fila  : a fila de retirada, para o balcao
 *
 * Aqui o nome e a matricula aparecem, porque e para isso que serve: entregar o
 * livro para a pessoa certa. O CPF vai mascarado.
 */
roteador.get(
  "/reservas/fila",
  exigirBiblioteca,
  rota(async (req, res) => {
    const situacao = ["solicitada", "retirada", "cancelada"].includes(req.query.situacao)
      ? req.query.situacao
      : "solicitada";

    const linhas = await consultar(
      `SELECT r.id, r.protocolo, r.situacao, r.criado_em, r.atendida_em,
              u.nome AS aluno, u.matricula, u.cpf, u.curso, u.telefone, u.email,
              p.cod_publicacao, p.titulo, a.nome AS area,
              (SELECT COUNT(*) FROM exemplar e WHERE e.publicacao_id = p.id) AS exemplares
         FROM reserva r
         JOIN usuario u ON u.id = r.usuario_id
         JOIN publicacao p ON p.id = r.publicacao_id
         JOIN area a ON a.id = p.area_id
        WHERE r.situacao = ?
        ORDER BY r.criado_em ASC
        LIMIT 300`,
      [situacao]
    );

    const itens = linhas.map((l) => ({ ...l, cpf: cpf.mascarar(l.cpf) }));

    if (String(req.query.formato).toLowerCase() === "csv") {
      const escapar = (v) => {
        const t = v === null || v === undefined ? "" : String(v);
        return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
      };
      const cabecalho = [
        "Protocolo", "Aluno", "Matricula", "CPF", "Curso", "Telefone",
        "Publicacao", "Codigo", "Area", "Solicitada em",
      ];
      /* o CSV e de uso interno do setor e sai com o CPF completo, porque e o
         documento que o atendimento confere */
      const corpo = linhas.map((l) => [
        l.protocolo, l.aluno, l.matricula, cpf.formatar(l.cpf), l.curso, l.telefone,
        l.titulo, l.cod_publicacao, l.area, l.criado_em,
      ]);
      const csv =
        "﻿" +
        [cabecalho.join(";")].concat(corpo.map((c) => c.map(escapar).join(";"))).join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="fila-de-retirada.csv"');
      return res.send(csv);
    }

    res.json({ itens, total: itens.length, situacao });
  })
);

/**
 * PATCH /api/reservas/:id  : o balcao marca como retirada ou cancelada
 */
roteador.patch(
  "/reservas/:id",
  exigirBiblioteca,
  rota(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new ErroDeUso(400, "Reserva inválida.");

    const situacao = String(req.body.situacao || "");
    if (!["retirada", "cancelada"].includes(situacao)) {
      throw new ErroDeUso(422, "Situação deve ser 'retirada' ou 'cancelada'.");
    }

    const { executar } = require("../db");
    const resultado = await executar(
      "UPDATE reserva SET situacao = ?, atendida_em = NOW() WHERE id = ? AND situacao = 'solicitada'",
      [situacao, id]
    );
    if (resultado.affectedRows === 0) {
      throw new ErroDeUso(404, "Reserva não encontrada ou já encerrada.");
    }
    res.json({ ok: true, situacao });
  })
);

module.exports = roteador;
