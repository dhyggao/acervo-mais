"use strict";

/**
 * Estado de login compartilhado por todas as telas.
 *
 * Desenha a navegacao do topo conforme quem esta na sessao: visitante ve o
 * convite para entrar, aluno ve a lista de interesse, e quem e da biblioteca
 * ve tambem o painel de gestao.
 */

const Sessao = (function () {
  let usuario = null;
  let carregado = null;

  async function carregar() {
    if (carregado) return carregado;
    carregado = fetch("/api/auth/eu", { headers: { Accept: "application/json" } })
      .then((r) => r.json())
      .then((dados) => {
        usuario = dados.usuario;
        return usuario;
      })
      .catch(() => null);
    return carregado;
  }

  function atual() {
    return usuario;
  }

  function daBiblioteca() {
    return usuario && (usuario.perfil === "bibliotecario" || usuario.perfil === "admin");
  }

  function link(texto, href, classe) {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = texto;
    if (classe) a.className = classe;
    return a;
  }

  async function sair() {
    await fetch("/api/auth/logout", { method: "POST" });
    /* sair leva para a tela de entrada, e nao para o catalogo: no computador
       compartilhado da biblioteca, cair no catalogo ainda logado como o aluno
       anterior seria o mesmo que nao ter saido */
    window.location.href = "login.html";
  }

  /**
   * Preenche o <nav id="navTopo"> da pagina, se existir.
   */
  async function desenharNav() {
    const nav = document.getElementById("navTopo");
    if (!nav) return;
    await carregar();
    nav.innerHTML = "";

    if (!usuario) {
      nav.appendChild(link("Entrar", "login.html", "destaque"));
      return;
    }

    const nome = document.createElement("span");
    nome.style.fontSize = "13px";
    nome.style.color = "var(--tinta-fraca)";
    nome.textContent = usuario.nome.split(" ")[0];
    nav.appendChild(nome);

    nav.appendChild(link("Minha lista", "interesses.html"));
    if (daBiblioteca()) nav.appendChild(link("Gestão", "admin.html"));

    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = "Sair";
    botao.onclick = sair;
    nav.appendChild(botao);
  }

  return { carregar, atual, daBiblioteca, desenharNav, sair };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => Sessao.desenharNav());
} else {
  Sessao.desenharNav();
}
