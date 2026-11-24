"use strict";

/**
 * Tela de consulta ao acervo.
 *
 * Fala apenas com a API em /api. Nenhum dado do acervo esta escrito nesta
 * pagina: tudo vem do banco, que e o que permite a biblioteca enxergar as
 * buscas de todos os alunos.
 */

(function () {
  const ATRASO_DIGITACAO = 120; /* busca incremental, secao 10 */
  const POR_PAGINA = 20; /* RN11 */

  const elBusca = document.getElementById("q");
  const elForm = document.getElementById("formBusca");
  const elChips = document.getElementById("chips");
  const elOrdem = document.getElementById("ordem");
  const elContagem = document.getElementById("contagem");
  const elResultados = document.getElementById("resultados");
  const elPaginacao = document.getElementById("paginacao");
  const elProcedencia = document.getElementById("procedencia");

  let areaAtiva = "";
  let cursoAtivo = "";
  let pagina = 1;
  let atraso = null;
  let requisicaoAtual = 0;

  /* ----------------------------------------------------------------- rede */

  async function pedir(caminho) {
    const resposta = await fetch(caminho, { headers: { Accept: "application/json" } });
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      throw new Error(corpo.erro || "Não foi possível falar com o servidor.");
    }
    return corpo;
  }

  /* -------------------------------------------------------------- desenho */

  function numero(valor) {
    return Number(valor).toLocaleString("pt-BR");
  }

  function pill(texto, classe) {
    const i = document.createElement("i");
    if (classe) i.className = classe;
    i.textContent = texto;
    return i;
  }

  function montarFicha(item, termos) {
    const li = document.createElement("li");
    li.className = "ficha";
    li.style.borderLeftColor = item.area_cor || "#2E3BE0";

    li.appendChild(Capa.montar(item));

    const corpo = document.createElement("div");
    corpo.className = "corpo";

    const h2 = document.createElement("h2");
    h2.className = "titulo";
    h2.textContent = item.titulo;
    corpo.appendChild(h2);

    const autor = document.createElement("p");
    autor.className = "autor";
    autor.textContent = item.autor || "Autoria não informada";
    corpo.appendChild(autor);

    const meta = document.createElement("p");
    meta.className = "meta";
    const total = Number(item.exemplares) || 0;
    meta.appendChild(
      pill(
        total > 0 ? total + (total > 1 ? " exemplares" : " exemplar") : "sem tombo registrado",
        total > 0 ? "qtd" : "qtd zero"
      )
    );
    if (item.ano) meta.appendChild(pill(item.ano));
    if (item.edicao) meta.appendChild(pill(item.edicao + " edição"));
    meta.appendChild(pill(nomeBonito(item.area), "marcaArea"));
    meta.appendChild(pill("cód. " + item.cod_publicacao));
    corpo.appendChild(meta);

    const acoes = document.createElement("div");
    acoes.className = "acoes";

    /* marcar interesse exige conta; visitante recebe o convite em vez do erro */
    const btInteresse = document.createElement("button");
    btInteresse.type = "button";
    btInteresse.className = "btAcao";
    btInteresse.textContent = "Quero este livro";
    btInteresse.onclick = async function () {
      if (!Sessao.atual()) {
        window.location.href = "login.html";
        return;
      }
      btInteresse.disabled = true;
      const resposta = await fetch("/api/interesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicacaoId: item.id }),
      });
      if (resposta.ok) {
        btInteresse.textContent = "Está na sua lista";
        if (typeof Acesso !== "undefined") {
          Acesso.anunciar(item.titulo + " entrou na sua lista de interesse.");
        }
      } else if (resposta.status === 409) {
        btInteresse.textContent = "Já estava na sua lista";
      } else {
        btInteresse.disabled = false;
      }
    };
    acoes.appendChild(btInteresse);

    /* Reservar so faz sentido quando existe exemplar: reservar o que nao tem
       tombo registrado geraria um protocolo sem nada para retirar. */
    if (total > 0) {
      const btReserva = document.createElement("button");
      btReserva.type = "button";
      btReserva.className = "btAcao btReserva";
      btReserva.textContent = "Reservar";
      btReserva.onclick = async function () {
        if (!Sessao.atual()) {
          window.location.href = "login.html";
          return;
        }
        btReserva.disabled = true;
        const resposta = await fetch("/api/reservas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ publicacaoId: item.id }),
        });
        const dados = await resposta.json().catch(() => ({}));

        if (resposta.ok) {
          btReserva.textContent = "Reservado";
          mostrarProtocolo(corpo, dados.protocolo, dados.recado);
          if (typeof Acesso !== "undefined") {
            Acesso.anunciar("Reserva registrada sob o protocolo " + dados.protocolo + ".");
          }
        } else if (resposta.status === 409) {
          btReserva.textContent = "Já reservado";
          mostrarProtocolo(corpo, null, dados.erro);
        } else {
          btReserva.disabled = false;
          mostrarProtocolo(corpo, null, dados.erro || "Não foi possível reservar.");
        }
      };
      acoes.appendChild(btReserva);
    }

    corpo.appendChild(acoes);

    if (total > 0) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "verTombos";
      botao.textContent = total > 1 ? "Ver os " + total + " tombos" : "Ver o tombo";
      botao.setAttribute("aria-expanded", "false");

      const caixa = document.createElement("p");
      caixa.className = "tombos";
      caixa.hidden = true;

      botao.onclick = async function () {
        if (caixa.hidden && caixa.childElementCount === 0) {
          botao.disabled = true;
          try {
            const ficha = await pedir("/api/publicacoes/" + item.id);
            for (const exemplar of ficha.exemplares) {
              const span = document.createElement("span");
              span.className = "tombo";
              if (exemplar.tombo && termos.includes(String(exemplar.tombo))) {
                span.classList.add("destaque");
              }
              span.textContent = exemplar.tombo || "sem tombo";
              caixa.appendChild(span);
            }
          } catch (erro) {
            const span = document.createElement("span");
            span.className = "tombo";
            span.textContent = erro.message;
            caixa.appendChild(span);
          } finally {
            botao.disabled = false;
          }
        }
        caixa.hidden = !caixa.hidden;
        botao.setAttribute("aria-expanded", String(!caixa.hidden));
        botao.textContent = caixa.hidden
          ? total > 1 ? "Ver os " + total + " tombos" : "Ver o tombo"
          : "Ocultar os tombos";
      };

      acoes.appendChild(botao);
      corpo.appendChild(caixa);
    }

    li.appendChild(corpo);
    return li;
  }

  /* o protocolo e o unico elo com o balcao: precisa ficar visivel na ficha,
     e nao so num aviso que some */
  function mostrarProtocolo(corpo, protocolo, recado) {
    let caixa = corpo.querySelector(".recibo");
    if (!caixa) {
      caixa = document.createElement("p");
      caixa.className = "recibo";
      corpo.appendChild(caixa);
    }
    caixa.textContent = "";
    if (protocolo) {
      const forte = document.createElement("b");
      forte.textContent = protocolo;
      caixa.append("Protocolo ", forte, ". ");
    }
    caixa.append(recado || "");
  }

  function nomeBonito(area) {
    if (!area) return "Sem área";
    return area.charAt(0) + area.slice(1).toLowerCase();
  }

  function mostrarVazio(termo) {
    elResultados.innerHTML = "";
    const li = document.createElement("li");
    li.className = "vazio";
    li.innerHTML =
      '<p class="principal">Nenhuma publicação encontrada.</p>' +
      "<p>Tente só o sobrenome do autor, ou uma palavra do título. " +
      "Escrever menos costuma achar mais.</p>" +
      "<p>Sua busca foi registrada e ajuda a biblioteca a saber o que " +
      "os alunos procuram e o acervo ainda não tem.</p>";
    elResultados.appendChild(li);
    elPaginacao.innerHTML = "";
  }

  function desenharPaginacao(total, paginaAtual) {
    elPaginacao.innerHTML = "";
    const ultimas = Math.ceil(total / POR_PAGINA);
    if (ultimas <= 1) return;

    const anterior = document.createElement("button");
    anterior.type = "button";
    anterior.textContent = "← Anterior";
    anterior.disabled = paginaAtual <= 1;
    anterior.onclick = () => { pagina = paginaAtual - 1; carregar(); rolarParaTopo(); };

    const posicao = document.createElement("span");
    posicao.className = "posicao";
    posicao.textContent = "Página " + numero(paginaAtual) + " de " + numero(ultimas);

    const proxima = document.createElement("button");
    proxima.type = "button";
    proxima.textContent = "Próxima →";
    proxima.disabled = paginaAtual >= ultimas;
    proxima.onclick = () => { pagina = paginaAtual + 1; carregar(); rolarParaTopo(); };

    elPaginacao.append(anterior, posicao, proxima);
  }

  function rolarParaTopo() {
    document.getElementById("conteudo").scrollIntoView({ block: "start" });
  }

  /* --------------------------------------------------------------- carga */

  async function carregar() {
    const marca = ++requisicaoAtual;
    const termo = elBusca.value.trim();
    const parametros = new URLSearchParams({
      q: termo,
      ordem: elOrdem.value,
      pagina: String(pagina),
      porPagina: String(POR_PAGINA),
    });
    if (areaAtiva) parametros.set("area", areaAtiva);
    if (cursoAtivo) parametros.set("curso", cursoAtivo);

    try {
      const dados = await pedir("/api/publicacoes?" + parametros.toString());
      /* descarta resposta de busca antiga que chegou fora de ordem */
      if (marca !== requisicaoAtual) return;

      elContagem.innerHTML =
        "<strong>" + numero(dados.total) + "</strong> " +
        (dados.total === 1 ? "publicação" : "publicações");

      if (dados.total === 0) {
        mostrarVazio(termo);
        return;
      }

      const termos = termo.split(/\s+/).filter(Boolean);
      elResultados.innerHTML = "";
      const fragmento = document.createDocumentFragment();
      for (const item of dados.itens) fragmento.appendChild(montarFicha(item, termos));
      elResultados.appendChild(fragmento);

      desenharPaginacao(dados.total, dados.pagina);
    } catch (erro) {
      if (marca !== requisicaoAtual) return;
      elContagem.textContent = "";
      elResultados.innerHTML = "";
      const li = document.createElement("li");
      li.className = "vazio";
      li.innerHTML =
        '<p class="principal">O catálogo não respondeu.</p><p>' +
        erro.message +
        "</p><p>Confira se o servidor está rodando na janela do terminal.</p>";
      elResultados.appendChild(li);
      elPaginacao.innerHTML = "";
    }
  }

  /* Com 33 areas, mostrar todas de uma vez enche seis linhas e empurra o
     acervo para baixo da dobra. Fechado, aparecem as maiores, que cobrem a
     maior parte do acervo; o resto fica a um clique. */
  const AREAS_VISIVEIS = 8;
  let areasCarregadas = [];
  let expandido = false;

  async function carregarAreas() {
    areasCarregadas = await pedir("/api/areas");
    desenharChips();
  }

  /* Simbolos dos cursos e das areas, em tracos de SVG no padrao 24x24. A
     escolha e por palavra do nome, porque cursos e areas vivem em tabela e
     podem mudar: nome novo sem palavra conhecida recebe o livro.

     A ordem importa, vale a primeira palavra achada: "comercio" vem antes de
     "comunicacao" por causa de "Comércio, Comunicação e Transporte", e
     "estetica" antes de "etica", que esta dentro dela. */
  const I = {
    maleta: "M4 8h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2 M3 13h18",
    monitor: "M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M8 20h8 M12 16v4 M10 8l-2 2 2 2 M14 8l2 2-2 2",
    calculadora: "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8.5 7h7 M8.5 12h.01 M12 12h.01 M15.5 12h.01 M8.5 16h.01 M12 16h.01 M15.5 16h.01",
    balanca: "M12 3v18 M7 21h10 M5 7h14 M5 7l-3 7a3 3 0 0 0 6 0z M19 7l-3 7a3 3 0 0 0 6 0z",
    brilhos: "M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z M19 15v5 M16.5 17.5h5",
    batimento: "M2 12h5l3-8 4 16 3-8h5",
    talheres: "M7 3v18 M4 3v5a3 3 0 0 0 6 0V3 M17 3v18 M17 3c-2 1.5-3 4-3 8h3",
    jornal: "M5 5h11a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1z M17 9h3v9a2 2 0 0 1-2 2h-2 M7.5 9h6 M7.5 13h6 M7.5 16.5h3.5",
    tesoura: "M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M8.5 8.5L20 20 M8.5 15.5L20 4",
    capelo: "M2 9l10-5 10 5-10 5z M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5 M22 9v6",
    psi: "M12 4v16 M9 20h6 M6 5v4a6 6 0 0 0 12 0V5",
    pessoas: "M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M3 20a6 6 0 0 1 12 0 M17 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z M17 15a4.5 4.5 0 0 1 4.5 5",
    marcador: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
    colunas: "M3 21h18 M5.5 21V10 M10 21V10 M14 21V10 M18.5 21V10 M2.5 10h19L12 4z",
    dna: "M8 3c0 5 8 5 8 9s-8 4-8 9 M16 3c0 5-8 5-8 9s8 4 8 9 M9.5 6.5h5 M9.5 17.5h5",
    globo: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18",
    balao: "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
    caminhao: "M2 6h11v10H2z M13 9h4l4 4v3h-8z M6.5 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M17 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    folha: "M5 19c0-9 5-14 15-14 0 10-5 15-15 14z M5 19c3-5 6-8 10-10",
    crescimento: "M3 17l6-6 4 4 8-8 M15 7h6v6",
    engrenagem: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M12 2v4 M12 18v4 M2 12h4 M18 12h4 M4.9 4.9l2.9 2.9 M16.2 16.2l2.9 2.9 M4.9 19.1l2.9-2.9 M16.2 7.8l2.9-2.9",
    barras: "M3 20h18 M6 20v-7 M11 20V5 M16 20v-11 M20.5 20v-4",
    calendario: "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M4 10h16 M8 3v4 M16 3v4",
    lampada: "M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z",
    atomo: "M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z M3.5 7.1A9.8 4 30 0 1 20.5 16.9A9.8 4 30 0 1 3.5 7.1z M3.5 16.9A9.8 4 -30 0 1 20.5 7.1A9.8 4 -30 0 1 3.5 16.9z",
    livroAberto: "M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2z M12 6v14",
    operacoes: "M4 7h6 M7 4v6 M14 7h6 M4.5 14.5l5 5 M9.5 14.5l-5 5 M14 15h6 M14 19h6",
    cruz: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
    estante: "M4 4h3v16H4z M9.5 4h3v16h-3z M15 6.3l2.9-.8 3.6 13.4-2.9.8z",
    frasco: "M9 3h6 M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3 M7.5 15h9",
    chama: "M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
    bussola: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M15.5 8.5l-2 5-5 2 2-5z",
    grade: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
    livro: "M8 4h11v16H8a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z M5 17a3 3 0 0 1 3-3h11",
  };
  const ICONES = [
    ["administracao", I.maleta], ["sistemas", I.monitor], ["computacao", I.monitor], ["informatica", I.monitor],
    ["contab", I.calculadora], ["direito", I.balanca], ["estetica", I.brilhos],
    ["fisioterapia", I.batimento], ["gastronomia", I.talheres], ["jornalismo", I.jornal],
    ["moda", I.tesoura], ["pedagogia", I.capelo], ["educacao", I.capelo],
    ["psicologia", I.psi], ["servico social", I.pessoas], ["turismo", I.marcador],
    ["arquitetura", I.colunas], ["biologia", I.dna], ["sociologia", I.globo],
    ["comercio", I.caminhao], ["comunicacao", I.balao], ["ecologia", I.folha],
    ["economia", I.crescimento], ["engenharia", I.engrenagem], ["estatistica", I.barras],
    ["eventos", I.calendario], ["filosofia", I.lampada], ["fisica", I.atomo],
    ["literatura", I.livroAberto], ["matematica", I.operacoes], ["medicina", I.cruz],
    ["referencia", I.estante], ["quimica", I.frasco], ["religiao", I.chama],
    ["etica", I.bussola],
  ];

  function iconeDe(nome) {
    const chave = String(nome).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const achado = ICONES.find((par) => chave.includes(par[0]));
    const tracos = nome ? (achado ? achado[1] : I.livro) : I.grade;

    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "chipIcone");
    svg.setAttribute("aria-hidden", "true");
    const caminho = document.createElementNS(NS, "path");
    caminho.setAttribute("d", tracos);
    svg.appendChild(caminho);
    return svg;
  }

  /* A contagem so aparece no chip escolhido, pelo CSS: dezenas de numeros de
     uma vez disputam atencao com os nomes, e so o do recorte ativo interessa. */
  function contagem(total) {
    const conta = document.createElement("span");
    conta.className = "chipConta";
    conta.textContent = numero(total);
    return conta;
  }

  /* Curso e area sao recortes concorrentes do mesmo acervo: escolher um solta
     o outro, senao o cruzamento devolve lista vazia sem explicar o motivo. */
  async function carregarCursos() {
    const elCursos = document.getElementById("chipsCurso");
    if (!elCursos) return;
    const dados = await pedir("/api/cursos");

    function marcar(valor) {
      for (const c of elCursos.querySelectorAll(".chip")) {
        c.setAttribute("aria-pressed", String(c.dataset.curso === valor));
      }
    }

    const todos = document.createElement("button");
    todos.type = "button";
    todos.className = "chip chipRecorte";
    todos.dataset.curso = "";
    todos.append(iconeDe(""), "Todos");
    todos.setAttribute("aria-pressed", cursoAtivo ? "false" : "true");
    todos.onclick = function () {
      cursoAtivo = "";
      pagina = 1;
      marcar("");
      carregar();
    };
    elCursos.appendChild(todos);

    for (const curso of dados.itens) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "chip chipRecorte";
      botao.dataset.curso = curso.nome;
      botao.append(iconeDe(curso.nome), curso.nome, contagem(curso.publicacoes));
      botao.setAttribute("aria-pressed", curso.nome === cursoAtivo ? "true" : "false");
      botao.onclick = function () {
        cursoAtivo = curso.nome;
        areaAtiva = "";
        pagina = 1;
        marcar(curso.nome);
        desenharChips();
        carregar();
      };
      elCursos.appendChild(botao);
    }

    const nota = document.getElementById("notaCurso");
    if (nota) nota.textContent = dados.aviso;
  }

  function desenharChips() {
    elChips.innerHTML = "";

    const todas = criarChip("", "Todas", null);
    todas.setAttribute("aria-pressed", areaAtiva === "" ? "true" : "false");
    elChips.appendChild(todas);

    /* fechado: as maiores primeiro. aberto: ordem alfabetica, que e a util
       para quem procura uma area especifica */
    const porTamanho = areasCarregadas
      .slice()
      .sort((a, b) => Number(b.publicacoes) - Number(a.publicacoes));

    let mostradas = expandido
      ? areasCarregadas.slice()
      : porTamanho.slice(0, AREAS_VISIVEIS);

    /* a area filtrada nunca pode sumir da tela, mesmo estando fora das maiores */
    if (areaAtiva && !mostradas.some((a) => a.nome === areaAtiva)) {
      const ativa = areasCarregadas.find((a) => a.nome === areaAtiva);
      if (ativa) mostradas = mostradas.concat([ativa]);
    }

    for (const area of mostradas) {
      const chip = criarChip(area.nome, nomeBonito(area.nome), area.publicacoes);
      chip.setAttribute("aria-pressed", area.nome === areaAtiva ? "true" : "false");
      elChips.appendChild(chip);
    }

    const restantes = areasCarregadas.length - mostradas.length;
    if (restantes > 0 || expandido) {
      const alternar = document.createElement("button");
      alternar.type = "button";
      alternar.className = "chip maisAreas";
      alternar.setAttribute("aria-expanded", String(expandido));
      alternar.textContent = expandido
        ? "Mostrar menos"
        : "Ver todas as " + areasCarregadas.length + " áreas";
      alternar.onclick = function () {
        expandido = !expandido;
        desenharChips();
        if (typeof Acesso !== "undefined") {
          Acesso.anunciar(
            expandido
              ? "Todas as " + areasCarregadas.length + " áreas estão visíveis."
              : "Mostrando apenas as áreas maiores."
          );
        }
      };
      elChips.appendChild(alternar);
    }
  }

  function criarChip(valor, rotulo, total) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "chip chipRecorte";
    botao.append(iconeDe(valor), rotulo);
    if (total !== null) botao.appendChild(contagem(total));
    botao.setAttribute("aria-pressed", "false");
    botao.onclick = function () {
      areaAtiva = valor;
      if (valor) {
        cursoAtivo = "";
        const elCursos = document.getElementById("chipsCurso");
        if (elCursos) {
          for (const c of elCursos.querySelectorAll(".chip")) {
            c.setAttribute("aria-pressed", String(c.dataset.curso === ""));
          }
        }
      }
      pagina = 1;
      /* redesenha em vez de so trocar o aria-pressed: a area escolhida pode
         estar fora das maiores e precisa continuar visivel ao fechar a lista */
      desenharChips();
      carregar();
    };
    return botao;
  }

  async function carregarProcedencia() {
    const dados = await pedir("/api/estatisticas");
    const datas = dados.importacoes
      .map((i) => i.data_emissao_relatorio)
      .filter(Boolean)
      .sort();

    /* RN05: as duas datas ficam visiveis em toda tela de consulta */
    const emissao = datas.length
      ? datas[0] === datas[datas.length - 1]
        ? formatar(datas[0])
        : formatar(datas[0]) + " a " + formatar(datas[datas.length - 1])
      : "não informada";

    const importacoes = dados.importacoes.map((i) => i.data_importacao).filter(Boolean).sort();
    const carga = importacoes.length ? formatar(importacoes[importacoes.length - 1]) : "não informada";

    elProcedencia.innerHTML =
      "<strong>" + numero(dados.publicacoes) + "</strong> publicações e <strong>" +
      numero(dados.exemplares) + "</strong> exemplares, em " + numero(dados.areas) +
      " áreas. Relatórios emitidos pela biblioteca em " + emissao +
      " e carregados no sistema em " + carga + ".";
  }

  function formatar(valor) {
    const texto = String(valor);
    const data = texto.slice(0, 10).split("-");
    if (data.length !== 3) return texto;
    return data[2] + "/" + data[1] + "/" + data[0];
  }

  /* ------------------------------------------------------------- eventos */

  elBusca.addEventListener("input", function () {
    clearTimeout(atraso);
    atraso = setTimeout(function () {
      pagina = 1;
      carregar();
    }, ATRASO_DIGITACAO);
  });

  elForm.addEventListener("submit", function (evento) {
    evento.preventDefault();
    clearTimeout(atraso);
    pagina = 1;
    carregar();
  });

  elOrdem.addEventListener("change", function () {
    pagina = 1;
    carregar();
  });

  /* ---------------------------------------------------------- inicializa */

  /* a inicial manda o recorte pela URL: ?area=DIREITO ou ?q=chaui */
  try {
    const parametros = new URLSearchParams(location.search);
    const areaPedida = parametros.get("area");
    if (areaPedida) areaAtiva = areaPedida;
    const cursoPedido = parametros.get("curso");
    if (cursoPedido) cursoAtivo = cursoPedido;
    const termoPedido = parametros.get("q");
    if (termoPedido) elBusca.value = termoPedido;
  } catch (e) {
    /* URL sem query valida: segue com o catalogo inteiro */
  }

  carregarAreas().catch(function (erro) {
    elChips.textContent = "Não foi possível carregar as áreas: " + erro.message;
  });
  carregarCursos().catch(function () {
    /* sem cursos a tela segue funcionando pelas areas */
  });
  carregarProcedencia().catch(function () {
    elProcedencia.textContent = "";
  });
  carregar();
})();
