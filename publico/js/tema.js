"use strict";

/**
 * Acessibilidade: tamanho de fonte e tema de cor.
 *
 * A escolha vale para todas as telas do Acervo+ e sobrevive a recarga, porque
 * fica no localStorage do navegador de quem usa. E preferencia de leitura, nao
 * dado do acervo: por isso nao vai para o servidor.
 *
 * A barra e injetada por script para nao repetir o mesmo HTML em quatro
 * paginas e correr o risco de elas divergirem.
 */

const Acesso = (function () {
  const CHAVE_TEMA = "acervoMais.tema";
  const CHAVE_ESCALA = "acervoMais.escala";

  const TEMAS = [
    { id: "claro", nome: "Claro" },
    { id: "escuro", nome: "Escuro" },
    { id: "noturno", nome: "Noturno" },
    { id: "ambar", nome: "Âmbar" },
    { id: "sepia", nome: "Sépia" },
    { id: "verde", nome: "Verde" },
    { id: "lilas", nome: "Lilás" },
    { id: "contraste", nome: "Alto contraste" },
  ];

  const ESCALA_MIN = 0.85;
  const ESCALA_MAX = 1.45;
  const PASSO = 0.1;

  let temaAtual = "claro";
  let escala = 1;

  function ler(chave, padrao) {
    try {
      const valor = localStorage.getItem(chave);
      return valor === null ? padrao : valor;
    } catch (e) {
      return padrao;
    }
  }

  function gravar(chave, valor) {
    try {
      localStorage.setItem(chave, String(valor));
    } catch (e) {
      /* navegador com armazenamento bloqueado: a escolha vale so nesta aba */
    }
  }

  function aplicar() {
    if (temaAtual === "claro") document.body.removeAttribute("data-tema");
    else document.body.setAttribute("data-tema", temaAtual);

    document.body.style.setProperty("--escala", String(escala));

    for (const botao of document.querySelectorAll(".opcaoTema")) {
      botao.setAttribute("aria-pressed", String(botao.dataset.tema === temaAtual));
    }

    /* o gatilho mostra a cor e o nome do tema em uso: sem isso o menu fechado
       nao diria qual esta ativo */
    const gatilho = document.getElementById("gatilhoTema");
    const nome = (TEMAS.find((t) => t.id === temaAtual) || TEMAS[0]).nome;
    if (gatilho) {
      gatilho.dataset.tema = temaAtual;
      gatilho.setAttribute("aria-label", "Tema de cores, atual: " + nome);
      gatilho.title = "Tema de cores: " + nome;
    }
    const rotuloAtual = document.getElementById("nomeTemaAtual");
    if (rotuloAtual) rotuloAtual.textContent = nome;
    const rotulo = document.getElementById("escalaAtual");
    if (rotulo) rotulo.textContent = Math.round(escala * 100) + "%";
  }

  function trocarTema(id) {
    temaAtual = id;
    gravar(CHAVE_TEMA, id);
    aplicar();
    anunciar("Tema alterado para " + (TEMAS.find((t) => t.id === id) || {}).nome + ".");
  }

  function ajustarEscala(delta) {
    escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, Number((escala + delta).toFixed(2))));
    gravar(CHAVE_ESCALA, escala);
    aplicar();
    anunciar("Tamanho do texto em " + Math.round(escala * 100) + " por cento.");
  }

  function anunciar(texto) {
    const alvo = document.getElementById("anuncio");
    if (alvo) alvo.textContent = texto;
  }

  function montarBarra() {
    const barra = document.createElement("div");
    barra.className = "barraAcesso";

    const envelope = document.createElement("div");
    envelope.className = "envelope";
    barra.appendChild(envelope);

    const rotulo = document.createElement("span");
    rotulo.className = "rotAcesso";
    rotulo.textContent = "Acessibilidade";
    envelope.appendChild(rotulo);

    envelope.appendChild(botaoTexto("A−", "Diminuir o tamanho do texto", () => ajustarEscala(-PASSO)));
    envelope.appendChild(botaoTexto("A", "Restaurar o tamanho padrão do texto", () => {
      escala = 1;
      gravar(CHAVE_ESCALA, escala);
      aplicar();
    }));
    envelope.appendChild(botaoTexto("A+", "Aumentar o tamanho do texto", () => ajustarEscala(PASSO)));

    const atual = document.createElement("span");
    atual.className = "rotAcesso";
    atual.id = "escalaAtual";
    atual.setAttribute("aria-hidden", "true");
    envelope.appendChild(atual);

    /* Oito bolinhas sempre visiveis competem com o conteudo da pagina. O menu
       mostra so o tema em uso e abre a lista sob demanda. */
    const caixaTemas = document.createElement("div");
    caixaTemas.className = "menuTemas";

    const gatilho = document.createElement("button");
    gatilho.type = "button";
    gatilho.className = "btAcesso gatilhoTema";
    gatilho.id = "gatilhoTema";
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.setAttribute("aria-haspopup", "true");
    gatilho.setAttribute("aria-controls", "listaTemas");
    gatilho.innerHTML =
      '<span class="bolinha" aria-hidden="true"></span>' +
      '<span class="nomeTemaAtual" id="nomeTemaAtual"></span>' +
      '<span class="setaTema" aria-hidden="true"></span>';
    caixaTemas.appendChild(gatilho);

    const lista = document.createElement("div");
    lista.className = "listaTemas";
    lista.id = "listaTemas";
    lista.hidden = true;
    lista.setAttribute("role", "group");
    lista.setAttribute("aria-label", "Tema de cores");

    for (const tema of TEMAS) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "btTema opcaoTema";
      botao.dataset.tema = tema.id;
      botao.setAttribute("aria-pressed", "false");
      botao.innerHTML =
        '<span class="bolinha" aria-hidden="true"></span><span class="rotuloTema"></span>';
      botao.querySelector(".rotuloTema").textContent = tema.nome;
      botao.onclick = function () {
        trocarTema(tema.id);
        fecharMenu(true);
      };
      lista.appendChild(botao);
    }
    caixaTemas.appendChild(lista);

    gatilho.onclick = function () {
      if (lista.hidden) abrirMenu();
      else fecharMenu(true);
    };

    envelope.appendChild(caixaTemas);

    const anuncio = document.createElement("p");
    anuncio.className = "sr-only";
    anuncio.id = "anuncio";
    anuncio.setAttribute("role", "status");
    anuncio.setAttribute("aria-live", "polite");

    document.body.insertBefore(barra, document.body.firstChild);
    document.body.insertBefore(anuncio, barra);
  }

  function abrirMenu() {
    const lista = document.getElementById("listaTemas");
    const gatilho = document.getElementById("gatilhoTema");
    if (!lista || !gatilho) return;
    lista.hidden = false;
    gatilho.setAttribute("aria-expanded", "true");
    document.addEventListener("click", fecharPorFora, true);
    document.addEventListener("keydown", fecharPorEscape);
    const marcado = lista.querySelector('[aria-pressed="true"]') || lista.firstElementChild;
    if (marcado) marcado.focus();
  }

  function fecharMenu(devolverFoco) {
    const lista = document.getElementById("listaTemas");
    const gatilho = document.getElementById("gatilhoTema");
    if (!lista || lista.hidden) return;
    lista.hidden = true;
    if (gatilho) {
      gatilho.setAttribute("aria-expanded", "false");
      /* devolver o foco ao gatilho e o que permite fechar e continuar
         navegando pelo teclado sem se perder na pagina */
      if (devolverFoco) gatilho.focus();
    }
    document.removeEventListener("click", fecharPorFora, true);
    document.removeEventListener("keydown", fecharPorEscape);
  }

  function fecharPorFora(evento) {
    const caixa = document.querySelector(".menuTemas");
    if (caixa && !caixa.contains(evento.target)) fecharMenu(false);
  }

  function fecharPorEscape(evento) {
    if (evento.key === "Escape") fecharMenu(true);
  }

  function botaoTexto(texto, descricao, acao) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btAcesso";
    botao.textContent = texto;
    botao.setAttribute("aria-label", descricao);
    botao.onclick = acao;
    return botao;
  }

  function iniciar() {
    temaAtual = ler(CHAVE_TEMA, "claro");

    /* ?tema=escuro na URL escolhe o tema e passa a valer dali em diante.
       Serve para compartilhar um link ja no tema certo e para conferir as
       paletas sem precisar clicar em cada botao. */
    try {
      const pedido = new URLSearchParams(location.search).get("tema");
      if (pedido && TEMAS.some((t) => t.id === pedido)) {
        temaAtual = pedido;
        gravar(CHAVE_TEMA, pedido);
      }
    } catch (e) {
      /* URL sem query valida: segue com o tema guardado */
    }

    if (!TEMAS.some((t) => t.id === temaAtual)) temaAtual = "claro";
    escala = Number(ler(CHAVE_ESCALA, "1")) || 1;
    escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, escala));

    montarBarra();
    aplicar();
  }

  return { iniciar, trocarTema, anunciar, TEMAS };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", Acesso.iniciar);
} else {
  Acesso.iniciar();
}
