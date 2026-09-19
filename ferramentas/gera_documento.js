"use strict";

/**
 * Gera a documentacao do projeto Acervo+ em .docx, com capa, folha de rosto,
 * sumario e as telas reais do sistema.
 */

const fs = require("node:fs");
const path = require("node:path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, PageBreak,
  TableOfContents, PageNumber, Footer, LevelFormat, convertInchesToTwip,
} = require("docx");

const RAIZ = path.join(__dirname, "..");
const TELAS = path.join(RAIZ, "documentos", "telas");
const LOGO = path.join(RAIZ, "publico", "img", "ciesa.png");
const SAIDA = path.join(RAIZ, "documentos", "Acervo-Mais-Documentacao.docx");

const NAVY = "172B5F";
const AZUL = "2E3BE0";
const CINZA = "5B6579";
const LINHA = "E3E7F2";

/* largura util da pagina A4 com margens de 1 polegada, em pixels a 96 dpi */
const LARGURA_IMAGEM = 600;

/** Le largura e altura de um PNG direto do cabecalho IHDR. */
function dimensoesPng(arquivo) {
  const buf = fs.readFileSync(arquivo);
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
}

function imagem(nomeArquivo, legenda, larguraMax = LARGURA_IMAGEM) {
  const caminho = path.join(TELAS, nomeArquivo);
  if (!fs.existsSync(caminho)) return [];
  const { largura, altura } = dimensoesPng(caminho);
  const w = Math.min(larguraMax, largura);
  const h = Math.round((altura / largura) * w);

  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 60 },
      children: [
        new ImageRun({
          type: "png",
          data: fs.readFileSync(caminho),
          transformation: { width: w, height: h },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({ text: legenda, italics: true, size: 18, color: CINZA }),
      ],
    }),
  ];
}

function p(texto, opcoes = {}) {
  return new Paragraph({
    spacing: { after: opcoes.after ?? 140, line: 300 },
    alignment: opcoes.alinhamento ?? AlignmentType.JUSTIFIED,
    children: [new TextRun({ text: texto, size: opcoes.tamanho ?? 22 })],
  });
}

function h1(texto) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 160 },
    children: [new TextRun({ text: texto, bold: true, size: 30, color: NAVY })],
  });
}

function h2(texto) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text: texto, bold: true, size: 25, color: AZUL })],
  });
}

function item(texto) {
  return new Paragraph({
    numbering: { reference: "marcadores", level: 0 },
    spacing: { after: 90, line: 290 },
    children: [new TextRun({ text: texto, size: 22 })],
  });
}

function celula(texto, { negrito = false, fundo = null, largura } = {}) {
  return new TableCell({
    width: { size: largura, type: WidthType.DXA },
    shading: fundo ? { type: ShadingType.CLEAR, fill: fundo, color: "auto" } : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [new TextRun({ text: texto, bold: negrito, size: 20, color: negrito ? NAVY : "101828" })],
      }),
    ],
  });
}

function tabela(cabecalho, linhas, colunas) {
  const total = colunas.reduce((s, c) => s + c, 0);
  return new Table({
    columnWidths: colunas,
    width: { size: total, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: LINHA },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: LINHA },
      left: { style: BorderStyle.SINGLE, size: 2, color: LINHA },
      right: { style: BorderStyle.SINGLE, size: 2, color: LINHA },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: LINHA },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: LINHA },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: cabecalho.map((t, i) => celula(t, { negrito: true, fundo: "EEF1FF", largura: colunas[i] })),
      }),
      ...linhas.map((linha) =>
        new TableRow({ children: linha.map((t, i) => celula(String(t), { largura: colunas[i] })) })
      ),
    ],
  });
}

/* ====================================================================== */

const logo = fs.readFileSync(LOGO);
const dimLogo = dimensoesPng(LOGO);
const logoLargura = 150;
const logoAltura = Math.round((dimLogo.altura / dimLogo.largura) * logoLargura);

const capa = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400, after: 200 },
    children: [new ImageRun({ type: "png", data: logo, transformation: { width: logoLargura, height: logoAltura } })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: "CENTRO UNIVERSITÁRIO DE ENSINO SUPERIOR DO AMAZONAS", bold: true, size: 22, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1600 },
    children: [new TextRun({ text: "CURSO DE ANÁLISE E DESENVOLVIMENTO DE SISTEMAS", size: 20, color: CINZA })] }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: "ACERVO+", bold: true, size: 72, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: AZUL, space: 8 } },
    children: [new TextRun({ text: " ", size: 10 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 2400 },
    children: [new TextRun({ text: "Sistema de consulta ao acervo físico da biblioteca", size: 26, color: CINZA })] }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 },
    children: [new TextRun({ text: "Projeto Integrador e Prática Extensionista", size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Manaus, Amazonas — 2026", size: 22 })] }),
  new Paragraph({ children: [new PageBreak()] }),
];

const folhaRosto = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 60 },
    children: [new TextRun({ text: "CENTRO UNIVERSITÁRIO DE ENSINO SUPERIOR DO AMAZONAS", bold: true, size: 21, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1200 },
    children: [new TextRun({ text: "ANÁLISE E DESENVOLVIMENTO DE SISTEMAS", size: 20, color: CINZA })] }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 },
    children: [new TextRun({ text: "ACERVO+", bold: true, size: 44, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1200 },
    children: [new TextRun({ text: "Sistema web de consulta ao acervo físico da Biblioteca CIESA", size: 24 })] }),

  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 },
    children: [new TextRun({ text: "Equipe", bold: true, size: 22, color: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
    children: [new TextRun({ text: "Aryane Vivian Nascimento Gomes", size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 },
    children: [new TextRun({ text: "José Lima da Mota Neto", size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1000 },
    children: [new TextRun({ text: "Rodrigo Miranda Braga", size: 22 })] }),

  new Paragraph({ alignment: AlignmentType.JUSTIFIED, indent: { left: convertInchesToTwip(2.4) },
    spacing: { after: 1400, line: 280 },
    children: [new TextRun({
      text: "Documentação técnica do sistema desenvolvido no Projeto Integrador e na " +
            "Prática Extensionista do curso de Análise e Desenvolvimento de Sistemas, " +
            "a partir de pesquisa com a comunidade realizada junto à bibliotecária " +
            "Mara Bacury, do Centro Universitário de Ensino Superior do Amazonas.",
      size: 20 })] }),

  new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "Manaus, Amazonas", size: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "2026", size: 22 })] }),
  new Paragraph({ children: [new PageBreak()] }),
];

const sumario = [
  h1("Sumário"),
  new TableOfContents("Sumário", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({ children: [new PageBreak()] }),
];

const corpo = [
  h1("1. Introdução"),
  p("O Acervo+ é um sistema web de consulta ao acervo físico da biblioteca do Centro " +
    "Universitário de Ensino Superior do Amazonas. Ele reúne, em uma única base pesquisável, " +
    "as publicações registradas nos relatórios emitidos pela própria biblioteca, e oferece à " +
    "equipe da biblioteca relatórios sobre o que os alunos procuram."),
  p("O sistema não substitui a plataforma Minha Biblioteca, que é o acervo digital contratado " +
    "pela instituição. O Acervo+ cobre o acervo físico, que é outro conjunto de obras e tem " +
    "outro problema de acesso: o aluno não consegue saber, antes de subir até a biblioteca, " +
    "se o livro que procura existe na estante."),
  p("Os números atuais da base são os seguintes."),
  tabela(
    ["Indicador", "Valor"],
    [
      ["Publicações (títulos)", "3.815"],
      ["Exemplares (tombos distintos)", "12.240"],
      ["Áreas do conhecimento", "32"],
      ["Relatórios em PDF processados", "33"],
      ["Cursos mapeados", "13"],
      ["Emissão dos relatórios", "25/07/2025 a 02/03/2026"],
    ],
    [5400, 3600]
  ),

  h1("2. O problema"),
  p("O levantamento foi feito por meio de entrevista com a bibliotecária Mara Bacury, " +
    "registrada no Formulário de Pesquisa com a Comunidade. O principal desafio relatado foi a " +
    "defasagem do acervo, especialmente a necessidade de atualização e adequação dos livros às " +
    "bibliografias dos cursos."),
  p("A maior dificuldade apontada foi identificar de forma precisa quais livros e conteúdos são " +
    "mais necessários aos alunos, porque a procura pelo acervo é espontânea e nem sempre há " +
    "retorno sistemático dos usuários. Nas palavras dela, sem uma ferramenta digital de " +
    "interação fica mais difícil envolver os alunos nesse processo e transformar suas sugestões " +
    "em informação útil para a atualização do acervo."),
  p("Dessa entrevista saíram quatro funcionalidades consideradas essenciais: busca inteligente " +
    "e reserva; indicação e participação dos alunos; notificações e acessibilidade; e painel de " +
    "gestão com relatórios."),

  h1("3. Arquitetura e tecnologias"),
  p("O sistema segue arquitetura de três camadas: o navegador exibe as telas, o servidor Node.js " +
    "responde à API e o banco de dados guarda o acervo e os registros de uso. O navegador nunca " +
    "fala diretamente com o banco, o que evita expor credenciais no código da página."),
  tabela(
    ["Camada", "Tecnologia"],
    [
      ["Banco de dados", "MySQL 8 ou MariaDB 10.5+, charset utf8mb4"],
      ["Servidor", "Node.js com Express 4"],
      ["Acesso a dados", "mysql2/promise, sempre com consultas parametrizadas"],
      ["Interface", "HTML, CSS e JavaScript puro, sem framework e sem build"],
      ["Sessão e senha", "express-session com store em MySQL, bcrypt custo 12"],
      ["Leitura de PDF", "pdf-parse com renderização própria por coordenadas"],
      ["QR Code", "biblioteca qrcode, gerando SVG no servidor"],
      ["Testes", "node:test nativo"],
    ],
    [3000, 6000]
  ),

  h1("4. Origem e tratamento dos dados"),
  p("Os dados vêm de 33 relatórios em PDF intitulados LISTA DE PUBLICAÇÕES POR GRUPO, emitidos " +
    "pela própria biblioteca, um por área do conhecimento. Nenhum dado foi inventado ou " +
    "completado por estimativa."),
  p("A extração precisou tratar defeitos reais da fonte. Os principais foram estes."),
  item("Linhas de exemplar repetidas: somados os 33 arquivos, há 15.405 linhas para 12.418 tombos distintos. A contagem correta é sempre a de tombos distintos."),
  item("Campos partidos por quebra de página, com o marcador {0:#} no meio do registro."),
  item("Títulos ocupando duas linhas, sem rótulo na segunda."),
  item("Ano não numérico, como (S.D), [s.d] e [S. d.], armazenado como texto."),
  item("Sujeira de digitação preservada de propósito, como CONVITE ÁFILOSOFIA e MAX, KARL no lugar de Karl Marx: o dado original permanece intacto e a busca resolve ignorando acento e maiúscula."),
  item("Quatro publicações sem nenhum exemplar, importadas com o defeito anotado em vez de descartadas em silêncio."),
  p("A importação é idempotente: carregar a mesma área duas vezes deixa o banco no mesmo estado. " +
    "Isso foi verificado processando os 33 arquivos duas vezes seguidas, com as publicações " +
    "paradas em 3.815 e os exemplares em 12.240."),

  new Paragraph({ children: [new PageBreak()] }),
  h1("5. Funcionalidades"),

  h2("5.1 Página inicial: diretório de áreas"),
  p("A porta de entrada apresenta os números do acervo, uma busca direta para quem já sabe o " +
    "título e a grade das 32 áreas do conhecimento. Cada card traz a faixa colorida da área, a " +
    "contagem de títulos e exemplares, e o QR Code próprio com botão de baixar."),
  ...imagem("01-inicio.png", "Figura 1 — Página inicial com o diretório de áreas e os QR Codes."),

  h2("5.2 Catálogo e busca"),
  p("A busca é insensível a acento e maiúscula, atravessa título e autoria ao mesmo tempo e " +
    "trata vários termos como E lógico. Um termo composto apenas de dígitos é testado também " +
    "contra o número de tombo e o código da publicação."),
  ...imagem("03-busca.png", "Figura 2 — Resultado da busca por “chaui”, encontrando inclusive o registro com erro de digitação na fonte."),

  h2("5.3 Filtros por curso e por área"),
  p("O aluno de Análise e Desenvolvimento de Sistemas não sabe se o livro está em Informática, " +
    "Matemática ou Estatística. O filtro por curso reúne essas áreas em um recorte só. Curso e " +
    "área são filtros concorrentes: escolher um solta o outro, para não produzir lista vazia sem " +
    "explicação."),
  p("O agrupamento de áreas por curso vive em tabela no banco, e não em código, porque é " +
    "provisório: a bibliografia real de cada curso vem das coordenações e não existe nos " +
    "relatórios do acervo."),
  tabela(
    ["Curso", "Áreas", "Títulos"],
    [
      ["Ciências Contábeis", "6", "1.768"],
      ["Serviço Social", "5", "1.435"],
      ["Direito", "5", "1.323"],
      ["Psicologia", "7", "1.173"],
      ["Pedagogia e Educação", "6", "1.065"],
      ["Análise e Desenvolvimento de Sistemas", "6", "686"],
    ],
    [5000, 1800, 2200]
  ),
  ...imagem("04-area.png", "Figura 3 — Catálogo filtrado pela área de Gastronomia."),

  h2("5.4 Reserva com protocolo"),
  p("O aluno reserva pela ficha e recebe um protocolo no formato R260919-001, que apresenta no " +
    "balcão. O número é único no banco, e essa restrição é o que impede que dois pedidos " +
    "simultâneos recebam o mesmo. A mesma obra não pode ser reservada duas vezes pela mesma " +
    "pessoa enquanto a primeira estiver em aberto."),
  p("A reserva não promete disponibilidade. Os relatórios não trazem situação de empréstimo, " +
    "então o sistema registra a intenção e entrega um número para o atendimento resolver."),
  ...imagem("09-gestao-fila.png", "Figura 4 — Fila de retirada no painel da biblioteca, com CPF mascarado."),

  h2("5.5 Cadastro e controle de acesso"),
  p("O cadastro pede nome, e-mail, matrícula, CPF, curso e telefone. O CPF é validado pelos dois " +
    "dígitos verificadores, e não apenas pela quantidade de números: sem isso, um erro de " +
    "digitação criaria um segundo cadastro para a mesma pessoa e quebraria a fila do balcão. " +
    "CPF e matrícula são únicos."),
  p("Consultar o acervo não exige login. A busca aberta é o que alimenta o relatório de demanda " +
    "não atendida, que é justamente o problema relatado na entrevista."),
  tabela(
    ["Perfil", "Pode"],
    [
      ["Visitante", "Consultar o acervo"],
      ["Aluno", "Consultar, marcar interesse e reservar"],
      ["Bibliotecário", "Importar listas, ver relatórios, fila e alunos"],
      ["Administrador", "Tudo, mais ativar e desativar contas"],
    ],
    [2600, 6400]
  ),
  ...imagem("05-login.png", "Figura 5 — Tela de entrada e criação de conta, com a consulta sem login em mesmo destaque."),

  h2("5.6 Acessibilidade e temas"),
  p("A barra de acessibilidade permite ajustar o tamanho do texto e escolher entre oito temas de " +
    "cor, incluindo escuro, noturno, âmbar, sépia e alto contraste. A escolha vale para todas as " +
    "telas e é lembrada pelo navegador. Há ainda atalho para o conteúdo, navegação por teclado e " +
    "anúncios para leitores de tela, com alvos de toque dimensionados conforme a WCAG 2.2."),
  ...imagem("06-tema-escuro.png", "Figura 6 — Sistema no tema escuro."),

  new Paragraph({ children: [new PageBreak()] }),
  h2("5.7 Gestão da biblioteca"),
  p("A área de gestão é organizada em seções, cada uma carregando os próprios dados quando é " +
    "aberta. O acesso é bloqueado no servidor, e não apenas escondido na tela."),
  ...imagem("07-gestao-painel.png", "Figura 7 — Painel com os indicadores do acervo e do uso do catálogo."),
  ...imagem("08-gestao-acervo.png", "Figura 8 — Gerenciar acervo, com busca, filtro por área e paginação."),
  ...imagem("12-gestao-relatorios.png", "Figura 9 — Relatórios: demanda não atendida, termos mais pesquisados e interesses."),
  p("O relatório de demanda não atendida lista os termos que os alunos pesquisaram e o acervo " +
    "não respondeu. É a distância entre o que se procura e o que existe na estante, e é a " +
    "informação que a biblioteca pediu para orientar aquisições. Todos os relatórios são " +
    "agregados: nenhuma linha identifica um aluno específico."),
  ...imagem("11-gestao-importacao.png", "Figura 10 — Importação de listas pela própria tela, com o relatório da carga."),
  ...imagem("10-gestao-alunos.png", "Figura 11 — Alunos cadastrados, sem exibir o que cada um pesquisou."),

  h2("5.8 Etiquetas e QR Codes"),
  p("Cada área do conhecimento tem um QR Code próprio, colorido na cor da área, que abre o " +
    "catálogo já filtrado. A bibliotecária baixa o arquivo e imprime para colar na estante: o " +
    "aluno aponta o celular na prateleira de Direito e chega direto aos 821 títulos da área. Foi " +
    "uma das sugestões feitas na entrevista."),
  ...imagem("13-gestao-etiquetas.png", "Figura 12 — Grade de QR Codes por área, pronta para impressão."),

  h2("5.9 Responsividade"),
  p("A interface funciona a partir de 360 pixels de largura, o que atende o celular do aluno em " +
    "deslocamento, público destacado no levantamento por causa do turno da noite."),
  ...imagem("15-celular.png", "Figura 13 — Página inicial em tela de celular.", 300),

  new Paragraph({ children: [new PageBreak()] }),
  h1("6. Decisões técnicas relevantes"),

  h2("6.1 O número de tombo não é único no sistema"),
  p("A modelagem inicial previa o número de tombo como identificador único global. A conferência " +
    "contra os 33 relatórios reais mostrou que isso é falso: dez números de tombo pertencem a " +
    "duas ou três publicações diferentes, somando onze linhas em conflito. O tombo 1988, por " +
    "exemplo, aparece em Economia, em A Loucura do Trabalho e em Adolescência Normal."),
  p("Com a restrição global, o servidor responde ERROR 1062 e a carga do acervo é abortada. A " +
    "unicidade aplicada passou a ser por publicação, que é verdadeira no dado, e a colisão entre " +
    "publicações é registrada no log da importação."),

  h2("6.2 A leitura do PDF exigiu reconstrução de layout"),
  p("A biblioteca pdf-parse, na configuração padrão, devolve estes relatórios sem espaço algum e " +
    "com as colunas fora da ordem visual. A linha que no papel é “1 2ª 7990 1991” sai como " +
    "“79902ª11991”, com o número de tombo antes do número do exemplar. Adivinhar onde termina um " +
    "tombo de quatro dígitos corromperia os dados."),
  p("A solução mantém a biblioteca e substitui apenas a função de renderização, remontando " +
    "linhas e colunas a partir das coordenadas de cada fragmento de texto. Após a correção, a " +
    "leitura dos 33 arquivos passou a bater exatamente com o total declarado em cada relatório, " +
    "com divergência zero."),

  h2("6.3 O sistema não afirma disponibilidade"),
  p("Os relatórios informam quais exemplares a biblioteca possui, e nada sobre quem está com " +
    "eles. Por isso nenhuma tela do Acervo+ diz que um exemplar está disponível: os selos falam " +
    "em “exemplares no acervo” e a interface explica que a situação é confirmada no balcão."),
  ...imagem("14-gestao-movimentacao.png", "Figura 14 — A seção de movimentação declara o que falta em vez de exibir número sem lastro."),

  h1("7. Limitações conhecidas"),
  item("Não há informação de empréstimo, renovação ou atraso, porque os relatórios não fornecem esse dado."),
  item("Não há ISBN nem localização física; os campos assunto, editora e título original existem no banco mas ficam vazios."),
  item("A bibliografia por curso e disciplina não existe na fonte, então o agrupamento por curso é uma proposta a validar com as coordenações."),
  item("O sistema roda localmente: o endereço localhost só existe na máquina que executa o servidor, e o GitHub Pages não hospeda este projeto porque ele exige Node e banco de dados."),
  item("Biologia aparece em dois arquivos com emissões diferentes, por isso são 33 relatórios e 32 áreas."),

  h1("8. Próximos passos"),
  item("Solicitar à biblioteca as listas das áreas ainda não recebidas, identificadas em levantamento comparativo: Administração Pública, Criminologia, Filosofia da Ciência, Geografia, Investigação Criminal, Linguística, Lógica, Metodologia Científica e Publicidade."),
  item("Solicitar um relatório de circulação com tombo, situação e data prevista de devolução, o que permitiria exibir disponibilidade real. A tabela correspondente já existe no banco, vazia."),
  item("Obter das coordenações a bibliografia por curso e disciplina, substituindo o agrupamento provisório."),
  item("Hospedar o sistema em endereço público, o que dá destino aos QR Codes e permite o acesso pelo celular fora do campus."),

  h1("9. Referências do projeto"),
  item("Formulário de Pesquisa com a Comunidade, entrevista com a bibliotecária Mara Bacury."),
  item("Relatórios LISTA DE PUBLICAÇÕES POR GRUPO, emitidos pela Biblioteca do CIESA entre 25/07/2025 e 02/03/2026."),
  item("Repositório do projeto: acervo-mais, com o código-fonte, os scripts de extração e esta documentação."),
];

const doc = new Document({
  creator: "Projeto Integrador ADS CIESA",
  title: "Acervo+ — Documentação do projeto",
  description: "Sistema de consulta ao acervo físico da Biblioteca CIESA",
  features: { updateFields: true },
  numbering: {
    config: [
      {
        reference: "marcadores",
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: "•",
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 460, hanging: 240 } } },
          },
        ],
      },
    ],
  },
  sections: [
    {
      properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1700 } } },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: "Acervo+ — Projeto Integrador ADS CIESA — ", size: 16, color: CINZA }),
                new TextRun({ children: [PageNumber.CURRENT], size: 16, color: CINZA }),
              ],
            }),
          ],
        }),
      },
      children: [...capa, ...folhaRosto, ...sumario, ...corpo],
    },
  ],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.mkdirSync(path.dirname(SAIDA), { recursive: true });
  fs.writeFileSync(SAIDA, buffer);
  console.log("documento gerado: " + SAIDA);
  console.log("tamanho: " + (buffer.length / 1024).toFixed(0) + " KB");
});
