"use strict";

/**
 * Graficos do dashboard de buscas, desenhados em SVG e HTML puros.
 *
 * Sem biblioteca externa: o servidor e local e nao chama nada fora da maquina,
 * entao nada de CDN. As cores nao ficam aqui: saem de --grafico-1 e
 * --grafico-2 pelas classes do CSS, e por isso trocar o tema repinta os
 * graficos sem redesenhar.
 *
 * Todo grafico escreve texto com textContent, nunca innerHTML com dado: os
 * termos vem do que o aluno digitou.
 */

const Graficos = (function () {
  const NS = "http://www.w3.org/2000/svg";
  let dica = null;

  function numero(valor) {
    return Number(valor || 0).toLocaleString("pt-BR");
  }

  function svg(nome, atributos, pai) {
    const no = document.createElementNS(NS, nome);
    for (const chave of Object.keys(atributos || {})) no.setAttribute(chave, atributos[chave]);
    if (pai) pai.appendChild(no);
    return no;
  }

  function texto(x, y, conteudo, classe, ancora, pai) {
    const no = svg("text", { x, y, class: classe, "text-anchor": ancora || "start" }, pai);
    no.textContent = conteudo;
    return no;
  }

  /* ------------------------------------------------------------- dica */

  function obterDica() {
    if (!dica) {
      dica = document.createElement("div");
      dica.className = "dicaGrafico";
      dica.hidden = true;
      dica.setAttribute("aria-hidden", "true");
      document.body.appendChild(dica);
    }
    return dica;
  }

  /**
   * @param {MouseEvent} evento
   * @param {string} titulo
   * @param {{nome: string, valor: string, serie?: string}[]} itens
   */
  function mostrarDica(evento, titulo, itens) {
    const alvo = obterDica();
    alvo.innerHTML = "";
    const cab = document.createElement("b");
    cab.textContent = titulo;
    alvo.appendChild(cab);
    for (const item of itens) {
      const linha = document.createElement("div");
      linha.className = "item";
      if (item.serie) {
        const cor = document.createElement("span");
        cor.className = "marcaCor " + item.serie;
        linha.appendChild(cor);
      }
      const nome = document.createElement("span");
      nome.textContent = item.nome;
      const valor = document.createElement("span");
      valor.className = "v";
      valor.textContent = item.valor;
      linha.append(nome, valor);
      alvo.appendChild(linha);
    }
    alvo.hidden = false;

    /* a dica fica ao lado do ponteiro e nunca sai da tela */
    const largura = alvo.offsetWidth;
    const altura = alvo.offsetHeight;
    let x = evento.clientX + 14;
    let y = evento.clientY - altura - 10;
    if (x + largura > window.innerWidth - 8) x = evento.clientX - largura - 14;
    if (y < 8) y = evento.clientY + 16;
    alvo.style.left = Math.max(8, x) + "px";
    alvo.style.top = y + "px";
  }

  function esconderDica() {
    if (dica) dica.hidden = true;
  }

  /* ----------------------------------------------------------- escalas */

  /** Topo do eixo arredondado para um numero redondo, com as marcas. */
  function escala(maximo, marcas) {
    const alvo = Math.max(maximo, 1);
    const bruto = alvo / (marcas || 4);
    const potencia = Math.pow(10, Math.floor(Math.log10(bruto)));
    const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto) || bruto;
    const passoInteiro = Math.max(1, passo);
    const topo = Math.ceil(alvo / passoInteiro) * passoInteiro;
    const valores = [];
    for (let v = 0; v <= topo + 1e-9; v += passoInteiro) valores.push(v);
    return { topo, valores };
  }

  function larguraDe(alvo) {
    return Math.max(280, Math.floor(alvo.clientWidth || alvo.getBoundingClientRect().width || 600));
  }

  function legenda(alvo, series) {
    if (series.length < 2) return;
    const caixa = document.createElement("div");
    caixa.className = "legendaGrafico";
    for (const serie of series) {
      const item = document.createElement("span");
      const cor = document.createElement("span");
      cor.className = "marcaCor " + serie.classe;
      const nome = document.createElement("span");
      nome.textContent = serie.nome;
      item.append(cor, nome);
      caixa.appendChild(item);
    }
    alvo.appendChild(caixa);
  }

  /**
   * Tabela com os mesmos numeros do grafico, recolhida por padrao. E o que
   * deixa o dado legivel para leitor de tela e para quem quer o valor exato.
   */
  function tabela(alvo, cabecalho, linhas) {
    const detalhes = document.createElement("details");
    detalhes.className = "dadosGrafico";
    const resumo = document.createElement("summary");
    resumo.textContent = "Ver os números em tabela";
    detalhes.appendChild(resumo);

    const rolagem = document.createElement("div");
    rolagem.className = "rolagem";
    const tab = document.createElement("table");
    const thead = document.createElement("thead");
    const trCab = document.createElement("tr");
    cabecalho.forEach(function (titulo, i) {
      const th = document.createElement("th");
      th.textContent = titulo;
      if (i > 0) th.className = "num";
      trCab.appendChild(th);
    });
    thead.appendChild(trCab);
    const tbody = document.createElement("tbody");
    for (const linha of linhas) {
      const tr = document.createElement("tr");
      linha.forEach(function (celula, i) {
        const td = document.createElement("td");
        td.textContent = celula;
        if (i > 0) td.className = "num";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    tab.append(thead, tbody);
    rolagem.appendChild(tab);
    detalhes.appendChild(rolagem);
    alvo.appendChild(detalhes);
  }

  /* ------------------------------------------------------------ linhas */

  /**
   * Linhas ao longo do tempo, com guia vertical e dica ao passar o ponteiro.
   *
   * @param {HTMLElement} alvo
   * @param {{rotulos: string[], rotulosLongos?: string[], series: {nome: string, classe: string, valores: number[]}[], descricao: string}} opcoes
   */
  function linhas(alvo, opcoes) {
    alvo.innerHTML = "";
    const { rotulos, series } = opcoes;
    const longos = opcoes.rotulosLongos || rotulos;
    legenda(alvo, series);

    const largura = larguraDe(alvo);
    const altura = 240;
    /* no celular nao cabe o rotulo no fim da linha: a legenda identifica as
       series e o grafico ganha a largura toda */
    const estreito = largura < 480;
    const m = { topo: 12, dir: estreito ? 16 : 112, base: 28, esq: 40 };
    const larguraUtil = largura - m.esq - m.dir;
    const alturaUtil = altura - m.topo - m.base;
    const n = rotulos.length;

    const maximo = Math.max(0, ...series.flatMap((s) => s.valores));
    const { topo, valores } = escala(maximo);
    const x = (i) => m.esq + (n <= 1 ? larguraUtil / 2 : (i * larguraUtil) / (n - 1));
    const y = (v) => m.topo + alturaUtil - (v / topo) * alturaUtil;

    const raiz = svg("svg", {
      viewBox: `0 0 ${largura} ${altura}`,
      role: "img",
      "aria-label": opcoes.descricao,
    });

    for (const v of valores) {
      svg("line", { x1: m.esq, x2: m.esq + larguraUtil, y1: y(v), y2: y(v), class: v === 0 ? "eixoGrafico" : "gradeGrafico" }, raiz);
      texto(m.esq - 8, y(v) + 4, numero(v), "textoEixo", "end", raiz);
    }

    /* uma data a cada ~60px, no maximo 7, sempre com a primeira e a ultima */
    const cabem = Math.max(2, Math.min(7, Math.floor(larguraUtil / 60)));
    const saltos = Math.max(1, Math.ceil(n / cabem));
    const marcas = [];
    for (let i = 0; i < n; i += saltos) marcas.push(i);
    if (marcas[marcas.length - 1] !== n - 1) {
      /* a ultima data entra sempre; a vizinha sai se ficar colada nela */
      if (marcas.length > 1 && n - 1 - marcas[marcas.length - 1] < saltos / 2) marcas.pop();
      marcas.push(n - 1);
    }
    for (const i of marcas) texto(x(i), altura - 8, rotulos[i], "textoEixo", "middle", raiz);

    for (const serie of series) {
      const d = serie.valores.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1)).join(" ");
      if (n > 1) svg("path", { d, class: serie.classe.replace("s", "linhaS") }, raiz);
    }

    /* rotulo direto no fim de cada linha. Empilham de baixo para cima, para
       nunca descerem sobre as datas do eixo quando o ultimo dia vale zero */
    const fins = series
      .map((serie) => ({ serie, y: y(serie.valores[n - 1] || 0) - 4 }))
      .sort((a, b) => b.y - a.y);
    for (let i = 1; i < fins.length; i++) {
      if (fins[i - 1].y - fins[i].y < 15) fins[i].y = fins[i - 1].y - 15;
    }
    for (const fim of fins) {
      const valor = fim.serie.valores[n - 1] || 0;
      svg("circle", { cx: x(n - 1), cy: y(valor), r: 4, class: fim.serie.classe.replace("s", "pontoS") }, raiz);
      if (!estreito) {
        texto(x(n - 1) + 10, fim.y + 4, fim.serie.nome + ": " + numero(valor), "textoRotulo", "start", raiz);
      }
    }

    /* camada de interacao: guia vertical, pontos e dica no dia mais proximo */
    const guia = svg("line", { y1: m.topo, y2: m.topo + alturaUtil, class: "guiaGrafico", visibility: "hidden" }, raiz);
    const pontos = series.map((serie) =>
      svg("circle", { r: 4.5, class: serie.classe.replace("s", "pontoS"), visibility: "hidden" }, raiz)
    );
    const area = svg("rect", { x: m.esq - 6, y: m.topo, width: larguraUtil + 12, height: alturaUtil, class: "alvoGrafico" }, raiz);

    area.addEventListener("pointermove", function (evento) {
      const caixa = raiz.getBoundingClientRect();
      const px = ((evento.clientX - caixa.left) / caixa.width) * largura;
      const i = n <= 1 ? 0 : Math.min(n - 1, Math.max(0, Math.round(((px - m.esq) / larguraUtil) * (n - 1))));
      guia.setAttribute("x1", x(i));
      guia.setAttribute("x2", x(i));
      guia.setAttribute("visibility", "visible");
      series.forEach(function (serie, s) {
        pontos[s].setAttribute("cx", x(i));
        pontos[s].setAttribute("cy", y(serie.valores[i] || 0));
        pontos[s].setAttribute("visibility", "visible");
      });
      mostrarDica(
        evento,
        longos[i],
        series.map((serie) => ({ nome: serie.nome, valor: numero(serie.valores[i]), serie: serie.classe }))
      );
    });
    area.addEventListener("pointerleave", function () {
      guia.setAttribute("visibility", "hidden");
      for (const ponto of pontos) ponto.setAttribute("visibility", "hidden");
      esconderDica();
    });

    alvo.appendChild(raiz);
  }

  /* ----------------------------------------------------------- colunas */

  function caminhoColuna(x, y, w, h) {
    const r = Math.min(4, h, w / 2);
    if (h <= 0) return "";
    return (
      `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} ` +
      `H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
    );
  }

  /**
   * Colunas verticais para uma serie so, como hora do dia ou dia da semana.
   *
   * @param {HTMLElement} alvo
   * @param {{itens: {rotulo: string, rotuloLongo?: string, valor: number}[], nomeValor: string, cadaRotulo?: number, descricao: string}} opcoes
   */
  function colunas(alvo, opcoes) {
    alvo.innerHTML = "";
    const { itens } = opcoes;
    const largura = larguraDe(alvo);
    const altura = 200;
    const m = { topo: 10, dir: 8, base: 26, esq: 34 };
    const larguraUtil = largura - m.esq - m.dir;
    const alturaUtil = altura - m.topo - m.base;
    const faixa = larguraUtil / itens.length;
    const vao = Math.max(2, Math.min(8, faixa * 0.25));
    const { topo, valores } = escala(Math.max(0, ...itens.map((i) => i.valor)));
    const y = (v) => m.topo + alturaUtil - (v / topo) * alturaUtil;
    const cada = opcoes.cadaRotulo || 1;

    const raiz = svg("svg", { viewBox: `0 0 ${largura} ${altura}`, role: "img", "aria-label": opcoes.descricao });

    for (const v of valores) {
      svg("line", { x1: m.esq, x2: m.esq + larguraUtil, y1: y(v), y2: y(v), class: v === 0 ? "eixoGrafico" : "gradeGrafico" }, raiz);
      texto(m.esq - 8, y(v) + 4, numero(v), "textoEixo", "end", raiz);
    }

    itens.forEach(function (item, i) {
      const x0 = m.esq + i * faixa;
      const barra = svg("path", {
        d: caminhoColuna(x0 + vao / 2, y(item.valor), faixa - vao, y(0) - y(item.valor)),
        class: "barraS1",
      }, raiz);
      if (i % cada === 0) texto(x0 + faixa / 2, altura - 8, item.rotulo, "textoEixo", "middle", raiz);

      /* alvo da coluna inteira, bem maior que a barra, para acertar o ponteiro */
      const alvoColuna = svg("rect", { x: x0, y: m.topo, width: faixa, height: alturaUtil, class: "alvoGrafico" }, raiz);
      alvoColuna.addEventListener("pointermove", function (evento) {
        raiz.classList.add("focado");
        barra.classList.add("ativa");
        mostrarDica(evento, item.rotuloLongo || item.rotulo, [{ nome: opcoes.nomeValor, valor: numero(item.valor) }]);
      });
      alvoColuna.addEventListener("pointerleave", function () {
        raiz.classList.remove("focado");
        barra.classList.remove("ativa");
        esconderDica();
      });
    });

    alvo.appendChild(raiz);
  }

  /* ------------------------------------------------------------ barras */

  /**
   * Barras horizontais em HTML, para listas ordenadas de termos ou areas: o
   * rotulo longo quebra melhor em HTML do que em texto de SVG.
   *
   * @param {HTMLElement} alvo
   * @param {{itens: {rotulo: string, valor: number, detalhes?: {nome: string, valor: string}[]}[], classe: string, nomeValor: string, vazio: string}} opcoes
   */
  function barras(alvo, opcoes) {
    alvo.innerHTML = "";
    if (!opcoes.itens.length) {
      const vazio = document.createElement("p");
      vazio.className = "semDados";
      vazio.textContent = opcoes.vazio;
      alvo.appendChild(vazio);
      return;
    }
    const maximo = Math.max(1, ...opcoes.itens.map((i) => i.valor));
    const lista = document.createElement("ol");
    lista.className = "listaBarras";

    for (const item of opcoes.itens) {
      const li = document.createElement("li");
      li.className = "linhaBarra";

      const rot = document.createElement("span");
      rot.className = "rot";
      rot.textContent = item.rotulo;

      const trilho = document.createElement("span");
      trilho.className = "trilho";
      const preenche = document.createElement("span");
      preenche.className = "preenche " + opcoes.classe;
      preenche.style.display = "block";
      preenche.style.width = ((item.valor / maximo) * 100).toFixed(1) + "%";
      trilho.appendChild(preenche);

      const val = document.createElement("span");
      val.className = "val";
      val.textContent = numero(item.valor);

      li.append(rot, trilho, val);
      li.addEventListener("pointermove", function (evento) {
        mostrarDica(
          evento,
          item.rotulo,
          [{ nome: opcoes.nomeValor, valor: numero(item.valor), serie: opcoes.classe }].concat(item.detalhes || [])
        );
      });
      li.addEventListener("pointerleave", esconderDica);
      lista.appendChild(li);
    }
    alvo.appendChild(lista);
  }

  return { linhas, colunas, barras, tabela, numero };
})();
