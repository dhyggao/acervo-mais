"use strict";

/**
 * Senha provisoria para quem esqueceu a sua.
 *
 * O bibliotecario le a senha em voz alta ou anota para o aluno no balcao, por
 * isso ela e uma palavra do proprio assunto seguida de seis algarismos: facil
 * de ditar, sem letras que se confundem (l e I, O e 0). Sao 7 palavras e um
 * milhao de numeros, sorteados com o gerador criptografico do Node, e o login
 * ja limita a cinco tentativas por conta a cada 15 minutos.
 */

const { randomInt } = require("node:crypto");

const PALAVRAS = ["Livro", "Estante", "Leitura", "Acervo", "Pagina", "Capitulo", "Autor"];

function gerarSenhaProvisoria() {
  const palavra = PALAVRAS[randomInt(PALAVRAS.length)];
  const numero = String(randomInt(1000000)).padStart(6, "0");
  return `${palavra}-${numero}`;
}

module.exports = { gerarSenhaProvisoria, PALAVRAS };
