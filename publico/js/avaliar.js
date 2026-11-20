"use strict";

/**
 * Formulario de avaliacao do Acervo+. Anonimo: envia so as respostas e o
 * vinculo com o CIESA.
 */

(function () {
  const form = document.getElementById("formAvaliacao");
  const recado = document.getElementById("recado");
  const botao = document.getElementById("btEnviar");
  const campoCurso = document.getElementById("campoCurso");

  const OBRIGATORIAS = {
    vinculo: "o seu vínculo com o CIESA",
    encontrou_sem_ajuda: "a pergunta 1",
    busca_facilitou: "a pergunta 2",
    celular: "a pergunta 3",
    reserva_clara: "a pergunta 4",
    consultaria: "a pergunta 5",
    nota: "a pergunta 6",
  };

  /* curso so faz sentido para quem estuda ou estudou no CIESA */
  form.addEventListener("change", function (evento) {
    if (evento.target.name !== "vinculo") return;
    campoCurso.hidden = !["aluno", "ex_aluno"].includes(evento.target.value);
  });

  form.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    recado.classList.remove("ruim");
    const dados = Object.fromEntries(new FormData(form));

    const faltando = Object.keys(OBRIGATORIAS).find((campo) => !dados[campo]);
    if (faltando) {
      recado.classList.add("ruim");
      recado.textContent = "Falta responder " + OBRIGATORIAS[faltando] + ".";
      const primeiro = form.querySelector('[name="' + faltando + '"]');
      if (primeiro) primeiro.focus();
      return;
    }

    botao.disabled = true;
    recado.textContent = "Enviando...";
    try {
      const resposta = await fetch("/api/avaliacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      if (!resposta.ok) {
        const corpo = await resposta.json().catch(() => ({}));
        throw new Error(corpo.erro || "Não foi possível enviar agora. Tente de novo.");
      }
      document.getElementById("blocoFormulario").hidden = true;
      const obrigado = document.getElementById("blocoObrigado");
      obrigado.hidden = false;
      obrigado.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (erro) {
      recado.classList.add("ruim");
      recado.textContent = erro.message;
      botao.disabled = false;
    }
  });
})();
