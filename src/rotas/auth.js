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
const cpfUtil = require("../servicos/cpf");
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
    curso: usuario.curso,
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
    const curso = texto(req.body.curso, 120) || null;
    const telefone = texto(req.body.telefone, 20) || null;
    const cpf = cpfUtil.normalizar(req.body.cpf);
    const senha = String(req.body.senha || "");

    const problemas = {};
    if (nome.length < 3) problemas.nome = "Informe seu nome completo.";
    if (!emailValido(email)) problemas.email = "Informe um e-mail válido.";
    /* a matricula aceita de 4 a 20 caracteres sem espaco: o padrao do CIESA
       ainda nao foi informado, e essa regra deve apertar quando a secretaria
       confirmar o formato */
    if (!/^\S{4,20}$/.test(matricula)) {
      problemas.matricula = "A matrícula tem de 4 a 20 caracteres, sem espaços.";
    }
    if (!cpfUtil.valido(req.body.cpf)) {
      problemas.cpf = "CPF inválido. Confira os números digitados.";
    }
    if (senha.length < SENHA_MINIMA) {
      problemas.senha = `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`;
    }

    if (Object.keys(problemas).length) {
      return res.status(422).json({
        erro: "Confira os campos destacados.",
        campos: problemas,
      });
    }

    /* e-mail, CPF e matricula sao unicos: duas pessoas dividindo qualquer um
       deles quebraria a identificacao no balcao */
    const jaExiste = await consultar(
      "SELECT email, cpf, matricula FROM usuario WHERE email = ? OR cpf = ? OR matricula = ? LIMIT 1",
      [email, cpf, matricula]
    );
    if (jaExiste.length) {
      const achado = jaExiste[0];
      if (achado.email === email) throw new ErroDeUso(409, "Já existe uma conta com este e-mail.");
      if (achado.cpf === cpf) throw new ErroDeUso(409, "Já existe uma conta com este CPF.");
      throw new ErroDeUso(409, "Já existe uma conta com esta matrícula.");
    }

    const hash = await bcrypt.hash(senha, CUSTO_BCRYPT);
    const criado = await executar(
      `INSERT INTO usuario (nome, email, senha_hash, matricula, cpf, curso, telefone, perfil)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'aluno')
       RETURNING id`,
      [nome, email, hash, matricula, cpf, curso, telefone]
    );
    const id = criado.linhas[0].id;

    req.session.usuarioId = id;
    req.session.perfil = "aluno";
    req.session.nome = nome;

    res.status(201).json({
      usuario: { id, nome, email, matricula, curso, perfil: "aluno" },
    });
  })
);

/**
 * POST /api/auth/login
 */
roteador.post(
  "/auth/login",
  rota(async (req, res) => {
    /* o mesmo campo aceita RA e e-mail: o aluno decora a matricula, que esta
       na carteirinha, e nem sempre lembra o e-mail institucional */
    const identificador = texto(req.body.identificador || req.body.email, 190).toLowerCase();
    const senha = String(req.body.senha || "");

    if (!identificador || !senha) {
      throw new ErroDeUso(422, "Informe o RA ou e-mail e a senha.");
    }

    if (limitador.bloqueado(identificador)) {
      throw new ErroDeUso(
        429,
        `Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.`
      );
    }

    const encontrados = await consultar(
      "SELECT id, nome, email, senha_hash, matricula, curso, perfil, ativo " +
        "FROM usuario WHERE email = ? OR LOWER(matricula) = ? LIMIT 1",
      [identificador, identificador]
    );

    /* compara sempre, mesmo sem usuario: responder na hora quando o e-mail nao
       existe revela pelo tempo de resposta quem tem conta */
    const usuario = encontrados[0];
    const hashParaComparar = usuario
      ? usuario.senha_hash
      : "$2b$12$invalidoinvalidoinvalidoinvalidoinvalidoinvalidoinvalidoinva";
    const confere = await bcrypt.compare(senha, hashParaComparar);

    if (!usuario || !confere || !usuario.ativo) {
      limitador.registrarFalha(identificador);
      throw new ErroDeUso(401, FALHA_LOGIN);
    }

    limitador.limparSucesso(identificador);
    req.session.usuarioId = usuario.id;
    req.session.perfil = usuario.perfil;
    req.session.nome = usuario.nome;

    await executar("UPDATE usuario SET ultimo_acesso = NOW() WHERE id = ?", [usuario.id]);

    res.json({ usuario: publico(usuario) });
  })
);

/**
 * POST /api/auth/senha
 * Troca da propria senha, por quem esta logado. E o passo seguinte a
 * redefinicao no balcao: o aluno entra com a senha provisoria e escolhe a sua.
 *
 * Pede a senha atual: sem ela, quem achasse o computador da biblioteca com a
 * sessao de outra pessoa aberta poderia tomar a conta. Erros seguidos na senha
 * atual caem no mesmo limite do login. As outras sessoes da conta sao
 * encerradas; a desta tela continua.
 */
roteador.post(
  "/auth/senha",
  exigirLogin,
  rota(async (req, res) => {
    const id = req.session.usuarioId;
    const atual = String(req.body.senhaAtual || "");
    const nova = String(req.body.senhaNova || "");

    if (!atual || !nova) throw new ErroDeUso(422, "Informe a senha atual e a nova.");
    if (nova.length < SENHA_MINIMA) {
      throw new ErroDeUso(422, `A nova senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
    }
    if (nova === atual) throw new ErroDeUso(422, "A nova senha precisa ser diferente da atual.");

    const chaveLimite = "troca-senha:" + id;
    if (limitador.bloqueado(chaveLimite)) {
      throw new ErroDeUso(429, "Muitas tentativas seguidas. Aguarde 15 minutos e tente de novo.");
    }

    const [conta] = await consultar("SELECT senha_hash FROM usuario WHERE id = ? AND ativo", [id]);
    if (!conta) {
      req.session.destroy(() => {});
      throw new ErroDeUso(401, "Entre na sua conta para continuar.");
    }
    /* 422, e nao 401: a sessao continua valida, so a senha digitada nao */
    if (!(await bcrypt.compare(atual, conta.senha_hash))) {
      limitador.registrarFalha(chaveLimite);
      throw new ErroDeUso(422, "A senha atual não confere.");
    }

    const hash = await bcrypt.hash(nova, CUSTO_BCRYPT);
    await executar("UPDATE usuario SET senha_hash = ? WHERE id = ?", [hash, id]);
    await executar(
      "DELETE FROM sessions WHERE (sess::jsonb ->> 'usuarioId') = ? AND sid <> ?",
      [String(id), req.sessionID]
    );
    limitador.limparSucesso(chaveLimite);

    res.json({ ok: true });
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
      "SELECT id, nome, email, matricula, curso, perfil FROM usuario WHERE id = ? AND ativo LIMIT 1",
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
