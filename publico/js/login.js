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
  const botaoEntrar = document.getElementById("btEntrar");

  /* ------------------------------------------------------ abas do cartao */
  const ABAS = [
    { aba: "abaEntrar", painel: "painelEntrar" },
    { aba: "abaCriar", painel: "painelCriar" },
  ];

  function trocarAba(indice, focar) {
    ABAS.forEach(function (par, i) {
      const aba = document.getElementById(par.aba);
      const painel = document.getElementById(par.painel);
      const ativa = i === indice;
      aba.setAttribute("aria-selected", String(ativa));
      aba.tabIndex = ativa ? 0 : -1;
      painel.hidden = !ativa;
      if (ativa && focar) aba.focus();
    });
  }

  ABAS.forEach(function (par, i) {
    const aba = document.getElementById(par.aba);
    aba.addEventListener("click", function () { trocarAba(i, false); });
    aba.addEventListener("keydown", function (evento) {
      if (evento.key === "ArrowRight" || evento.key === "ArrowLeft") {
        evento.preventDefault();
        trocarAba((i + 1) % ABAS.length, true);
      }
    });
  });

  /* quem chega por ?criar abre direto no cadastro: e o link que o catalogo usa */
  const parametros = new URLSearchParams(location.search);
  if (parametros.has("criar")) trocarAba(1, false);

  /* ------------------------------------------------- mostrar a senha */
  const campoSenha = document.getElementById("entrarSenha");
  const botaoOlho = document.getElementById("btOlho");
  if (botaoOlho) {
    botaoOlho.addEventListener("click", function () {
      const mostrando = campoSenha.type === "text";
      campoSenha.type = mostrando ? "password" : "text";
      botaoOlho.setAttribute("aria-pressed", String(!mostrando));
      const rotulo = mostrando ? "Mostrar a senha" : "Ocultar a senha";
      botaoOlho.setAttribute("aria-label", rotulo);
      botaoOlho.title = rotulo;
      campoSenha.focus();
    });
  }

  /* ------------------------------------------------- ajuda de acesso
     Nao ha redefinicao automatica de senha neste sistema, entao a tela diz o
     caminho que existe de verdade: o balcao da biblioteca. */
  const dialogo = document.getElementById("ajudaAcesso");
  const ajudaTitulo = document.getElementById("ajudaTitulo");
  const ajudaTexto = document.getElementById("ajudaTexto");

  const AJUDAS = {
    senha: {
      titulo: "Esqueceu a senha?",
      texto:
        "<p>O Acervo+ não envia e-mail de recuperação. Para voltar a entrar, procure o " +
        "balcão da biblioteca com um documento com foto: um bibliotecário redefine a " +
        "sua senha na hora, pelo painel de gestão. Depois de entrar com a senha " +
        "provisória, use <b>Trocar senha</b>, no topo da página, para escolher a sua.</p>" +
        "<p>Se você ainda não tem conta neste sistema, use a aba <b>Criar conta</b>.</p>",
    },
    suporte: {
      titulo: "Problemas para acessar",
      texto:
        "<p>O suporte deste sistema é a própria biblioteca do CIESA. Procure o balcão, " +
        "ou fale com a coordenação do seu curso, informando o seu RA e o que aconteceu " +
        "na tela.</p>" +
        "<p>Para apenas pesquisar o acervo, você não precisa de conta: " +
        '<a href="index.html">consultar o acervo sem entrar</a>.</p>',
    },
  };

  function abrirAjuda(tipo) {
    const ajuda = AJUDAS[tipo];
    ajudaTitulo.textContent = ajuda.titulo;
    ajudaTexto.innerHTML = ajuda.texto;
    if (typeof dialogo.showModal === "function") dialogo.showModal();
    else dialogo.setAttribute("open", "");
  }

  const botaoEsqueci = document.getElementById("btEsqueci");
  const botaoSuporte = document.getElementById("btSuporte");
  const botaoFechar = document.getElementById("btFecharAjuda");
  if (botaoEsqueci) botaoEsqueci.addEventListener("click", function () { abrirAjuda("senha"); });
  if (botaoSuporte) botaoSuporte.addEventListener("click", function () { abrirAjuda("suporte"); });
  if (botaoFechar) {
    botaoFechar.addEventListener("click", function () {
      if (typeof dialogo.close === "function") dialogo.close();
      else dialogo.removeAttribute("open");
    });
  }

  /* ------------------------------------------- para onde ir depois de entrar
     A guarda de sessao manda o endereco da pagina que exigiu login. So volta
     para caminho interno: um endereco de fora viraria desvio aberto. */
  function destinoPedido() {
    const pedido = parametros.get("destino") || "";
    return /^[A-Za-z0-9._~-]+\.html(\?[^#]*)?(#.*)?$/.test(pedido) ? pedido : "";
  }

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
    const rotuloOriginal = botaoEntrar.textContent;
    botaoEntrar.disabled = true;
    botaoEntrar.innerHTML = '<span class="girando" aria-hidden="true"></span>Entrando…';
    mostrar(recadoEntrar, "");

    const resultado = await enviar("/api/auth/login", {
      identificador: document.getElementById("entrarIdentificador").value,
      senha: document.getElementById("entrarSenha").value,
    });

    if (!resultado.ok) {
      botaoEntrar.disabled = false;
      botaoEntrar.textContent = rotuloOriginal;
      mostrar(recadoEntrar, resultado.dados.erro || "Não foi possível entrar.", true);
      document.getElementById("entrarSenha").focus();
      return;
    }

    mostrar(recadoEntrar, "Pronto. Levando você para o sistema…");
    const perfil = resultado.dados.usuario.perfil;
    const destino = destinoPedido();
    window.location.href = destino || (perfil === "aluno" ? "index.html" : "admin.html");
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
    window.location.href = destinoPedido() || "index.html";
  });
})();
