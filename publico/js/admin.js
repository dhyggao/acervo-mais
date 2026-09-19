"use strict";

/**
 * Painel da biblioteca: importacao pela tela e relatorios.
 *
 * A tela so aparece para perfil bibliotecario ou admin. O bloqueio de verdade
 * esta no servidor: esconder no navegador e conveniencia, nao seguranca.
 */

(function () {
  const elSemAcesso = document.getElementById("semAcesso");
  const elPainel = document.getElementById("painelGestao");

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

  async function pedir(caminho) {
    const resposta = await fetch(caminho, { headers: { Accept: "application/json" } });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.erro || "Falha ao carregar.");
    return dados;
  }

  function preencher(idCorpo, idVazio, linhas, mapear) {
    const corpo = document.getElementById(idCorpo);
    const vazio = document.getElementById(idVazio);
    corpo.innerHTML = "";
    if (!linhas.length) {
      vazio.hidden = false;
      return;
    }
    vazio.hidden = true;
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

  async function carregarResumo() {
    const r = await pedir("/api/relatorios/resumo");
    const alvo = document.getElementById("metricas");
    alvo.innerHTML = "";
    alvo.append(
      cartao(r.publicacoes, "publicações no acervo"),
      cartao(r.exemplares, "exemplares"),
      cartao(r.buscas, "consultas registradas"),
      cartao(r.buscasSemResultado, "buscas sem resultado"),
      cartao(r.interesses, "marcações de interesse"),
      cartao(r.alunos, "alunos cadastrados")
    );
  }

  async function carregarRelatorios() {
    const semResultado = await pedir("/api/relatorios/buscas-sem-resultado");
    preencher("tabSemResultado", "vazioSemResultado", semResultado.itens, (l) => [
      l.termo,
      { v: numero(l.vezes), classe: "num" },
      dataHora(l.ultima),
    ]);

    const maisBuscados = await pedir("/api/relatorios/mais-buscados");
    preencher("tabMaisBuscados", "vazioMaisBuscados", maisBuscados.itens, (l) => [
      l.termo,
      { v: numero(l.vezes), classe: "num" },
      { v: numero(l.resultados), classe: "num" },
    ]);

    const interesses = await pedir("/api/relatorios/interesses");
    preencher("tabInteresses", "vazioInteresses", interesses.itens, (l) => [
      l.titulo,
      l.area,
      { v: numero(l.marcacoes), classe: "num" },
      { v: numero(l.exemplares), classe: "num" },
    ]);
  }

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

  /* -------------------------------------------------- fila de retirada */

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
      { v: "", classe: "acaoFila", dados: r },
    ]);
    /* os botoes de atendimento entram depois, porque preencher() so escreve
       texto: passar HTML ali abriria a porta para injecao vinda do banco */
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
        await carregarResumo();
      } else {
        botao.disabled = false;
      }
    };
    return botao;
  }

  /* ------------------------------------------------ alunos cadastrados */

  let atrasoBuscaUsuario = null;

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

  function ligarBuscaUsuarios() {
    const campo = document.getElementById("buscaUsuario");
    if (!campo) return;
    campo.addEventListener("input", function () {
      clearTimeout(atrasoBuscaUsuario);
      atrasoBuscaUsuario = setTimeout(function () {
        carregarUsuarios(campo.value.trim()).catch(function (erro) {
          const vazio = document.getElementById("vazioUsuarios");
          vazio.hidden = false;
          vazio.textContent = erro.message;
        });
      }, 250);
    });
  }

  function baixar(caminho) {
    window.location.href = caminho;
  }

  function ligarExportacoes() {
    document.getElementById("expSemResultado").onclick = () =>
      baixar("/api/relatorios/buscas-sem-resultado?formato=csv");
    document.getElementById("expMaisBuscados").onclick = () =>
      baixar("/api/relatorios/mais-buscados?formato=csv");
    document.getElementById("expInteresses").onclick = () =>
      baixar("/api/relatorios/interesses?formato=csv");
    const expFila = document.getElementById("expFila");
    if (expFila) expFila.onclick = () => baixar("/api/reservas/fila?formato=csv");
    const expUsuarios = document.getElementById("expUsuarios");
    if (expUsuarios) {
      expUsuarios.onclick = function () {
        const campo = document.getElementById("buscaUsuario");
        const termo = campo && campo.value.trim();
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
        saida.innerHTML =
          '<div class="avisoProto"><b>' + dados.area + "</b> &middot; " +
          numero(dados.publicacoesLidas) + " publicações lidas, " +
          numero(dados.totalDeclaradoRelatorio) + " declaradas no relatório, divergência " +
          numero(dados.divergencia) + ".<br>" +
          numero(dados.exemplaresLidos) + " linhas de exemplar lidas e " +
          numero(dados.exemplaresDistintos) + " tombos distintos gravados. " +
          numero(dados.publicacoesComDefeito) + " publicações com algum defeito registrado." +
          "</div><div class=\"rolagem\"><pre style=\"font-size:12px;white-space:pre-wrap\">" +
          String(dados.log || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])) +
          "</pre></div>";

        entrada.value = "";
        await carregarResumo();
        await carregarImportacoes();
      } catch (erro) {
        recado.classList.add("ruim");
        recado.textContent = erro.message;
      } finally {
        botao.disabled = false;
      }
    });
  }

  async function iniciar() {
    await Sessao.carregar();
    if (!Sessao.daBiblioteca()) {
      elSemAcesso.hidden = false;
      return;
    }
    elPainel.hidden = false;
    ligarExportacoes();
    ligarImportacao();
    ligarBuscaUsuarios();
    try {
      await carregarResumo();
      await carregarRelatorios();
      await carregarFila();
      await carregarUsuarios("");
      await carregarImportacoes();
    } catch (erro) {
      const aviso = document.createElement("p");
      aviso.className = "recado ruim";
      aviso.textContent = erro.message;
      elPainel.prepend(aviso);
    }
  }

  iniciar();
})();
