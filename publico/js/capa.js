"use strict";

/**
 * Capas das publicacoes (RN10).
 *
 * A ficha procura publico/capas/<cod_publicacao>.jpg. Nao existindo o arquivo,
 * desenha uma capa em SVG com o titulo, o sobrenome do autor e a cor da area.
 * Nenhuma ficha aparece sem capa.
 */

const Capa = (function () {
  function escapar(texto) {
    return String(texto).replace(/[&<>"]/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])
    );
  }

  /* quebra o titulo em linhas curtas para caber na capa */
  function quebrar(texto, largura, maxLinhas) {
    const palavras = String(texto).split(/\s+/);
    const linhas = [];
    let atual = "";
    for (const palavra of palavras) {
      if ((atual + " " + palavra).trim().length <= largura) {
        atual = (atual + " " + palavra).trim();
      } else {
        if (atual) linhas.push(atual);
        atual = palavra;
      }
    }
    if (atual) linhas.push(atual);
    if (linhas.length > maxLinhas) {
      const corte = linhas.slice(0, maxLinhas);
      corte[maxLinhas - 1] = corte[maxLinhas - 1].slice(0, largura - 1) + "…";
      return corte;
    }
    return linhas;
  }

  function gerar(item) {
    const cor = item.area_cor || "#2E3BE0";
    const linhas = quebrar(item.titulo || "", 13, 5);
    const sobrenome = String(item.autor || "").split(",")[0];

    const textos = linhas
      .map(
        (linha, i) =>
          `<text x="10" y="${32 + i * 10.5}" fill="#FFFFFF" ` +
          `font-family="Georgia,serif" font-size="8">${escapar(linha)}</text>`
      )
      .join("");

    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 188">' +
      `<rect width="128" height="188" fill="${escapar(cor)}"/>` +
      '<rect width="7" height="188" fill="rgba(0,0,0,.28)"/>' +
      '<rect x="10" y="16" width="30" height="3" rx="1.5" fill="#39B54A"/>' +
      textos +
      '<text x="10" y="170" fill="rgba(255,255,255,.75)" ' +
      `font-family="Helvetica,Arial,sans-serif" font-size="7">${escapar(sobrenome)}</text>` +
      "</svg>";

    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  /* codigos que tem foto em publico/capas, perguntados uma vez por pagina.
     Se a consulta falhar, todas ficam com a capa gerada. */
  const comFoto = fetch("/api/capas")
    .then((r) => (r.ok ? r.json() : []))
    .then((codigos) => new Set(codigos.map(String)))
    .catch(() => new Set());

  /**
   * Devolve o <img> pronto. Nasce com a capa gerada e troca pela foto so
   * quando ela existe, sem pedir ao servidor arquivo que nao esta la.
   */
  function montar(item) {
    const img = document.createElement("img");
    img.className = "capa";
    img.loading = "lazy";
    img.alt = "Capa de " + (item.titulo || "publicação sem título");
    const reserva = gerar(item);
    img.src = reserva;
    comFoto.then((codigos) => {
      if (!codigos.has(String(item.cod_publicacao))) return;
      img.onerror = function () {
        img.onerror = null;
        img.src = reserva;
      };
      img.src = "capas/" + encodeURIComponent(item.cod_publicacao) + ".jpg";
    });
    return img;
  }

  return { montar, gerar };
})();
