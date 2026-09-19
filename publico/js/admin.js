"use strict";

/**
 * Area de gestao da biblioteca.
 *
 * Casca com menu lateral e secoes. Cada secao carrega os proprios dados na
 * primeira vez que e aberta: abrir tudo de uma vez faria a tela esperar por
 * consultas que talvez ninguem va olhar.
 *
 * A tela so aparece para perfil bibliotecario ou admin. O bloqueio de verdade
 * esta no servidor; esconder no navegador e conveniencia, nao seguranca.
 */

(function () {
  const elSemAcesso = document.getElementById("semAcesso");
  const elPainel = document.getElementById("painelGestao");

  const POR_PAGINA_ACERVO = 20;
  const carregadas = new Set();

  let paginaAcervo = 1;
  let atrasoAcervo = null;
  let atrasoUsuario = null;

  /* --------------------------------------------------------------- base */

  function numero(valor) {
    return Number(valor || 0).toLocaleString("pt-BR");
  }

  function dataHora(valor) {
    if (!valor) return "—";
    const texto = String(valor);
    const partes = texto.slice(0, 10).split("-");
    if (partes.length !== 3) return texto;
    const hora = texto.slice(11, 16);
    return partes[2] + "/" + partes[1] + "/" + partes[0] + (hora ? " " + hora : "");
  }

  function data(valor) {
    if (!valor) return "—";
    const partes = String(valor).slice(0, 10).split("-");
    return partes.length === 3 ? partes[2] + "/" + partes[1] + "/" + partes[0] : String(valor);
  }

  function nomeBonito(area) {
    if (!area) return "Sem área";
    return area.charAt(0) + area.slice(1).toLowerCase();
  }

  async function pedir(caminho) {
    const resposta = await fetch(caminho, { headers: { Accept: "application/json" } });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.erro || "Falha ao carregar.");
    return dados;
  }

  function baixar(caminho) {
    window.location.href = caminho;
  }

  function preencher(idCorpo, idVazio, linhas, mapear) {
    const corpo = document.getElementById(idCorpo);
    const vazio = document.getElementById(idVazio);
    if (!corpo) return;
    corpo.innerHTML = "";
    if (!linhas.length) {
      if (vazio) vazio.hidden = false;
      return;
    }
    if (vazio) vazio.hidden = true;
    const fragmento = document.createDocumentFragment();
    for (const linha of linhas) {
      const tr = document.createElement("tr");
      for (const celula of mapear(linha)) {
        const td = document.createElement("td");
        if (celula && typeof celula === "object") {
          td.textContent = celula.v === undefined ? "" : celula.v;
          if (celula.classe) td.className = celula.classe;
        } else {
          td.textContent = celula;
        }
        tr.appendChild(td);
      }
      fragmento.appendChild(tr);
    }
    corpo.appendChild(fragmento);
  }

  function avisarErro(secao, mensagem) {
    const alvo = document.querySelector('.secao[data-secao="' + secao + '"]');
    if (!alvo) return;
    let recado = alvo.querySelector(".recado.ruim");
    if (!recado) {
      recado = document.createElement("p");
      recado.className = "recado ruim";
      alvo.insertBefore(recado, alvo.firstChild.nextSibling);
    }
    recado.textContent = mensagem;
  }

  /* ------------------------------------------------------------- painel */

  function cartao(valor, rotulo) {
    const div = document.createElement("div");
    div.className = "metrica";
    const b = document.createElement("b");
    b.textContent = numero(valor);
    const span = document.createElement("span");
    span.textContent = rotulo;
    div.append(b, span);
    return div;
  }

  async function carregarPainel() {
    const r = await pedir("/api/relatorios/resumo");
    const alvo = document.getElementById("metricas");
    alvo.innerHTML = "";
    alvo.append(
      cartao(r.publicacoes, "títulos no acervo"),
      cartao(r.exemplares, "exemplares registrados"),
      cartao(r.buscas, "consultas registradas"),
      cartao(r.buscasSemResultado, "buscas sem resultado"),
      cartao(r.interesses, "marcações de interesse"),
      cartao(r.alunos, "alunos cadastrados")
    );

    const est = await pedir("/api/estatisticas");
    const emissoes = est.importacoes.map((i) => i.data_emissao_relatorio).filter(Boolean).sort();
    const cargas = est.importacoes.map((i) => i.data_importacao).filter(Boolean).sort();
    document.getElementById("origemDados").textContent =
      est.importacoes.length +
      " listas carregadas, emitidas pela biblioteca " +
      (emissoes.length
        ? emissoes[0] === emissoes[emissoes.length - 1]
          ? "em " + data(emissoes[0])
          : "entre " + data(emissoes[0]) + " e " + data(emissoes[emissoes.length - 1])
        : "em data não informada") +
      (cargas.length ? ", carregadas no sistema até " + dataHora(cargas[cargas.length - 1]) : "") +
      ". Os exemplares contados são os tombos distintos de cada publicação.";
  }

  /* ------------------------------------------------------------- acervo */

  async function carregarFiltroAreas() {
    const seletor = document.getElementById("areaAcervo");
    if (!seletor || seletor.dataset.pronto) return;
    const areas = await pedir("/api/areas");
    for (const area of areas) {
      const opcao = document.createElement("option");
      opcao.value = area.nome;
      opcao.textContent = nomeBonito(area.nome) + " (" + numero(area.publicacoes) + ")";
      seletor.appendChild(opcao);
    }
    seletor.dataset.pronto = "1";
  }

  async function carregarAcervo() {
    await carregarFiltroAreas();

    const termo = document.getElementById("buscaAcervo").value.trim();
    const area = document.getElementById("areaAcervo").value;
    const parametros = new URLSearchParams({
      q: termo,
      pagina: String(paginaAcervo),
      porPagina: String(POR_PAGINA_ACERVO),
    });
    if (area) parametros.set("area", area);

    const dados = await pedir("/api/publicacoes?" + parametros.toString());

    document.getElementById("contagemAcervo").textContent =
      numero(dados.total) + (dados.total === 1 ? " título encontrado" : " títulos encontrados") +
      " — página " + numero(dados.pagina) +
      " de " + numero(Math.max(1, Math.ceil(dados.total / POR_PAGINA_ACERVO)));

    const lista = document.getElementById("listaAcervo");
    lista.innerHTML = "";
    const fragmento = document.createDocumentFragment();

    for (const item of dados.itens) {
      const li = document.createElement("li");
      li.className = "itemAdmin";
      li.style.borderLeft = "3px solid " + (item.area_cor || "#2E3BE0");

      li.appendChild(Capa.montar(item));

      const dadosItem = document.createElement("div");
      dadosItem.className = "dados";

      const cod = document.createElement("p");
      cod.className = "cod";
      cod.textContent = "PUB-" + item.cod_publicacao;
      dadosItem.appendChild(cod);

      const titulo = document.createElement("h3");
      titulo.textContent = item.titulo;
      dadosItem.appendChild(titulo);

      const meta = document.createElement("p");
      meta.className = "linhaMeta";
      meta.textContent =
        (item.autor || "Autoria não informada") +
        " · " + nomeBonito(item.area) +
        (item.ano ? " · " + item.ano : "") +
        (item.edicao ? " · " + item.edicao + " edição" : "");
      dadosItem.appendChild(meta);

      li.appendChild(dadosItem);

      const total = Number(item.exemplares) || 0;
      const selo = document.createElement("span");
      selo.className = total > 0 ? "selo" : "selo zero";
      /* "no acervo", e nao "disponiveis": o sistema sabe o que a biblioteca
         possui, nao o que esta livre neste momento */
      selo.textContent = total > 0
        ? total + (total === 1 ? " exemplar no acervo" : " exemplares no acervo")
        : "sem tombo registrado";
      li.appendChild(selo);

      fragmento.appendChild(li);
    }
    lista.appendChild(fragmento);

    desenharPaginacaoAcervo(dados.total, dados.pagina);
  }

  function desenharPaginacaoAcervo(total, atual) {
    const alvo = document.getElementById("paginacaoAcervo");
    alvo.innerHTML = "";
    const ultimas = Math.ceil(total / POR_PAGINA_ACERVO);
    if (ultimas <= 1) return;

    const anterior = document.createElement("button");
    anterior.type = "button";
    anterior.textContent = "← Anterior";
    anterior.disabled = atual <= 1;
    anterior.onclick = () => { paginaAcervo = atual - 1; carregarAcervo(); };

    const posicao = document.createElement("span");
    posicao.className = "posicao";
    posicao.textContent = "Página " + numero(atual) + " de " + numero(ultimas);

    const proxima = document.createElement("button");
    proxima.type = "button";
    proxima.textContent = "Próxima →";
    proxima.disabled = atual >= ultimas;
    proxima.onclick = () => { paginaAcervo = atual + 1; carregarAcervo(); };

    alvo.append(anterior, posicao, proxima);
  }

  /* --------------------------------------------------------------- fila */

  async function carregarFila() {
    const dados = await pedir("/api/reservas/fila");
    preencher("tabFila", "vazioFila", dados.itens, (r) => [
      r.protocolo,
      r.aluno,
      r.matricula || "—",
      r.cpf,
      r.curso || "—",
      r.titulo,
      dataHora(r.criado_em),
      { v: "", classe: "acaoFila" },
    ]);
    /* os botoes entram depois: preencher() so escreve texto, porque passar
       HTML ali abriria a porta para injecao vinda do banco */
    const linhas = document.querySelectorAll("#tabFila tr");
    dados.itens.forEach(function (reserva, i) {
      const celula = linhas[i] && linhas[i].querySelector(".acaoFila");
      if (!celula) return;
      celula.appendChild(botaoAtendimento(reserva, "retirada", "Entregue"));
      celula.appendChild(botaoAtendimento(reserva, "cancelada", "Cancelar"));
    });
  }

  function botaoAtendimento(reserva, situacao, rotulo) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btExport";
    botao.style.marginRight = "6px";
    botao.textContent = rotulo;
    botao.onclick = async function () {
      botao.disabled = true;
      const resposta = await fetch("/api/reservas/" + reserva.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ situacao }),
      });
      if (resposta.ok) {
        await carregarFila();
        if (carregadas.has("painel")) await carregarPainel();
      } else {
        botao.disabled = false;
      }
    };
    return botao;
  }

  /* ------------------------------------------------------------- alunos */

  async function carregarUsuarios(termo) {
    const parametros = new URLSearchParams();
    if (termo) parametros.set("q", termo);
    const dados = await pedir("/api/usuarios?" + parametros.toString());
    preencher("tabUsuarios", "vazioUsuarios", dados.itens, (u) => [
      u.nome + (u.ativo ? "" : " (inativo)"),
      u.email,
      u.matricula || "—",
      u.perfil,
      { v: numero(u.marcacoes), classe: "num" },
      dataHora(u.criado_em),
      u.ultimo_acesso ? dataHora(u.ultimo_acesso) : "nunca entrou",
    ]);
  }

  /* --------------------------------------------------------- relatorios */

  async function carregarRelatorios() {
    const semResultado = await pedir("/api/relatorios/buscas-sem-resultado");
    preencher("tabSemResultado", "vazioSemResultado", semResultado.itens, (l) => [
      l.termo, { v: numero(l.vezes), classe: "num" }, dataHora(l.ultima),
    ]);

    const maisBuscados = await pedir("/api/relatorios/mais-buscados");
    preencher("tabMaisBuscados", "vazioMaisBuscados", maisBuscados.itens, (l) => [
      l.termo, { v: numero(l.vezes), classe: "num" }, { v: numero(l.resultados), classe: "num" },
    ]);

    const interesses = await pedir("/api/relatorios/interesses");
    preencher("tabInteresses", "vazioInteresses", interesses.itens, (l) => [
      l.titulo, l.area,
      { v: numero(l.marcacoes), classe: "num" },
      { v: numero(l.exemplares), classe: "num" },
    ]);
  }

  /* -------------------------------------------------------- importacoes */

  async function carregarImportacoes() {
    const dados = await pedir("/api/importacoes");
    preencher("tabImportacoes", "vazioImportacoes", dados.itens, (l) => [
      l.nome_arquivo,
      l.area || "—",
      data(l.data_emissao_relatorio),
      dataHora(l.data_importacao),
      { v: numero(l.publicacoes_lidas), classe: "num" },
      { v: numero(l.total_declarado_relatorio), classe: "num" },
      { v: numero(l.divergencia), classe: "num" },
      l.status,
    ]);
  }

  /* ---------------------------------------------------------- etiquetas */

  async function carregarEtiquetas() {
    const areas = await pedir("/api/areas");
    const grade = document.getElementById("gradeQr");
    grade.innerHTML = "";

    document.getElementById("avisoQr").innerHTML =
      "<b>Antes de imprimir:</b> o endereço gravado dentro do QR vem da variável " +
      "<code>URL_PUBLICA</code> no arquivo <code>.env</code>. Enquanto ela estiver " +
      "vazia, o QR aponta para <code>localhost</code>, que funciona para demonstrar " +
      "mas não abre em celular nenhum.";

    const fragmento = document.createDocumentFragment();
    for (const area of areas) {
      const cartaoArea = document.createElement("div");
      cartaoArea.className = "cartaoQr";

      const img = document.createElement("img");
      img.loading = "lazy";
      img.src = "/api/areas/" + area.id + "/qr.svg";
      img.alt = "QR Code de " + nomeBonito(area.nome);
      cartaoArea.appendChild(img);

      const nome = document.createElement("strong");
      nome.textContent = nomeBonito(area.nome);
      cartaoArea.appendChild(nome);

      const conta = document.createElement("small");
      conta.textContent = numero(area.publicacoes) + " títulos";
      cartaoArea.appendChild(conta);

      const baixarQr = document.createElement("a");
      baixarQr.className = "btExport";
      baixarQr.href = "/api/areas/" + area.id + "/qr.svg?baixar=1";
      baixarQr.setAttribute("download", "");
      baixarQr.textContent = "Baixar SVG";
      cartaoArea.appendChild(baixarQr);

      fragmento.appendChild(cartaoArea);
    }
    grade.appendChild(fragmento);
  }

  /* --------------------------------------------------------- navegacao */

  const CARREGADORES = {
    painel: carregarPainel,
    acervo: carregarAcervo,
    fila: carregarFila,
    alunos: () => carregarUsuarios(""),
    importacao: carregarImportacoes,
    relatorios: carregarRelatorios,
    etiquetas: carregarEtiquetas,
    circulacao: null,
  };

  async function abrir(secao) {
    for (const botao of document.querySelectorAll(".itemLateral")) {
      if (botao.dataset.secao === secao) botao.setAttribute("aria-current", "page");
      else botao.removeAttribute("aria-current");
    }
    for (const bloco of document.querySelectorAll(".secao")) {
      bloco.hidden = bloco.dataset.secao !== secao;
    }
    try {
      location.hash = secao;
    } catch (e) {
      /* navegador sem permissao de historico: a navegacao segue funcionando */
    }

    if (carregadas.has(secao) || !CARREGADORES[secao]) return;
    try {
      await CARREGADORES[secao]();
      carregadas.add(secao);
    } catch (erro) {
      avisarErro(secao, erro.message);
    }
  }

  function ligarNavegacao() {
    for (const botao of document.querySelectorAll(".itemLateral")) {
      botao.onclick = () => abrir(botao.dataset.secao);
    }
  }

  function ligarFiltrosAcervo() {
    const busca = document.getElementById("buscaAcervo");
    const area = document.getElementById("areaAcervo");
    busca.addEventListener("input", function () {
      clearTimeout(atrasoAcervo);
      atrasoAcervo = setTimeout(function () {
        paginaAcervo = 1;
        carregarAcervo().catch((e) => avisarErro("acervo", e.message));
      }, 250);
    });
    area.addEventListener("change", function () {
      paginaAcervo = 1;
      carregarAcervo().catch((e) => avisarErro("acervo", e.message));
    });

    const campoUsuario = document.getElementById("buscaUsuario");
    campoUsuario.addEventListener("input", function () {
      clearTimeout(atrasoUsuario);
      atrasoUsuario = setTimeout(function () {
        carregarUsuarios(campoUsuario.value.trim()).catch((e) => avisarErro("alunos", e.message));
      }, 250);
    });
  }

  function ligarExportacoes() {
    const mapa = {
      expSemResultado: "/api/relatorios/buscas-sem-resultado?formato=csv",
      expMaisBuscados: "/api/relatorios/mais-buscados?formato=csv",
      expInteresses: "/api/relatorios/interesses?formato=csv",
      expFila: "/api/reservas/fila?formato=csv",
    };
    for (const id of Object.keys(mapa)) {
      const botao = document.getElementById(id);
      if (botao) botao.onclick = () => baixar(mapa[id]);
    }
    const expUsuarios = document.getElementById("expUsuarios");
    if (expUsuarios) {
      expUsuarios.onclick = function () {
        const termo = document.getElementById("buscaUsuario").value.trim();
        baixar("/api/usuarios?formato=csv" + (termo ? "&q=" + encodeURIComponent(termo) : ""));
      };
    }
  }

  function ligarImportacao() {
    const form = document.getElementById("formImportar");
    const recado = document.getElementById("recadoImportar");
    const saida = document.getElementById("relatorioImportacao");

    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      const entrada = document.getElementById("arquivo");
      if (!entrada.files.length) {
        recado.textContent = "Escolha um arquivo.";
        recado.classList.add("ruim");
        return;
      }

      const botao = form.querySelector("button");
      botao.disabled = true;
      recado.classList.remove("ruim");
      recado.textContent = "Lendo o arquivo. Listas grandes levam alguns segundos…";
      saida.innerHTML = "";

      const corpo = new FormData();
      corpo.append("arquivo", entrada.files[0]);

      try {
        const resposta = await fetch("/api/importacoes", { method: "POST", body: corpo });
        const dados = await resposta.json().catch(() => ({}));
        if (!resposta.ok) throw new Error(dados.erro || "Falha na importação.");

        recado.textContent = "Importação concluída.";

        const resumo = document.createElement("div");
        resumo.className = "avisoProto";
        const forte = document.createElement("b");
        forte.textContent = dados.area;
        resumo.append(
          forte,
          " · " + numero(dados.publicacoesLidas) + " publicações lidas, " +
          numero(dados.totalDeclaradoRelatorio) + " declaradas no relatório, divergência " +
          numero(dados.divergencia) + ". " +
          numero(dados.exemplaresLidos) + " linhas de exemplar lidas e " +
          numero(dados.exemplaresDistintos) + " tombos distintos gravados. " +
          numero(dados.publicacoesComDefeito) + " publicações com algum defeito registrado."
        );

        const registro = document.createElement("pre");
        registro.style.cssText = "font-size:12px;white-space:pre-wrap;overflow-x:auto";
        registro.textContent = dados.log || "";

        saida.append(resumo, registro);
        entrada.value = "";

        carregadas.delete("painel");
        carregadas.delete("acervo");
        await carregarImportacoes();
        await carregarPainel();
        carregadas.add("painel");
      } catch (erro) {
        recado.classList.add("ruim");
        recado.textContent = erro.message;
      } finally {
        botao.disabled = false;
      }
    });
  }

  /* ------------------------------------------------------- inicializa */

  async function iniciar() {
    await Sessao.carregar();
    if (!Sessao.daBiblioteca()) {
      elSemAcesso.hidden = false;
      return;
    }
    elPainel.hidden = false;

    ligarNavegacao();
    ligarFiltrosAcervo();
    ligarExportacoes();
    ligarImportacao();

    const pedida = String(location.hash || "").replace("#", "");
    abrir(CARREGADORES.hasOwnProperty(pedida) ? pedida : "painel");
  }

  iniciar();
})();
