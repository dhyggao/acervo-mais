"use strict";

/**
 * Guardas de acesso (RN09).
 *
 *   consultar          : nao exige login
 *   lista de interesse : exige perfil aluno
 *   importar e relatar : exige bibliotecario ou admin
 *
 * A diferenca entre 401 e 403 importa: 401 diz "voce nao esta identificado" e
 * a tela oferece o login; 403 diz "voce esta identificado mas isto nao e seu",
 * e oferecer login ali so confundiria.
 */

const { ErroDeUso } = require("./erros");

function exigirLogin(req, res, proximo) {
  if (!req.session || !req.session.usuarioId) {
    return proximo(new ErroDeUso(401, "Entre na sua conta para continuar."));
  }
  proximo();
}

function exigirPerfil(...perfis) {
  return function (req, res, proximo) {
    if (!req.session || !req.session.usuarioId) {
      return proximo(new ErroDeUso(401, "Entre na sua conta para continuar."));
    }
    if (!perfis.includes(req.session.perfil)) {
      return proximo(
        new ErroDeUso(403, "Sua conta não tem permissão para esta operação.")
      );
    }
    proximo();
  };
}

const exigirAluno = exigirPerfil("aluno", "bibliotecario", "admin");
const exigirBiblioteca = exigirPerfil("bibliotecario", "admin");

module.exports = { exigirLogin, exigirPerfil, exigirAluno, exigirBiblioteca };
