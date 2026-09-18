"use strict";

/**
 * Cadastro de alunos, login e sessao.
 *
 * Dados pessoais: guardamos o minimo, ou seja, nome, e-mail institucional e
 * matricula. Nao ha historico de leitura ligado a pessoa, e os relatorios
 * entregues a biblioteca sao sempre agregados.
 */

const express = require("express");
const bcrypt = require("bcrypt");

const { rota, ErroDeUso } = require("../middleware/erros");
const { exigirLogin } = require("../middleware/permissao");
const limitador = require("../middleware/limitador");
const { consultar, executar } = require("../db");

const roteador = express.Router();

const CUSTO_BCRYPT = 12;
const SENHA_MINIMA = 8;

/* mensagem unica para senha errada e e-mail inexistente: revelar a diferenca
   entrega ao atacante a lista de quem tem conta */
const FALHA_LOGIN = "E-mail ou senha incorretos.";

function texto(valor, maximo) {
  return String(valor === undefined || valor === null ? "" : valor).trim().slice(0, maximo);
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function publico(usuario) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    matricula: usuario.matricula,
    perfil: usuario.perfil,
  };
}

/**
 * POST /api/auth/registrar
 * Cria conta de aluno.
 */
roteador.post(
  "/auth/registrar",
  rota(async (req, res) => {
    const nome = texto(req.body.nome, 160);
    const email = texto(req.body.email, 190).toLowerCase();
    const matricula = texto(req.body.matricula, 30);
    const senha = String(req.body.senha || "");

    const problemas = {};
    if (nome.length < 3) problemas.nome = "Informe seu nome completo.";
    if (!emailValido(email)) problemas.email = "Informe um e-mail válido.";
    if (matricula.length < 4) problemas.matricula = "Informe sua matrícula.";
    if (senha.length < SENHA_MINIMA) {
      problemas.senha = `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`;
    }

    if (Object.keys(problemas).length) {
      return res.status(422).json({
        erro: "Confira os campos destacados.",
        campos: problemas,
      });
    }

    const jaExiste = await consultar(
      "SELECT id FROM usuario WHERE email = ? LIMIT 1",
      [email]
    );
    if (jaExiste.length) {
      throw new ErroDeUso(409, "Já existe uma conta com este e-mail.");
    }

    const hash = await bcrypt.hash(senha, CUSTO_BCRYPT);
    const criado = await executar(
      `INSERT INTO usuario (nome, email, senha_hash, matricula, perfil)
       VALUES (?, ?, ?, ?, 'aluno')`,
      [nome, email, hash, matricula]
    );

    req.session.usuarioId = criado.insertId;
    req.session.perfil = "aluno";
    req.session.nome = nome;

    res.status(201).json({
      usuario: { id: criado.insertId, nome, email, matricula, perfil: "aluno" },
    });
  })
);

/**
 * POST /api/auth/login
 */
roteador.post(
  "/auth/login",
  rota(async (req, res) => {
    const email = texto(req.body.email, 190).toLowerCase();
    const senha = String(req.body.senha || "");

    if (!email || !senha) {
      throw new ErroDeUso(422, "Informe o e-mail e a senha.");
    }

    if (limitador.bloqueado(email)) {
      throw new ErroDeUso(
        429,
        `Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.`
      );
    }

    const encontrados = await consultar(
      "SELECT id, nome, email, senha_hash, matricula, perfil, ativo FROM usuario WHERE email = ? LIMIT 1",
      [email]
    );

    /* compara sempre, mesmo sem usuario: responder na hora quando o e-mail nao
       existe revela pelo tempo de resposta quem tem conta */
    const usuario = encontrados[0];
    const hashParaComparar = usuario
      ? usuario.senha_hash
      : "$2b$12$invalidoinvalidoinvalidoinvalidoinvalidoinvalidoinvalidoinva";
    const confere = await bcrypt.compare(senha, hashParaComparar);

    if (!usuario || !confere || !usuario.ativo) {
      limitador.registrarFalha(email);
      throw new ErroDeUso(401, FALHA_LOGIN);
    }

    limitador.limparSucesso(email);
    req.session.usuarioId = usuario.id;
    req.session.perfil = usuario.perfil;
    req.session.nome = usuario.nome;

    await executar("UPDATE usuario SET ultimo_acesso = NOW() WHERE id = ?", [usuario.id]);

    res.json({ usuario: publico(usuario) });
  })
);

/**
 * POST /api/auth/logout
 */
roteador.post(
  "/auth/logout",
  exigirLogin,
  rota(async (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("acervomais.sid");
      res.json({ ok: true });
    });
  })
);

/**
 * GET /api/auth/eu
 * Devolve quem esta na sessao. Responde 200 com usuario nulo quando nao ha
 * ninguem logado, para a tela poder desenhar o cabecalho sem tratar erro.
 */
roteador.get(
  "/auth/eu",
  rota(async (req, res) => {
    if (!req.session || !req.session.usuarioId) {
      return res.json({ usuario: null });
    }
    const encontrados = await consultar(
      "SELECT id, nome, email, matricula, perfil FROM usuario WHERE id = ? AND ativo = 1 LIMIT 1",
      [req.session.usuarioId]
    );
    if (!encontrados.length) {
      req.session.destroy(() => {});
      return res.json({ usuario: null });
    }
    res.json({ usuario: publico(encontrados[0]) });
  })
);

module.exports = roteador;
