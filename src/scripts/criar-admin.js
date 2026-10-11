"use strict";

/**
 * Cria o primeiro usuario administrador.
 *
 *   npm run criar-admin
 *
 * Le ADMIN_NOME, ADMIN_EMAIL e ADMIN_SENHA do .env. A senha nunca fica no
 * codigo nem no banco em claro: e gravada como hash bcrypt.
 */

require("dotenv").config();
const bcrypt = require("bcrypt");
const { consultar, executar, encerrar } = require("../db");

const CUSTO = 12;
const SENHA_MINIMA = 8;

async function principal() {
  const nome = String(process.env.ADMIN_NOME || "").trim();
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const senha = String(process.env.ADMIN_SENHA || "");

  const faltando = [];
  if (!nome) faltando.push("ADMIN_NOME");
  if (!email) faltando.push("ADMIN_EMAIL");
  if (!senha) faltando.push("ADMIN_SENHA");

  if (faltando.length) {
    console.error("Preencha no .env: " + faltando.join(", "));
    console.error("A senha nao pode ficar no codigo, por isso vem de variavel de ambiente.");
    process.exitCode = 1;
    return;
  }

  if (senha.length < SENHA_MINIMA) {
    console.error(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
    process.exitCode = 1;
    return;
  }

  const hash = await bcrypt.hash(senha, CUSTO);
  const existentes = await consultar("SELECT id FROM usuario WHERE email = ? LIMIT 1", [email]);

  if (existentes.length) {
    await executar(
      "UPDATE usuario SET nome = ?, senha_hash = ?, perfil = 'admin', ativo = TRUE WHERE id = ?",
      [nome, hash, existentes[0].id]
    );
    console.log(`Administrador atualizado: ${email}`);
  } else {
    await executar(
      "INSERT INTO usuario (nome, email, senha_hash, perfil) VALUES (?, ?, ?, 'admin')",
      [nome, email, hash]
    );
    console.log(`Administrador criado: ${email}`);
  }

  console.log("Entre em http://localhost:3000/login.html");
  await encerrar();
}

principal().catch(async (erro) => {
  console.error("Falha ao criar o administrador:");
  console.error(erro.message);
  await encerrar();
  process.exitCode = 1;
});
