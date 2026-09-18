"use strict";

/**
 * Limite de tentativas de login: 5 por e-mail a cada 15 minutos.
 *
 * Guardado em memoria de proposito. O objetivo aqui e frear tentativa de
 * adivinhar senha num servidor local, nao montar defesa distribuida. Se o
 * sistema for para um servidor de verdade, isto vira uma tabela ou um Redis.
 */

const JANELA_MS = 15 * 60 * 1000;
const MAXIMO = 5;

const tentativas = new Map();

function chave(email) {
  return String(email || "").trim().toLowerCase();
}

function limpar(agora) {
  for (const [k, registro] of tentativas) {
    if (agora - registro.inicio > JANELA_MS) tentativas.delete(k);
  }
}

/**
 * Verdadeiro quando o e-mail ja estourou o limite da janela.
 */
function bloqueado(email) {
  const agora = Date.now();
  limpar(agora);
  const registro = tentativas.get(chave(email));
  if (!registro) return false;
  if (agora - registro.inicio > JANELA_MS) {
    tentativas.delete(chave(email));
    return false;
  }
  return registro.contagem >= MAXIMO;
}

function registrarFalha(email) {
  const agora = Date.now();
  const k = chave(email);
  const registro = tentativas.get(k);
  if (!registro || agora - registro.inicio > JANELA_MS) {
    tentativas.set(k, { inicio: agora, contagem: 1 });
    return;
  }
  registro.contagem++;
}

function limparSucesso(email) {
  tentativas.delete(chave(email));
}

module.exports = { bloqueado, registrarFalha, limparSucesso, MAXIMO };
