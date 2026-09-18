"use strict";

/**
 * Normalizacao de texto para busca.
 *
 * Arquivo nao previsto na lista de pastas da especificacao, criado porque tanto
 * o parser quanto a busca precisam exatamente da mesma regra. Duplicar essa
 * funcao nos dois lugares e o caminho curto para as duas versoes divergirem e a
 * busca deixar de encontrar o que foi gravado.
 */

/**
 * Remove acentos, coloca em minusculas e colapsa espacos.
 * "INTRODUÇÃO Á ECONOMIA" vira "introducao a economia".
 */
function normalizar(valor) {
  if (valor === null || valor === undefined) return "";
  return String(valor)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Quebra o termo digitado em palavras de busca, descartando vazios.
 */
function termos(consulta) {
  return normalizar(consulta).split(" ").filter(Boolean);
}

/**
 * Verdadeiro quando o termo e composto so de digitos. Termos assim sao
 * testados tambem contra tombo e codigo de publicacao, conforme a RN08.
 */
function ehNumerico(termo) {
  return /^\d+$/.test(termo);
}

module.exports = { normalizar, termos, ehNumerico };
