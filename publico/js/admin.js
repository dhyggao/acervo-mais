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
  let diasDashboard = 30;
  let ultimoDashboard = null;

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
      { v: u.perfil === "admin" ? "—" : "", classe: "acaoSenha" },
    ]);
    /* como na fila: o botao entra depois, porque preencher() so escreve texto */
    const linhas = document.querySelectorAll("#tabUsuarios tr");
    dados.itens.forEach(function (conta, i) {
      const celula = linhas[i] && linhas[i].querySelector(".acaoSenha");
      if (celula && conta.perfil !== "admin") celula.appendChild(botaoRedefinirSenha(conta));
    });
  }

  /* O aluno que esqueceu a senha vai ao balcao com documento. A senha nova
     aparece uma vez, na propria linha, para o bibliotecario passar a ele; ao
     recarregar a lista, some da tela. */
  function botaoRedefinirSenha(conta) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "btExport";
    botao.textContent = "Redefinir";
    botao.onclick = async function () {
      const confirmar = window.confirm(
        "Redefinir a senha de " + conta.nome + "?\n\n" +
        "Confira o documento com foto antes. A senha atual deixa de valer e o " +
        "sistema mostra uma senha provisória para você passar à pessoa."
      );
      if (!confirmar) return;
      botao.disabled = true;
      const resposta = await fetch("/api/usuarios/" + conta.id + "/redefinir-senha", {
        method: "POST",
        headers: { Accept: "application/json" },
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        botao.disabled = false;
        window.alert(dados.erro || "Não foi possível redefinir a senha.");
        return;
      }
      const celula = botao.parentNode;
      celula.textContent = "";
      const rotulo = document.createElement("span");
      rotulo.textContent = "Nova senha: ";
      const senha = document.createElement("strong");
      senha.textContent = dados.senha;
      senha.style.userSelect = "all";
      const dica = document.createElement("small");
      dica.style.display = "block";
      dica.textContent = "Ao entrar, a pessoa troca em “Trocar senha”, no topo.";
      celula.append(rotulo, senha, dica);
    };
    return botao;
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

  /* ---------------------------------------------------------- dashboard */

  const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

  function cartaoComNota(valor, rotulo, nota) {
    const div = document.createElement("div");
    div.className = "metrica";
    const b = document.createElement("b");
    b.textContent = valor;
    const span = document.createElement("span");
    span.textContent = rotulo;
    div.append(b, span);
    if (nota) {
      const small = document.createElement("small");
      small.textContent = nota;
      div.appendChild(small);
    }
    return div;
  }

  function porcento(parte, todo) {
    if (!todo) return "0%";
    return (Math.round((parte / todo) * 1000) / 10).toLocaleString("pt-BR") + "%";
  }

  /** Todos os dias do periodo, inclusive os sem busca, que valem zero. */
  function diasDoPeriodo(inicio, fim) {
    const dias = [];
    const cursor = new Date(inicio + "T00:00:00Z");
    const ultimo = new Date(fim + "T00:00:00Z");
    while (cursor <= ultimo) {
      dias.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return dias;
  }

  function desenharDashboard(d) {
    const r = d.resumo;
    const buscas = Number(r.buscas);
    const semResultado = Number(r.semResultado);
    const alvo = document.getElementById("metricasBuscas");
    alvo.innerHTML = "";
    alvo.append(
      cartaoComNota(numero(buscas), "buscas no período"),
      cartaoComNota(porcento(buscas - semResultado, buscas), "encontraram algum título"),
      cartaoComNota(numero(semResultado), "buscas sem resultado", porcento(semResultado, buscas) + " do total"),
      cartaoComNota(numero(r.termos), "termos diferentes"),
      cartaoComNota(numero(r.comLogin), "feitas com login", porcento(Number(r.comLogin), buscas) + " do total")
    );

    const periodo = d.periodo.inicio === d.periodo.fim
      ? "em " + data(d.periodo.inicio)
      : "de " + data(d.periodo.inicio) + " a " + data(d.periodo.fim);
    document.getElementById("explicaDia").textContent =
      "Total de consultas por dia e quantas delas não encontraram nenhum título, " + periodo + ".";

    /* ---- buscas por dia */
    const dias = diasDoPeriodo(d.periodo.inicio, d.periodo.fim);
    const mapaDia = new Map(d.porDia.map((l) => [l.dia, l]));
    const totalDia = dias.map((dia) => Number((mapaDia.get(dia) || {}).buscas || 0));
    const zeroDia = dias.map((dia) => Number((mapaDia.get(dia) || {}).semResultado || 0));
    const elDia = document.getElementById("grafDia");
    Graficos.linhas(elDia, {
      rotulos: dias.map((dia) => dia.slice(8, 10) + "/" + dia.slice(5, 7)),
      rotulosLongos: dias.map((dia) =>
        DIAS_SEMANA[new Date(dia + "T00:00:00Z").getUTCDay()] + ", " + data(dia)
      ),
      series: [
        { nome: "Buscas", classe: "s1", valores: totalDia },
        { nome: "Sem resultado", classe: "s2", valores: zeroDia },
      ],
      descricao: "Buscas por dia " + periodo + ": " + numero(buscas) + " no total, " +
        numero(semResultado) + " sem resultado.",
    });
    Graficos.tabela(
      elDia,
      ["Dia", "Buscas", "Sem resultado"],
      dias.map((dia, i) => [data(dia), numero(totalDia[i]), numero(zeroDia[i])])
        .filter((_, i) => totalDia[i] > 0)
    );

    /* ---- termos */
    Graficos.barras(document.getElementById("grafTermos"), {
      classe: "s1",
      nomeValor: "Buscas",
      vazio: "Nenhuma busca no período.",
      itens: d.termos.map((t) => ({
        rotulo: t.termo,
        valor: Number(t.vezes),
        detalhes: [{ nome: "Títulos encontrados", valor: numero(t.resultados) }],
      })),
    });

    Graficos.barras(document.getElementById("grafSemResultado"), {
      classe: "s2",
      nomeValor: "Buscas sem resultado",
      vazio: "Toda busca do período encontrou algum título.",
      itens: d.semResultado.map((t) => ({ rotulo: t.termo, valor: Number(t.vezes) })),
    });

    /* ---- hora e dia da semana */
    const mapaHora = new Map(d.porHora.map((l) => [Number(l.hora), Number(l.buscas)]));
    const horas = Array.from({ length: 24 }, (_, h) => ({
      rotulo: h + "h",
      rotuloLongo: h + "h às " + h + "h59",
      valor: mapaHora.get(h) || 0,
    }));
    const elHora = document.getElementById("grafHora");
    Graficos.colunas(elHora, {
      itens: horas,
      nomeValor: "Buscas",
      cadaRotulo: 3,
      descricao: "Buscas por hora do dia.",
    });
    Graficos.tabela(elHora, ["Hora", "Buscas"],
      horas.filter((h) => h.valor > 0).map((h) => [h.rotuloLongo, numero(h.valor)]));

    const mapaSemana = new Map(d.porDiaSemana.map((l) => [Number(l.diaSemana), Number(l.buscas)]));
    /* a semana comeca na segunda, que e como a biblioteca pensa o expediente */
    const semana = [2, 3, 4, 5, 6, 7, 1].map((n) => ({
      rotulo: DIAS_SEMANA[n - 1].slice(0, 3),
      rotuloLongo: DIAS_SEMANA[n - 1],
      valor: mapaSemana.get(n) || 0,
    }));
    const elSemana = document.getElementById("grafSemana");
    Graficos.colunas(elSemana, {
      itens: semana,
      nomeValor: "Buscas",
      descricao: "Buscas por dia da semana.",
    });
    Graficos.tabela(elSemana, ["Dia", "Buscas"], semana.map((s) => [s.rotuloLongo, numero(s.valor)]));

    /* ---- areas */
    Graficos.barras(document.getElementById("grafAreas"), {
      classe: "s1",
      nomeValor: "Reservas e marcações",
      vazio: "Nenhuma reserva ou marcação de interesse no período.",
      itens: d.areas.map((a) => ({
        rotulo: nomeBonito(a.area),
        valor: Number(a.pedidos),
        detalhes: [
          { nome: "Reservas", valor: numero(a.reservas) },
          { nome: "Marcações", valor: numero(a.marcacoes) },
        ],
      })),
    });
  }

  async function carregarDashboard() {
    const dados = await pedir("/api/relatorios/dashboard-buscas?dias=" + diasDashboard);
    ultimoDashboard = dados;
    desenharDashboard(dados);
  }

  function ligarDashboard() {
    for (const botao of document.querySelectorAll(".btPeriodo")) {
      botao.addEventListener("click", function () {
        diasDashboard = Number(botao.dataset.dias);
        for (const outro of document.querySelectorAll(".btPeriodo")) {
          outro.setAttribute("aria-pressed", outro === botao ? "true" : "false");
        }
        carregarDashboard().catch((e) => avisarErro("dashboard", e.message));
      });
    }

    /* o SVG e desenhado na largura do painel: ao redimensionar, redesenha */
    let atrasoTela = null;
    window.addEventListener("resize", function () {
      clearTimeout(atrasoTela);
      atrasoTela = setTimeout(function () {
        const secao = document.querySelector('.secao[data-secao="dashboard"]');
        if (ultimoDashboard && secao && !secao.hidden) desenharDashboard(ultimoDashboard);
      }, 200);
    });
  }

  /* --------------------------------------------------------- avaliacoes */

  async function carregarAvaliacoes() {
    const d = await pedir("/api/relatorios/avaliacoes");
    const t = d.totais;
    const total = Number(t.respostas);
    const externos = Number((d.porVinculo.find((v) => v.vinculo === "externo") || {}).respostas || 0);

    const alvo = document.getElementById("metricasAvaliacoes");
    alvo.innerHTML = "";
    alvo.append(
      cartaoComNota(numero(total), "avaliações recebidas"),
      cartaoComNota(porcento(Number(t.encontrou_sem_ajuda), total), "encontraram o livro sem ajuda"),
      cartaoComNota(t.nota_media === null ? "—" : Number(t.nota_media).toLocaleString("pt-BR"),
        "nota média de facilidade", "de 1 a 5"),
      cartaoComNota(numero(externos), "sem vínculo com o CIESA", porcento(externos, total) + " do total")
    );

    const perguntas = total ? [
      ["1. Encontrou o livro sem ajuda", Number(t.encontrou_sem_ajuda)],
      ["2. Busca e filtros facilitaram", Number(t.busca_facilitou)],
      ["3. Fácil de usar pelo celular", Number(t.celular_sim), total - Number(t.celular_nao_usou)],
      ["4. Entendeu que a reserva é um pedido", Number(t.reserva_clara)],
      ["5. Consultaria antes de ir à biblioteca", Number(t.consultaria)],
    ] : [];
    /* na pergunta 3, quem nao usou pelo celular fica fora da conta */
    preencher("tabAvaliacoes", "vazioAvaliacoes", perguntas, ([rotulo, sim, base = total]) => [
      rotulo,
      { v: numero(sim), classe: "num" },
      { v: numero(base - sim), classe: "num" },
      { v: porcento(sim, base), classe: "num" },
    ]);

    Graficos.barras(document.getElementById("grafVinculos"), {
      classe: "s1",
      nomeValor: "Respostas",
      vazio: "Nenhuma avaliação recebida ainda.",
      itens: d.porVinculo.map((v) => ({ rotulo: d.vinculos[v.vinculo], valor: Number(v.respostas) })),
    });
    Graficos.barras(document.getElementById("grafNotas"), {
      classe: "s2",
      nomeValor: "Respostas",
      vazio: "Nenhuma avaliação recebida ainda.",
      itens: [5, 4, 3, 2, 1].map((n) => ({
        rotulo: "Nota " + n,
        valor: Number((d.notas.find((l) => Number(l.nota) === n) || {}).respostas || 0),
      })),
    });

    preencher("tabComentarios", "vazioComentarios", d.comentarios, (l) => [
      dataHora(l.criado_em),
      d.vinculos[l.vinculo],
      l.dificuldades || "—",
      l.sugestoes || "—",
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
    dashboard: carregarDashboard,
    avaliacoes: carregarAvaliacoes,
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
      expAvaliacoes: "/api/relatorios/avaliacoes?formato=csv",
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
    ligarDashboard();

    const pedida = String(location.hash || "").replace("#", "");
    abrir(CARREGADORES.hasOwnProperty(pedida) ? pedida : "painel");
  }

  iniciar();
})();
