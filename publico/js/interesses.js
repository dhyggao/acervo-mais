"use strict";

/**
 * Lista de interesse do aluno.
 */

(function () {
  const elLista = document.getElementById("lista");
  const elVazio = document.getElementById("vazio");

  function numero(valor) {
    return Number(valor).toLocaleString("pt-BR");
  }

  function nomeBonito(area) {
    if (!area) return "Sem área";
    return area.charAt(0) + area.slice(1).toLowerCase();
  }

  function pill(texto, classe) {
    const i = document.createElement("i");
    if (classe) i.className = classe;
    i.textContent = texto;
    return i;
  }

  function montar(item) {
    const li = document.createElement("li");
    li.className = "ficha";
    li.style.borderLeftColor = item.area_cor || "#2E3BE0";

    li.appendChild(Capa.montar({
      titulo: item.titulo,
      autor: item.autor,
      area_cor: item.area_cor,
      cod_publicacao: item.cod_publicacao,
    }));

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
    meta.appendChild(pill(total + (total === 1 ? " exemplar" : " exemplares"), "qtd"));
    if (item.ano) meta.appendChild(pill(item.ano));
    meta.appendChild(pill(nomeBonito(item.area), "marcaArea"));
    meta.appendChild(pill("cód. " + item.cod_publicacao));
    corpo.appendChild(meta);

    const acoes = document.createElement("div");
    acoes.className = "acoes";

    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "btExport";
    remover.textContent = "Remover da lista";
    remover.onclick = async function () {
      remover.disabled = true;
      const resposta = await fetch("/api/interesses/" + item.id, { method: "DELETE" });
      if (resposta.ok) {
        li.remove();
        if (!elLista.childElementCount) elVazio.hidden = false;
        if (typeof Acesso !== "undefined") Acesso.anunciar("Publicação removida da lista.");
      } else {
        remover.disabled = false;
      }
    };
    acoes.appendChild(remover);
    corpo.appendChild(acoes);

    li.appendChild(corpo);
    return li;
  }

  async function carregar() {
    const resposta = await fetch("/api/interesses", { headers: { Accept: "application/json" } });

    if (resposta.status === 401) {
      elLista.innerHTML =
        '<li class="vazio"><p class="principal">Entre na sua conta para ver a sua lista.</p>' +
        '<p><a href="login.html">Ir para a tela de entrada</a></p></li>';
      return;
    }

    const dados = await resposta.json().catch(() => ({ itens: [] }));
    if (!resposta.ok) {
      elLista.innerHTML =
        '<li class="vazio"><p class="principal">Não foi possível carregar a lista.</p><p>' +
        (dados.erro || "") + "</p></li>";
      return;
    }

    if (!dados.itens.length) {
      elVazio.hidden = false;
      return;
    }

    const fragmento = document.createDocumentFragment();
    for (const item of dados.itens) fragmento.appendChild(montar(item));
    elLista.appendChild(fragmento);
  }

  carregar();
})();
