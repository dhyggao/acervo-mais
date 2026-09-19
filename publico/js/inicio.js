"use strict";

/**
 * Porta de entrada: diretorio de areas do conhecimento.
 *
 * Cada card leva ao catalogo filtrado e carrega o proprio QR Code, que a
 * bibliotecaria baixa e imprime para colar na estante. A busca direta fica
 * acima do diretorio: quem ja sabe o titulo nao deveria ser obrigado a
 * escolher uma area antes.
 */

(function () {
  const elGrade = document.getElementById("gradeAreas");
  const elSemAreas = document.getElementById("semAreas");
  const elTotal = document.getElementById("totalAreas");
  const elFiltro = document.getElementById("filtroArea");
  const elNumeros = document.getElementById("capaNumeros");
  const elProcedencia = document.getElementById("procedencia");
  const formBusca = document.getElementById("formBuscaDireta");

  let areas = [];

  function numero(valor) {
    return Number(valor || 0).toLocaleString("pt-BR");
  }

  function nomeBonito(area) {
    if (!area) return "Sem área";
    return area.charAt(0) + area.slice(1).toLowerCase();
  }

  function semAcento(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  }

  async function pedir(caminho) {
    const resposta = await fetch(caminho, { headers: { Accept: "application/json" } });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.erro || "Não foi possível falar com o servidor.");
    return dados;
  }

  /* ------------------------------------------------------------ cards */

  function montarCard(area) {
    const cartao = document.createElement("article");
    cartao.className = "cardArea";
    cartao.style.setProperty("--cor-area", area.cor || "#2E3BE0");

    const faixa = document.createElement("span");
    faixa.className = "faixaArea";
    faixa.setAttribute("aria-hidden", "true");
    cartao.appendChild(faixa);

    const corpo = document.createElement("div");
    corpo.className = "cardCorpo";

    const texto = document.createElement("div");
    texto.className = "cardTexto";

    const titulo = document.createElement("h3");
    const link = document.createElement("a");
    link.href = "acervo.html?area=" + encodeURIComponent(area.nome);
    link.textContent = nomeBonito(area.nome);
    titulo.appendChild(link);
    texto.appendChild(titulo);

    const contagem = document.createElement("p");
    contagem.className = "cardContagem";
    contagem.textContent =
      numero(area.publicacoes) + (Number(area.publicacoes) === 1 ? " título" : " títulos") +
      " · " + numero(area.exemplares) +
      (Number(area.exemplares) === 1 ? " exemplar" : " exemplares");
    texto.appendChild(contagem);

    const acessar = document.createElement("p");
    acessar.className = "cardAcessar";
    acessar.setAttribute("aria-hidden", "true");
    acessar.textContent = "Acessar acervo →";
    texto.appendChild(acessar);

    corpo.appendChild(texto);

    /* QR da area, carregado do servidor ja colorido */
    const caixaQr = document.createElement("div");
    caixaQr.className = "cardQr";

    const qr = document.createElement("img");
    qr.className = "qrImagem";
    qr.loading = "lazy";
    qr.src = "/api/areas/" + area.id + "/qr.svg";
    qr.alt = "QR Code que abre o acervo de " + nomeBonito(area.nome);
    qr.width = 76;
    qr.height = 76;
    caixaQr.appendChild(qr);

    const baixar = document.createElement("a");
    baixar.className = "btBaixarQr";
    baixar.href = "/api/areas/" + area.id + "/qr.svg?baixar=1";
    baixar.setAttribute("download", "");
    baixar.title = "Baixar o QR Code de " + nomeBonito(area.nome);
    baixar.setAttribute("aria-label", "Baixar o QR Code de " + nomeBonito(area.nome));
    baixar.textContent = "Baixar";
    caixaQr.appendChild(baixar);

    corpo.appendChild(caixaQr);
    cartao.appendChild(corpo);
    return cartao;
  }

  function desenhar(lista) {
    elGrade.innerHTML = "";
    if (!lista.length) {
      elSemAreas.hidden = false;
      return;
    }
    elSemAreas.hidden = true;
    const fragmento = document.createDocumentFragment();
    for (const area of lista) fragmento.appendChild(montarCard(area));
    elGrade.appendChild(fragmento);
  }

  /* ----------------------------------------------------------- carga */

  async function carregar() {
    try {
      areas = await pedir("/api/areas");
      elTotal.textContent = areas.length + (areas.length === 1 ? " área" : " áreas");
      desenhar(areas);
    } catch (erro) {
      elGrade.innerHTML = "";
      elSemAreas.hidden = false;
      elSemAreas.textContent =
        erro.message + " Confira se o servidor está rodando na janela do terminal.";
    }

    try {
      const dados = await pedir("/api/estatisticas");
      const caixas = elNumeros.querySelectorAll("dd");
      caixas[0].textContent = numero(dados.publicacoes);
      caixas[1].textContent = numero(dados.exemplares);
      caixas[2].textContent = numero(dados.areas);

      const emissoes = dados.importacoes
        .map((i) => i.data_emissao_relatorio)
        .filter(Boolean)
        .sort();
      const cargas = dados.importacoes.map((i) => i.data_importacao).filter(Boolean).sort();

      if (emissoes.length) {
        const de = formatar(emissoes[0]);
        const ate = formatar(emissoes[emissoes.length - 1]);
        elProcedencia.textContent =
          "Relatórios emitidos pela biblioteca " +
          (de === ate ? "em " + de : "entre " + de + " e " + ate) +
          (cargas.length ? " e carregados no sistema em " + formatar(cargas[cargas.length - 1]) : "") +
          ". Os números indicam os exemplares que a biblioteca possui, não a " +
          "disponibilidade para empréstimo: isso é confirmado no balcão.";
      }
    } catch (erro) {
      /* os cards ja carregaram; a procedencia e complemento */
    }
  }

  function formatar(valor) {
    const partes = String(valor).slice(0, 10).split("-");
    return partes.length === 3 ? partes[2] + "/" + partes[1] + "/" + partes[0] : String(valor);
  }

  /* --------------------------------------------------------- eventos */

  elFiltro.addEventListener("input", function () {
    const termo = semAcento(elFiltro.value.trim());
    if (!termo) return desenhar(areas);
    desenhar(areas.filter((a) => semAcento(a.nome).includes(termo)));
  });

  formBusca.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const termo = document.getElementById("qDireta").value.trim();
    window.location.href = "acervo.html" + (termo ? "?q=" + encodeURIComponent(termo) : "");
  });

  carregar();
})();
