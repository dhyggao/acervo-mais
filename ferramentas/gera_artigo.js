"use strict";

/**
 * Artigo do Projeto Integrador, no formato exigido pelo CIESA.
 *
 * Segue o modelo de entrega: Arial 12, entrelinhas 1,5, recuo de primeira linha
 * de 1,25 cm, texto justificado, margens da ABNT e a sequencia Resumo,
 * Introducao, Fundamentacao Teorica, Materiais e Metodos, Resultados e
 * Discussao, Consideracoes Finais e Referencias.
 *
 * Autoria e data ficam marcadas entre colchetes, para serem preenchidas no
 * Word: nenhum nome e inventado aqui. As referencias sao so as que dao para
 * conferir.
 */

const fs = require("node:fs");
const path = require("node:path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType, Header,
  PageNumber, FootnoteReferenceRun, convertMillimetersToTwip,
} = require("docx");

const RAIZ = path.join(__dirname, "..");
const TELAS = path.join(RAIZ, "documentos", "telas");
const SAIDA = path.join(RAIZ, "documentos", "Acervo-Mais-Artigo.docx");

const FONTE = "Arial";
const CORPO = 24;      /* 12 pt, em meios-pontos */
const MIUDO = 20;      /* 10 pt: citacao longa e fonte das figuras */
const RECUO = convertMillimetersToTwip(12.5);
const ENTRE_LINHAS = 360;   /* 1,5 linha */
const SIMPLES = 240;

/* largura util da pagina A4 com as margens da ABNT: 21 - 3 - 2 = 16 cm */
const LARGURA_UTIL = 605;

/** Le largura e altura de um PNG direto do cabecalho IHDR. */
function dimensoesPng(arquivo) {
  const buf = fs.readFileSync(arquivo);
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
}

/* -------------------------------------------------------------- paragrafos */

/** Paragrafo do corpo: justificado, recuo na primeira linha, 1,5 entrelinhas. */
function p(texto) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    indent: { firstLine: RECUO },
    spacing: { line: ENTRE_LINHAS, after: 0 },
    children: [new TextRun({ text: texto, font: FONTE, size: CORPO })],
  });
}

/** Secao numerada: 1 INTRODUCAO, 2 FUNDAMENTACAO TEORICA... */
function h1(texto) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 480, after: 240, line: ENTRE_LINHAS },
    children: [new TextRun({ text: texto, font: FONTE, size: CORPO, bold: true })],
  });
}

/** Subsecao: 2.1 ... , sem negrito, conforme o modelo. */
function h2(texto) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 360, after: 200, line: ENTRE_LINHAS },
    children: [new TextRun({ text: texto, font: FONTE, size: CORPO })],
  });
}

/** Titulo sem numero: RESUMO, REFERENCIAS. */
function tituloSimples(texto, centralizado) {
  return new Paragraph({
    alignment: centralizado ? AlignmentType.CENTER : AlignmentType.LEFT,
    spacing: { before: 480, after: 240, line: ENTRE_LINHAS },
    children: [new TextRun({ text: texto, font: FONTE, size: CORPO, bold: true })],
  });
}

/** Paragrafo sem recuo e em espaco simples: e o formato do resumo. */
function paragrafoSimples(texto) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: SIMPLES, after: 240 },
    children: [new TextRun({ text: texto, font: FONTE, size: CORPO })],
  });
}

function centralizado(texto, opcoes) {
  const o = opcoes || {};
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: SIMPLES, after: o.depois === undefined ? 0 : o.depois },
    children: [
      new TextRun({
        text: texto, font: FONTE,
        size: o.tamanho || CORPO, bold: Boolean(o.negrito),
      }),
    ],
  });
}

/** Referencia da ABNT: alinhada a esquerda, espaco simples, separadas entre si. */
function referencia(partes) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { line: SIMPLES, after: 240 },
    children: partes.map(
      (parte) => new TextRun({
        text: parte.texto, font: FONTE, size: CORPO,
        bold: Boolean(parte.negrito), italics: Boolean(parte.italico),
      })
    ),
  });
}

/**
 * Figura no padrao da ABNT: legenda acima, imagem centralizada e fonte abaixo,
 * as duas em corpo 10.
 */
function figura(arquivo, numero, legenda, fonte) {
  const caminho = path.join(TELAS, arquivo);
  const { largura, altura } = dimensoesPng(caminho);
  const escala = LARGURA_UTIL / largura;

  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 360, after: 120, line: SIMPLES },
      children: [
        new TextRun({ text: "Figura " + numero + " – " + legenda, font: FONTE, size: MIUDO }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120, line: SIMPLES },
      children: [
        new ImageRun({
          type: "png",
          data: fs.readFileSync(caminho),
          transformation: { width: LARGURA_UTIL, height: Math.round(altura * escala) },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 360, line: SIMPLES },
      children: [new TextRun({ text: "Fonte: " + fonte, font: FONTE, size: MIUDO })],
    }),
  ];
}

/* ------------------------------------------------------------ o texto */

const corpo = [
  /* ---------------------------------------------------- titulo e autoria */
  centralizado("ACERVO+: SISTEMA WEB DE CONSULTA AO ACERVO FÍSICO DA BIBLIOTECA DO CIESA", {
    negrito: true,
  }),
  centralizado("Do relatório em PDF ao catálogo pesquisável, com reserva e painel de gestão", {
    negrito: true, depois: 480,
  }),

  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: SIMPLES },
    children: [
      new TextRun({ text: "Autor: [NOME DO ACADÊMICO]", font: FONTE, size: CORPO, bold: true }),
      new FootnoteReferenceRun(1),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { line: SIMPLES },
    children: [
      new TextRun({ text: "Orientador: [NOME DO TUTOR EXTERNO]", font: FONTE, size: CORPO, bold: true }),
      new FootnoteReferenceRun(2),
    ],
  }),
  centralizado("Centro Universitário de Ensino Superior do Amazonas – CIESA"),
  centralizado("[DD/MM/AAAA]", { depois: 480 }),

  /* ------------------------------------------------------------- resumo */
  tituloSimples("RESUMO"),
  paragrafoSimples(
    "Este artigo relata o desenvolvimento do Acervo+, sistema web de consulta ao acervo " +
    "físico da biblioteca do Centro Universitário de Ensino Superior do Amazonas, construído " +
    "no Projeto Integrador do curso de Análise e Desenvolvimento de Sistemas. O trabalho parte " +
    "de um problema concreto: o acervo era divulgado em relatórios em PDF, emitidos por área do " +
    "conhecimento, formato que não permite pesquisa por título ou autoria e não registra o que o " +
    "aluno procura. A pesquisa adota abordagem qualitativa e natureza aplicada. A coleta de dados " +
    "reuniu entrevista com a bibliotecária responsável, análise documental de trinta e três " +
    "relatórios do acervo e observação do atendimento no balcão. O desenvolvimento seguiu ciclos " +
    "incrementais, de um protótipo em arquivo único a um sistema com servidor e banco de dados. " +
    "Como resultado, o sistema reúne 3.815 títulos e 12.240 exemplares em base pesquisável, com " +
    "busca por título, autoria e número de tombo, filtros por área e por curso, reserva com " +
    "protocolo, cadastro de alunos, painel de gestão com relatórios exportáveis e oito temas de " +
    "cor verificados quanto ao contraste. A discussão examina os limites do que foi entregue: o " +
    "sistema não afirma disponibilidade para empréstimo, porque os relatórios recebidos não trazem " +
    "a situação de circulação dos exemplares. Conclui-se que informatizar o catálogo depende menos " +
    "da tecnologia empregada do que do acesso aos dados que a instituição já mantém."
  ),
  new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: SIMPLES, after: 240 },
    children: [
      new TextRun({ text: "Palavras-chave: ", font: FONTE, size: CORPO, bold: true }),
      new TextRun({
        text: "Biblioteca universitária. Catálogo em linha. Acessibilidade digital. Projeto integrador.",
        font: FONTE, size: CORPO,
      }),
    ],
  }),

  /* --------------------------------------------------------- introducao */
  h1("1 INTRODUÇÃO"),
  p(
    "A biblioteca é um dos serviços mais visíveis de uma instituição de ensino superior e, ao " +
    "mesmo tempo, um dos que mais dependem de informação organizada para funcionar. Um acervo " +
    "existe para ser encontrado; quando o caminho até o exemplar é longo ou incerto, o acervo " +
    "perde valor mesmo estando completo na estante. É nesse ponto que a área de desenvolvimento " +
    "de sistemas encontra um problema concreto, delimitado e mensurável, adequado ao Projeto " +
    "Integrador do curso de Análise e Desenvolvimento de Sistemas."
  ),
  p(
    "A biblioteca do Centro Universitário de Ensino Superior do Amazonas divulga o acervo físico " +
    "por meio de relatórios em PDF, emitidos por área do conhecimento. São trinta e três arquivos, " +
    "atualizados em datas diferentes, que listam título, autoria, ano, edição e os números de tombo " +
    "de cada exemplar. O formato atende à conferência interna, mas impõe ao aluno uma tarefa que o " +
    "computador faria melhor: abrir o arquivo da área que ele supõe ser a certa e percorrer as " +
    "páginas à procura de um título. Não há pesquisa por autoria, não há filtro por curso e, o que " +
    "é mais relevante para a gestão, não há registro do que foi procurado e não encontrado."
  ),
  p(
    "A justificativa do trabalho está nessa lacuna dupla. Do lado do aluno, a consulta é lenta e " +
    "depende de saber previamente em que área o livro foi classificado. Do lado da biblioteca, a " +
    "decisão de aquisição é tomada sem o dado que só o catálogo pode produzir: a demanda não " +
    "atendida, isto é, aquilo que os alunos procuram e o acervo não oferece. Informatizar a " +
    "consulta, portanto, não é apenas trocar o suporte do papel para a tela; é criar o registro que " +
    "hoje não existe."
  ),
  p(
    "Deste contexto decorre o problema de pesquisa: como transformar relatórios em PDF, emitidos " +
    "por área do conhecimento, em um catálogo pesquisável que atenda à consulta do aluno e, ao " +
    "mesmo tempo, produza para a biblioteca o registro da demanda não atendida, sem afirmar " +
    "informação que os dados disponíveis não sustentam?"
  ),
  p(
    "O objetivo geral é desenvolver um sistema web de consulta ao acervo físico da biblioteca do " +
    "CIESA, construído a partir dos relatórios que a própria instituição emite. Como objetivos " +
    "específicos, o trabalho se propõe a: extrair e normalizar os dados dos relatórios em PDF; " +
    "modelar e implementar a base de dados correspondente; oferecer busca por título, autoria e " +
    "número de tombo, com filtros por área e por curso; registrar reservas identificadas por aluno; " +
    "entregar à biblioteca relatórios de uso exportáveis; e atender a requisitos de acessibilidade " +
    "digital reconhecidos internacionalmente."
  ),
  p(
    "O texto está organizado em cinco seções, além desta introdução. A segunda seção reúne a " +
    "fundamentação teórica, tratando do catálogo em linha, da acessibilidade digital e da proteção " +
    "de dados pessoais. A terceira descreve os materiais e os métodos, incluindo os instrumentos de " +
    "coleta e as tecnologias empregadas. A quarta apresenta e discute os resultados, com as telas do " +
    "sistema em funcionamento. A quinta traz as considerações finais, e a última lista as " +
    "referências utilizadas."
  ),

  /* ------------------------------------------------------ fundamentacao */
  h1("2 FUNDAMENTAÇÃO TEÓRICA"),
  p(
    "O desenvolvimento do Acervo+ se apoia em três campos que se encontram no mesmo sistema: a " +
    "organização do catálogo para recuperação da informação, a acessibilidade digital e o " +
    "tratamento de dados pessoais. Esta seção percorre os três, na ordem em que aparecem nas " +
    "decisões do projeto."
  ),

  h2("2.1 O catálogo em linha e a recuperação da informação"),
  p(
    "O catálogo de acesso público em linha cumpre, no ambiente digital, a função que o antigo " +
    "fichário cumpria no salão da biblioteca: permitir que uma pessoa localize um item a partir de " +
    "um ponto de acesso qualquer, seja ele o título, a autoria ou um código de identificação. A " +
    "diferença decisiva não está no suporte, e sim na quantidade de pontos de acesso que o meio " +
    "digital permite oferecer simultaneamente e na tolerância a variações de escrita."
  ),
  p(
    "Essa tolerância é um requisito, e não um refinamento. Registros de acervo são digitados ao " +
    "longo de anos, por pessoas diferentes, e acumulam divergências de acentuação, abreviação e " +
    "grafia de nomes próprios. Um mecanismo de busca que exija correspondência exata devolve lista " +
    "vazia para um acervo que possui a obra, e o aluno conclui que o livro não existe. A " +
    "normalização dos termos, com remoção de acentos e diferenças entre maiúsculas e minúsculas, é " +
    "o que aproxima o comportamento do sistema daquilo que o usuário espera."
  ),
  p(
    "Há ainda um aspecto pouco lembrado: o catálogo em linha é também um instrumento de coleta. " +
    "Cada consulta registrada informa à biblioteca o que a comunidade procura. Quando a consulta " +
    "não retorna resultado, o registro passa a documentar uma lacuna do acervo, transformando a " +
    "frustração individual do aluno em dado agregado para a política de aquisição."
  ),

  h2("2.2 Acessibilidade digital e as diretrizes WCAG 2.2"),
  p(
    "Acessibilidade digital é a propriedade de um sistema poder ser percebido, operado e " +
    "compreendido por pessoas com diferentes capacidades sensoriais, motoras e cognitivas. As " +
    "Diretrizes de Acessibilidade para Conteúdo Web, publicadas pelo World Wide Web Consortium em " +
    "sua versão 2.2, organizam esse objetivo em critérios verificáveis, e não em recomendações " +
    "genéricas (W3C, 2023)."
  ),
  p(
    "Três critérios orientaram diretamente decisões deste trabalho. O primeiro é o contraste " +
    "mínimo entre texto e fundo, estabelecido em 4,5:1 para texto comum, que torna a escolha de " +
    "cores uma questão mensurável e não de gosto. O segundo é o tamanho mínimo dos alvos de toque, " +
    "que reconhece o uso em telas pequenas e a variação de precisão motora entre pessoas. O " +
    "terceiro é a operação completa por teclado, que beneficia quem não usa o mouse e também quem " +
    "usa leitor de tela."
  ),
  p(
    "Adotar critérios verificáveis tem uma consequência prática relevante para um projeto " +
    "acadêmico: a conformidade pode ser testada, e não apenas afirmada. No sistema descrito aqui, " +
    "as combinações de cor de cada tema foram medidas por rotina automatizada, o que será retomado " +
    "na seção de resultados."
  ),

  h2("2.3 Dados pessoais em sistemas acadêmicos e a LGPD"),
  p(
    "A Lei nº 13.709, de 14 de agosto de 2018, conhecida como Lei Geral de Proteção de Dados " +
    "Pessoais, disciplina o tratamento de dados pessoais por pessoa natural ou jurídica, inclusive " +
    "em meios digitais, com o objetivo de proteger os direitos fundamentais de liberdade e de " +
    "privacidade (BRASIL, 2018). Entre seus fundamentos estão a finalidade específica do " +
    "tratamento, a necessidade, que limita a coleta ao mínimo indispensável, e a segurança dos " +
    "dados coletados."
  ),
  p(
    "Um sistema de biblioteca lida com dados que identificam a pessoa e com um dado adicional " +
    "sensível do ponto de vista do comportamento: aquilo que ela lê. A aplicação desses princípios " +
    "ao projeto resultou em três decisões concretas. A coleta limita-se ao necessário para " +
    "identificar quem retira um exemplar no balcão. As senhas são armazenadas apenas como resumo " +
    "criptográfico, nunca em texto legível. E os relatórios entregues à biblioteca são sempre " +
    "agregados, de modo que a gestão enxergue o que a comunidade procura sem enxergar o histórico " +
    "de leitura de um aluno identificado."
  ),

  /* ------------------------------------------------------- metodologia */
  h1("3 MATERIAIS E MÉTODOS"),
  p(
    "A pesquisa caracteriza-se como aplicada quanto à natureza, pois se destina a resolver um " +
    "problema específico e verificável de uma organização determinada, e qualitativa quanto à " +
    "abordagem, uma vez que os requisitos foram construídos a partir da compreensão do trabalho " +
    "real da biblioteca, e não de medidas estatísticas. Quanto aos objetivos, assume caráter " +
    "exploratório e descritivo."
  ),

  h2("3.1 Instrumentos de coleta"),
  p(
    "A coleta apoiou-se em três instrumentos. O primeiro foi a entrevista semiestruturada com a " +
    "bibliotecária responsável pelo setor, que delimitou quatro necessidades essenciais: busca " +
    "eficiente com possibilidade de reserva; participação dos alunos na indicação de títulos; " +
    "avisos e acessibilidade; e um painel com relatórios para a gestão. O segundo foi a análise " +
    "documental dos trinta e três relatórios do acervo, que revelou tanto a estrutura dos registros " +
    "quanto suas inconsistências. O terceiro foi a observação do atendimento no balcão, que expôs o " +
    "percurso que o aluno faz hoje até o exemplar."
  ),
  p(
    "A entrevista definiu o escopo, mas a análise documental impôs limites a ele. Ao verificar que " +
    "os relatórios registram quais exemplares existem, e não quais estão emprestados, tornou-se " +
    "evidente que o sistema não poderia afirmar disponibilidade sem inventar informação. Essa " +
    "constatação metodológica orientou toda a redação das telas."
  ),

  h2("3.2 Materiais e tecnologias"),
  p(
    "O sistema foi implementado em JavaScript, executado no ambiente Node.js com o arcabouço " +
    "Express para o servidor e a interface construída sem dependência de bibliotecas externas de " +
    "componentes. Os dados residem no sistema gerenciador de banco de dados relacional MariaDB. A " +
    "extração dos relatórios utiliza a biblioteca pdf-parse; as senhas são protegidas com o " +
    "algoritmo bcrypt; os códigos bidimensionais das estantes são gerados com a biblioteca qrcode. " +
    "Os testes automatizados usam o executor nativo do Node.js."
  ),
  p(
    "A escolha por um conjunto reduzido de dependências foi deliberada. Um trabalho acadêmico que " +
    "precisa ser instalado por terceiros em outro computador, e apresentado sem acesso garantido à " +
    "internet, ganha confiabilidade ao depender de menos peças externas."
  ),

  h2("3.3 Etapas do desenvolvimento"),
  p(
    "O desenvolvimento seguiu quatro etapas encadeadas. A primeira produziu um protótipo em arquivo " +
    "único, que rodava sem instalação e serviu para validar com a bibliotecária a organização da " +
    "busca e das fichas. A segunda tratou da extração e da normalização dos dados dos relatórios, " +
    "com reconstrução do agrupamento entre publicação e exemplares. A terceira implementou o " +
    "sistema com servidor, banco de dados, autenticação e painel de gestão. A quarta reuniu " +
    "verificação, documentação e preparação do ambiente de apresentação."
  ),
  p(
    "Cada etapa foi versionada em repositório Git, com registro das decisões tomadas e de seus " +
    "motivos nas mensagens de cada alteração. Esse histórico é, ele próprio, um resultado do " +
    "trabalho: permite reconstruir por que o sistema é como é."
  ),

  /* --------------------------------------------------------- resultados */
  h1("4 RESULTADOS E DISCUSSÃO"),
  p(
    "Esta seção apresenta o sistema construído e discute em que medida ele responde ao problema " +
    "formulado na introdução. As telas reproduzidas são do sistema em funcionamento, com os dados " +
    "reais extraídos dos relatórios da biblioteca."
  ),

  h2("4.1 A base construída a partir dos relatórios"),
  p(
    "A extração converteu trinta e três relatórios em uma base com 3.815 títulos e 12.240 " +
    "exemplares, distribuídos em 32 áreas do conhecimento e relacionados a 14 cursos. O processo " +
    "não foi uma simples leitura de texto. Os relatórios quebram registros entre páginas, repetem " +
    "números de tombo e, em alguns casos, divergem entre a quantidade declarada de exemplares e a " +
    "quantidade efetivamente listada. A rotina de importação reconstrói o agrupamento, remove " +
    "duplicidades e registra as divergências encontradas, em vez de descartá-las em silêncio."
  ),
  p(
    "O resultado dessa decisão é que a base pode ser auditada. Quando o número de exemplares de um " +
    "título diverge do relatório de origem, a divergência fica registrada e pode ser conferida pela " +
    "biblioteca, que é quem tem competência para corrigi-la."
  ),

  h2("4.2 Consulta, filtros e reserva"),
  p(
    "A consulta recupera publicações por título, autoria, número de tombo e código, com " +
    "normalização de acentos e de caixa. Aos filtros por área somou-se o filtro por curso, " +
    "construído a partir do agrupamento de áreas correlatas, uma vez que os relatórios não trazem a " +
    "bibliografia por disciplina. A tela informa explicitamente que esse agrupamento é uma proposta " +
    "do projeto, a ser validada pelas coordenações."
  ),
  ...figura(
    "03-busca.png", 1,
    "Resultado de busca no catálogo, com os exemplares de cada título",
    "dados da pesquisa (2026)."
  ),
  p(
    "A reserva é o ponto em que o sistema encosta no atendimento presencial. Ao solicitar um " +
    "exemplar, o aluno recebe um protocolo único, que apresenta no balcão. O sistema não afirma que " +
    "o exemplar está disponível, porque não dispõe desse dado; registra a intenção e organiza a " +
    "fila na ordem dos pedidos. Essa distinção entre registrar a intenção e prometer " +
    "disponibilidade é a aplicação prática do limite identificado na análise documental."
  ),

  h2("4.3 Identificação do aluno e proteção dos dados"),
  p(
    "Um protocolo de reserva sem dono não serve ao balcão. Por isso a reserva exige identificação, " +
    "e a tela de entrada foi desenhada para reduzir o atrito dessa exigência: o mesmo campo aceita " +
    "o registro acadêmico ou o endereço de correio eletrônico, já que o aluno costuma memorizar o " +
    "número da carteirinha com mais facilidade do que o endereço institucional. Entrar e criar " +
    "conta convivem na mesma tela, em abas."
  ),
  ...figura(
    "16-login.png", 2,
    "Tela de entrada, com identificação por registro acadêmico ou correio eletrônico",
    "dados da pesquisa (2026)."
  ),
  p(
    "As decisões de proteção descritas na fundamentação aparecem aqui em forma de comportamento " +
    "observável. As senhas são gravadas apenas como resumo criptográfico produzido por bcrypt. O " +
    "número de inscrição no cadastro de pessoas físicas aparece mascarado nas telas da biblioteca e " +
    "completo apenas no arquivo de conferência de uso interno do setor. As tentativas de acesso são " +
    "limitadas por identificador, o que reduz a eficácia de tentativas sucessivas de adivinhação de " +
    "senha. Por fim, encerrar a sessão conduz à tela de entrada, e as páginas restritas verificam a " +
    "sessão inclusive quando o navegador as restaura do histórico, situação comum em computador " +
    "compartilhado."
  ),

  h2("4.4 Acessibilidade verificada, e não apenas declarada"),
  p(
    "O sistema oferece oito temas de cor, ajuste do tamanho do texto, navegação por teclado entre " +
    "as seções, atalho para o conteúdo principal e anúncios destinados a leitores de tela. A " +
    "escolha do tema e do tamanho do texto permanece gravada no navegador de quem usa."
  ),
  p(
    "O ponto metodologicamente relevante não é a quantidade de temas, e sim o modo como eles foram " +
    "verificados. Uma rotina automatizada percorre cada tema e calcula a razão de contraste de cada " +
    "combinação de texto e fundo prevista na interface, comparando o valor obtido com o mínimo de " +
    "4,5:1 recomendado para texto comum (W3C, 2023). A verificação é executada a cada alteração de " +
    "cor, de modo que um ajuste estético não possa, silenciosamente, degradar a legibilidade."
  ),

  h2("4.5 O painel da biblioteca"),
  p(
    "O painel reúne o que a entrevista pedia em forma de relatórios: termos mais pesquisados, " +
    "demanda não atendida, reservas agregadas por título, fila de retirada com os protocolos " +
    "individuais, alunos cadastrados, importações realizadas e etiquetas com códigos " +
    "bidimensionais para as estantes. Todos os quadros são exportáveis em formato de planilha, o " +
    "que permite à biblioteca usar o dado fora do sistema."
  ),
  ...figura(
    "12-gestao-relatorios.png", 3,
    "Relatórios de uso no painel da biblioteca",
    "dados da pesquisa (2026)."
  ),
  p(
    "Entre esses quadros, o de demanda não atendida é o que melhor responde ao problema de " +
    "pesquisa. Ele existe apenas porque o catálogo passou a ser digital: nenhum relatório em PDF " +
    "poderia informar o que os alunos procuraram e não encontraram."
  ),

  h2("4.6 O que o sistema não resolve"),
  p(
    "Três limites permanecem, e reconhecê-los é parte do resultado. O primeiro é a disponibilidade " +
    "real para empréstimo, que depende de um relatório de circulação ainda não fornecido pela " +
    "biblioteca. O segundo é a bibliografia por disciplina, que não consta dos relatórios e cuja " +
    "ausência obrigou o agrupamento por área descrito na seção 4.2. O terceiro é a infraestrutura: " +
    "o sistema está publicado em serviços gratuitos de hospedagem, com a aplicação no Render e o " +
    "banco de dados no Neon, e abre em endereço fixo (https://acervo-ciesa.onrender.com) sem " +
    "depender do computador da equipe; a operação institucional, porém, exigiria domínio próprio, " +
    "plano que não suspenda o serviço após período sem acessos, cópia de segurança periódica e " +
    "integração com os sistemas já utilizados pela instituição. A migração para o PostgreSQL foi o " +
    "que tornou essa publicação possível, por ser o banco oferecido por esses serviços."
  ),
  p(
    "Esses limites não decorrem de escolhas técnicas do projeto, e sim do acesso aos dados e à " +
    "infraestrutura da instituição. Registrá-los delimita com honestidade o alcance do trabalho e " +
    "indica onde a continuidade depende de decisão institucional, e não de programação adicional."
  ),

  /* ------------------------------------------------- consideracoes finais */
  h1("5 CONSIDERAÇÕES FINAIS"),
  p(
    "O trabalho perseguiu uma pergunta prática: como transformar relatórios em PDF em um catálogo " +
    "pesquisável que servisse ao aluno e produzisse, para a biblioteca, o registro que hoje não " +
    "existe. Os objetivos específicos foram alcançados. Os relatórios foram extraídos e " +
    "normalizados; a base foi modelada e implementada; a consulta oferece os pontos de acesso " +
    "pedidos na entrevista; as reservas são identificadas e organizadas em fila; os relatórios de " +
    "uso estão disponíveis e exportáveis; e os critérios de acessibilidade adotados foram " +
    "verificados por rotina automatizada."
  ),
  p(
    "A principal dificuldade não esteve na programação da interface, e sim na leitura dos " +
    "relatórios de origem. Registros partidos entre páginas, tombos repetidos e divergências entre " +
    "o total declarado e o total listado exigiram reconstruir o agrupamento dos dados antes de " +
    "qualquer consulta ser possível. A segunda dificuldade foi de outra ordem: decidir o que o " +
    "sistema não deveria afirmar. Foi mais trabalhoso escrever na tela que a disponibilidade não é " +
    "conhecida do que seria exibir um indicador aparentemente completo e incorreto."
  ),
  p(
    "Quanto à formação, o projeto exigiu articular conhecimentos que os componentes curriculares " +
    "apresentam separadamente: modelagem de dados, desenvolvimento web, segurança da informação, " +
    "acessibilidade e levantamento de requisitos junto a um usuário real. O contato com a " +
    "bibliotecária foi determinante, porque deslocou o critério de sucesso do que é tecnicamente " +
    "interessante para o que resolve o trabalho de quem atende no balcão."
  ),
  p(
    "Como continuidade, três caminhos se apresentam, em ordem de dependência institucional: obter " +
    "da biblioteca o relatório de circulação, o que habilitaria a disponibilidade real; receber das " +
    "coordenações a bibliografia por disciplina, substituindo o agrupamento provisório por curso; e " +
    "hospedar o sistema em servidor institucional, condição para que os avisos de retirada e os " +
    "dados somados de toda a comunidade deixem de ser uma promessa e passem a ser um serviço."
  ),

  /* -------------------------------------------------------- referencias */
  tituloSimples("REFERÊNCIAS", true),
  referencia([
    { texto: "BRASIL. " },
    { texto: "Lei nº 13.709, de 14 de agosto de 2018", negrito: true },
    { texto: ". Lei Geral de Proteção de Dados Pessoais (LGPD). Brasília, DF: Presidência da República, 2018. Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm. Acesso em: [DD MMM. AAAA]." },
  ]),
  referencia([
    { texto: "MARIADB FOUNDATION. " },
    { texto: "MariaDB Server Documentation", negrito: true },
    { texto: ". Disponível em: https://mariadb.com/kb/en/documentation/. Acesso em: [DD MMM. AAAA]." },
  ]),
  referencia([
    { texto: "OPENJS FOUNDATION. " },
    { texto: "Node.js Documentation", negrito: true },
    { texto: ". Disponível em: https://nodejs.org/docs/latest/api/. Acesso em: [DD MMM. AAAA]." },
  ]),
  referencia([
    { texto: "W3C. " },
    { texto: "Web Content Accessibility Guidelines (WCAG) 2.2", negrito: true },
    { texto: ". W3C Recommendation. [S. l.]: World Wide Web Consortium, 2023. Disponível em: https://www.w3.org/TR/WCAG22/. Acesso em: [DD MMM. AAAA]." },
  ]),
  new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 360, line: SIMPLES },
    children: [
      new TextRun({
        text: "Fontes primárias do projeto: entrevista com a bibliotecária responsável pelo setor, " +
              "realizada no âmbito do Projeto Integrador, e os trinta e três relatórios do acervo " +
              "físico emitidos pela biblioteca do CIESA, preservados no repositório do projeto.",
        font: FONTE, size: MIUDO, italics: true,
      }),
    ],
  }),
];

/* ------------------------------------------------------------ documento */

const doc = new Document({
  creator: "Projeto Integrador ADS CIESA",
  title: "Acervo+: sistema web de consulta ao acervo físico da biblioteca do CIESA",
  footnotes: {
    1: {
      children: [
        new Paragraph({
          spacing: { line: SIMPLES },
          children: [
            new TextRun({
              text: " Acadêmico do curso de Análise e Desenvolvimento de Sistemas do CIESA. E-mail: [E-MAIL INSTITUCIONAL].",
              font: FONTE, size: MIUDO,
            }),
          ],
        }),
      ],
    },
    2: {
      children: [
        new Paragraph({
          spacing: { line: SIMPLES },
          children: [
            new TextRun({ text: " Tutor Externo.", font: FONTE, size: MIUDO }),
          ],
        }),
      ],
    },
  },
  sections: [
    {
      properties: {
        page: {
          margin: {
            top: convertMillimetersToTwip(30),
            right: convertMillimetersToTwip(20),
            bottom: convertMillimetersToTwip(20),
            left: convertMillimetersToTwip(30),
          },
        },
      },
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ children: [PageNumber.CURRENT], font: FONTE, size: MIUDO }),
              ],
            }),
          ],
        }),
      },
      children: corpo,
    },
  ],
});

Packer.toBuffer(doc).then(function (buffer) {
  fs.writeFileSync(SAIDA, buffer);
  const palavras = corpo
    .filter((item) => item && item.constructor && item.constructor.name === "Paragraph")
    .length;
  console.log("artigo gerado: " + SAIDA);
  console.log("blocos: " + palavras + " | tamanho: " + (buffer.length / 1024).toFixed(0) + " KB");
});
