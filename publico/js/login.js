"use strict";

/**
 * Entrar e criar conta.
 *
 * O erro do login e sempre o mesmo, venha de senha errada ou de e-mail que nao
 * existe. Distinguir os dois na tela entregaria a lista de quem tem conta.
 */

(function () {
  const formEntrar = document.getElementById("formEntrar");
  const formCadastro = document.getElementById("formCadastro");
  const recadoEntrar = document.getElementById("recadoEntrar");
  const recadoCadastro = document.getElementById("recadoCadastro");

  function mostrar(elemento, texto, ruim) {
    elemento.textContent = texto;
    elemento.classList.toggle("ruim", Boolean(ruim));
  }

  function limparErros(prefixo, campos) {
    for (const campo of campos) {
      const span = document.getElementById("erro" + prefixo + campo);
      if (span) span.textContent = "";
      const entrada = document.getElementById("cad" + campo);
      if (entrada) entrada.removeAttribute("aria-invalid");
    }
  }

  async function enviar(url, corpo) {
    const resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(corpo),
    });
    const dados = await resposta.json().catch(() => ({}));
    return { ok: resposta.ok, status: resposta.status, dados };
  }

  /* mascara ao digitar: o campo aceita so digitos e vai formatando, para o
     aluno enxergar o CPF do jeito que esta acostumado */
  const campoCpf = document.getElementById("cadCpf");
  if (campoCpf) {
    campoCpf.addEventListener("input", function () {
      const n = campoCpf.value.replace(/\D/g, "").slice(0, 11);
      let saida = n;
      if (n.length > 9) saida = n.slice(0, 3) + "." + n.slice(3, 6) + "." + n.slice(6, 9) + "-" + n.slice(9);
      else if (n.length > 6) saida = n.slice(0, 3) + "." + n.slice(3, 6) + "." + n.slice(6);
      else if (n.length > 3) saida = n.slice(0, 3) + "." + n.slice(3);
      campoCpf.value = saida;
    });
  }

  /* a lista de cursos vem do banco: a mesma que filtra o acervo */
  fetch("/api/cursos", { headers: { Accept: "application/json" } })
    .then((r) => r.json())
    .then(function (dados) {
      const lista = document.getElementById("listaCursos");
      if (!lista || !dados.itens) return;
      for (const curso of dados.itens) {
        const opcao = document.createElement("option");
        opcao.value = curso.nome;
        lista.appendChild(opcao);
      }
    })
    .catch(function () { /* o campo continua aceitando texto livre */ });

  formEntrar.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    const botao = formEntrar.querySelector("button");
    botao.disabled = true;
    mostrar(recadoEntrar, "Entrando…");

    const resultado = await enviar("/api/auth/login", {
      email: document.getElementById("entrarEmail").value,
      senha: document.getElementById("entrarSenha").value,
    });

    botao.disabled = false;

    if (!resultado.ok) {
      mostrar(recadoEntrar, resultado.dados.erro || "Não foi possível entrar.", true);
      return;
    }

    mostrar(recadoEntrar, "Pronto. Levando você para o catálogo…");
    const perfil = resultado.dados.usuario.perfil;
    window.location.href = perfil === "aluno" ? "index.html" : "admin.html";
  });

  formCadastro.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    limparErros("", ["Nome", "Email", "Matricula", "Cpf", "Curso", "Telefone", "Senha"]);

    const botao = formCadastro.querySelector("button");
    botao.disabled = true;
    mostrar(recadoCadastro, "Criando a sua conta…");

    const resultado = await enviar("/api/auth/registrar", {
      nome: document.getElementById("cadNome").value,
      email: document.getElementById("cadEmail").value,
      matricula: document.getElementById("cadMatricula").value,
      cpf: document.getElementById("cadCpf").value,
      curso: document.getElementById("cadCurso").value,
      telefone: document.getElementById("cadTelefone").value,
      senha: document.getElementById("cadSenha").value,
    });

    botao.disabled = false;

    if (!resultado.ok) {
      if (resultado.dados.campos) {
        const mapa = {
          nome: "Nome", email: "Email", matricula: "Matricula",
          cpf: "Cpf", curso: "Curso", telefone: "Telefone", senha: "Senha",
        };
        for (const chave of Object.keys(resultado.dados.campos)) {
          const sufixo = mapa[chave];
          const span = document.getElementById("erro" + sufixo);
          if (span) span.textContent = resultado.dados.campos[chave];
          const entrada = document.getElementById("cad" + sufixo);
          if (entrada) entrada.setAttribute("aria-invalid", "true");
        }
      }
      mostrar(recadoCadastro, resultado.dados.erro || "Não foi possível criar a conta.", true);
      return;
    }

    mostrar(recadoCadastro, "Conta criada. Levando você para o catálogo…");
    window.location.href = "index.html";
  });
})();
