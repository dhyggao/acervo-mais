"use strict";

/**
 * Tratamento central de erros.
 *
 * Toda resposta de erro sai no formato { erro: "mensagem legivel em portugues" }
 * com o codigo HTTP correto. Mensagem tecnica de banco nunca chega ao usuario:
 * ela vai para o console do servidor, e o cliente recebe algo que explica o que
 * fazer.
 */

const { ERRO_NUMERO_FORA_DA_FAIXA } = require("../db");

/**
 * Erro com codigo HTTP definido, para uso nas rotas.
 */
class ErroDeUso extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

/**
 * Embrulha uma rota async para que rejeicoes cheguem ao tratador de erros
 * em vez de derrubarem o processo.
 */
function rota(manipulador) {
  return (req, res, proximo) => {
    Promise.resolve(manipulador(req, res, proximo)).catch(proximo);
  };
}

function naoEncontrado(req, res) {
  res.status(404).json({ erro: "Endereco nao encontrado." });
}

function tratarErros(erro, req, res, _proximo) {
  if (erro instanceof ErroDeUso) {
    return res.status(erro.status).json({ erro: erro.message });
  }

  /* payload maior que o limite configurado no multer */
  if (erro && erro.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      erro: "Arquivo maior que o limite configurado. Reduza o arquivo ou ajuste UPLOAD_MAX_MB.",
    });
  }

  /* id maior do que cabe num INTEGER, como /api/publicacoes/99999999999: o
     PostgreSQL recusa a conversao, e para quem pediu isso e um id inexistente */
  if (erro && erro.code === ERRO_NUMERO_FORA_DA_FAIXA) {
    return res.status(404).json({ erro: "Registro nao encontrado." });
  }

  console.error("[erro nao tratado]", erro);
  res.status(500).json({
    erro: "Falha interna do servidor. O detalhe foi registrado no console do servidor.",
  });
}

module.exports = { ErroDeUso, rota, naoEncontrado, tratarErros };
