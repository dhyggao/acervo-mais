"use strict";

/**
 * Validacao de CPF pelos dois digitos verificadores.
 *
 * Nao basta contar onze digitos: sem conferir os verificadores, um erro de
 * digitacao cria um segundo cadastro para a mesma pessoa e quebra a fila do
 * balcao, que e justamente o que o CPF unico deveria impedir.
 */

function apenasDigitos(valor) {
  return String(valor || "").replace(/\D/g, "");
}

/**
 * Calcula um digito verificador sobre os primeiros `tamanho` digitos.
 */
function digito(numeros, tamanho) {
  let soma = 0;
  let peso = tamanho + 1;
  for (let i = 0; i < tamanho; i++) {
    soma += Number(numeros[i]) * peso;
    peso--;
  }
  const resto = (soma * 10) % 11;
  return resto === 10 || resto === 11 ? 0 : resto;
}

function valido(valor) {
  const n = apenasDigitos(valor);
  if (n.length !== 11) return false;
  /* sequencias como 111.111.111-11 passam na conta dos verificadores, entao
     precisam ser recusadas a parte */
  if (/^(\d)\1{10}$/.test(n)) return false;
  return digito(n, 9) === Number(n[9]) && digito(n, 10) === Number(n[10]);
}

/**
 * Guarda sempre so os digitos: formatar na gravacao criaria duas formas do
 * mesmo CPF e derrubaria a restricao de unicidade.
 */
function normalizar(valor) {
  const n = apenasDigitos(valor);
  return n.length === 11 ? n : null;
}

function formatar(valor) {
  const n = apenasDigitos(valor);
  if (n.length !== 11) return valor || "";
  return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`;
}

/**
 * Forma mascarada para as telas de gestao: o atendimento precisa conferir a
 * pessoa, nao colecionar documento.
 */
function mascarar(valor) {
  const n = apenasDigitos(valor);
  if (n.length !== 11) return "—";
  return `***.***.${n.slice(6, 9)}-${n.slice(9)}`;
}

module.exports = { valido, normalizar, formatar, mascarar, apenasDigitos };
