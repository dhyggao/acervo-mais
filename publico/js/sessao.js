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

    const trocar = document.createElement("button");
    trocar.type = "button";
    trocar.textContent = "Trocar senha";
    trocar.onclick = abrirTrocaSenha;
    nav.appendChild(trocar);

    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = "Sair";
    botao.onclick = sair;
    nav.appendChild(botao);
  }

  /* ---------------------------------------------------- trocar a senha */

  function campoSenha(id, rotulo, autocomplete) {
    const div = document.createElement("div");
    div.className = "dlgCampo";
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = rotulo;
    const input = document.createElement("input");
    input.id = id;
    input.type = "password";
    input.required = true;
    input.autocomplete = autocomplete;
    div.append(label, input);
    return div;
  }

  /* o dialogo e montado uma vez, na primeira abertura, e serve a todas as
     telas: so precisa do sessao.js, que todas ja carregam */
  function montarDialogo() {
    const dlg = document.createElement("dialog");
    dlg.className = "dlgSenha";
    dlg.setAttribute("aria-labelledby", "dlgSenhaTitulo");

    const form = document.createElement("form");
    form.noValidate = true;

    const titulo = document.createElement("h2");
    titulo.id = "dlgSenhaTitulo";
    titulo.textContent = "Trocar senha";

    const ajuda = document.createElement("p");
    ajuda.className = "dlgAjuda";
    ajuda.textContent =
      "Se você recebeu uma senha provisória no balcão, digite-a como senha atual. " +
      "A nova senha precisa de pelo menos 8 caracteres.";

    const recado = document.createElement("p");
    recado.className = "dlgRecado";
    recado.setAttribute("role", "alert");
    recado.hidden = true;

    const botoes = document.createElement("div");
    botoes.className = "dlgBotoes";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "dlgSecundario";
    cancelar.textContent = "Cancelar";
    cancelar.onclick = () => dlg.close();
    const salvar = document.createElement("button");
    salvar.type = "submit";
    salvar.className = "dlgPrimario";
    salvar.textContent = "Salvar nova senha";
    botoes.append(cancelar, salvar);

    form.append(
      titulo, ajuda,
      campoSenha("senhaAtual", "Senha atual", "current-password"),
      campoSenha("senhaNova", "Nova senha", "new-password"),
      campoSenha("senhaConfirma", "Repita a nova senha", "new-password"),
      recado, botoes
    );
    dlg.appendChild(form);
    document.body.appendChild(dlg);

    function avisar(texto, bom) {
      recado.textContent = texto;
      recado.classList.toggle("bom", Boolean(bom));
      recado.hidden = false;
    }

    form.onsubmit = async function (evento) {
      evento.preventDefault();
      const atual = form.querySelector("#senhaAtual").value;
      const nova = form.querySelector("#senhaNova").value;
      const confirma = form.querySelector("#senhaConfirma").value;
      if (!atual || !nova) return avisar("Preencha a senha atual e a nova.");
      if (nova.length < 8) return avisar("A nova senha precisa de pelo menos 8 caracteres.");
      if (nova !== confirma) return avisar("A nova senha e a repetição não são iguais.");

      salvar.disabled = true;
      const resposta = await fetch("/api/auth/senha", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ senhaAtual: atual, senhaNova: nova }),
      }).catch(() => null);
      salvar.disabled = false;
      const dados = resposta ? await resposta.json().catch(() => ({})) : {};
      if (!resposta || !resposta.ok) {
        return avisar(dados.erro || "Não foi possível trocar a senha. Tente de novo.");
      }
      form.reset();
      avisar("Senha trocada. Use a nova senha da próxima vez que entrar.", true);
      salvar.hidden = true;
      cancelar.textContent = "Fechar";
    };

    dlg.addEventListener("close", function () {
      form.reset();
      recado.hidden = true;
      salvar.hidden = false;
      cancelar.textContent = "Cancelar";
    });
    return dlg;
  }

  let dialogo = null;
  function abrirTrocaSenha() {
    if (!dialogo) dialogo = montarDialogo();
    dialogo.showModal();
    dialogo.querySelector("#senhaAtual").focus();
  }

  /**
   * Paginas marcadas com data-exige no <body> nao existem para quem nao esta
   * logado: quem sai, ou volta pelo historico depois de sair, cai na tela de
   * entrada, e nao numa pagina vazia que parece defeito.
   */
  async function exigirAcesso() {
    const exigencia = document.body.getAttribute("data-exige");
    if (!exigencia) return true;
    /* nunca reaproveita a resposta anterior: depois de sair, a sessao mudou */
    carregado = null;
    await carregar();
    const liberado = exigencia === "biblioteca" ? daBiblioteca() : Boolean(usuario);
    if (!liberado) {
      const pagina = window.location.pathname.split("/").pop() || "";
      const destino = pagina + window.location.search + window.location.hash;
      window.location.replace("login.html?destino=" + encodeURIComponent(destino));
      return false;
    }
    return true;
  }

  return { carregar, atual, daBiblioteca, desenharNav, sair, exigirAcesso };
})();

async function iniciarSessao() {
  const liberado = await Sessao.exigirAcesso();
  if (liberado) Sessao.desenharNav();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciarSessao);
} else {
  iniciarSessao();
}

/* voltar pelo historico traz a pagina do cache do navegador, com o conteudo de
   quem ja saiu: por isso a checagem se repete quando a pagina e restaurada */
window.addEventListener("pageshow", function (evento) {
  if (evento.persisted) Sessao.exigirAcesso();
});
