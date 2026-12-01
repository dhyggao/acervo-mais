"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { gerarSenhaProvisoria, PALAVRAS } = require("../src/servicos/senha");

test("senha provisoria: palavra, hifen e seis algarismos", () => {
  for (let i = 0; i < 200; i++) {
    const senha = gerarSenhaProvisoria();
    const [palavra, numero] = senha.split("-");
    assert.ok(PALAVRAS.includes(palavra), `palavra fora da lista: ${senha}`);
    assert.match(numero, /^\d{6}$/);
  }
});

test("senha provisoria: respeita o minimo de 8 caracteres do cadastro", () => {
  for (let i = 0; i < 200; i++) assert.ok(gerarSenhaProvisoria().length >= 8);
});

test("senha provisoria: nao se repete em sequencia", () => {
  const vistas = new Set();
  for (let i = 0; i < 50; i++) vistas.add(gerarSenhaProvisoria());
  assert.ok(vistas.size >= 49, "o sorteio repetiu senhas demais");
});
