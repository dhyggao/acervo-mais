"use strict";

/**
 * Slides de apresentacao do Acervo+, com as telas reais do sistema.
 */

const fs = require("node:fs");
const path = require("node:path");
const pptxgen = require("pptxgenjs");

/* as telas moram no proprio repositorio: o gerador roda em qualquer maquina,
   inclusive no notebook da apresentacao, sem caminho absoluto de ninguem */
const RAIZ = path.join(__dirname, "..");
const TELAS = path.join(RAIZ, "documentos", "telas");
const LOGO = path.join(RAIZ, "publico", "img", "ciesa.png");
/* --curta gera a versao de banca: so o que a ficha de avaliacao confere e o
   roteiro da demonstracao. Os slides de detalhe ficam na versao completa, para
   as perguntas. As duas saem do mesmo arquivo para nunca se contradizerem. */
const CURTA = process.argv.includes("--curta");
const SAIDA = path.join(RAIZ, "documentos", CURTA ? "Acervo-Mais-Apresentacao-curta.pptx" : "Acervo-Mais-Apresentacao.pptx");
/* endereco do sistema hospedado (Render, com o banco no Neon): vai no QR Code
   do slide que abre a demonstracao */
const SITE = "https://acervo-ciesa.onrender.com";

/* Paleta do CIESA: o navy domina, o verde institucional e o acento pontual. */
const NAVY = "172B5F";
const NAVY_FUNDO = "0E1B3D";
const GELO = "EEF1FF";
const VERDE = "39B54A";
const TINTA = "101828";
const MUDO = "5B6579";
const BRANCO = "FFFFFF";
const LINHA = "D9DFF0";

const SERIF = "Cambria";
const SANS = "Calibri";

const L = 13.333;
const A = 7.5;

/* PNG guarda o tamanho no cabecalho; JPEG, num marcador SOF no meio do
   arquivo. As fotos da biblioteca sao JPEG. */
function dimensoes(arquivo) {
  const buf = fs.readFileSync(arquivo);
  if (buf.readUInt32BE(0) === 0x89504e47) {
    return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
  }
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marcador = buf[i + 1];
    if (marcador >= 0xc0 && marcador <= 0xc2) {
      return { altura: buf.readUInt16BE(i + 5), largura: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw new Error("tamanho da imagem nao encontrado: " + arquivo);
}

/** Encaixa a imagem numa caixa preservando a proporcao. */
function encaixar(nome, x, y, maxL, maxA) {
  const caminho = path.join(TELAS, nome);
  const { largura, altura } = dimensoes(caminho);
  const escala = Math.min(maxL / largura, maxA / altura);
  const w = largura * escala;
  const h = altura * escala;
  return { path: caminho, x: x + (maxL - w) / 2, y: y + (maxA - h) / 2, w, h };
}

/* Resultados do questionario, lidos do banco na hora de gerar os slides. Sem
   banco ou sem respostas, o slide diz que a coleta esta em andamento, em vez
   de mostrar numero velho. A consulta roda num processo separado porque o
   resto deste gerador e sincrono. */
function resultadosAvaliacao() {
  const consulta = `
    require("dotenv").config({ path: ${JSON.stringify(path.join(RAIZ, ".env"))}, quiet: true });
    const { consultar, encerrar } = require(${JSON.stringify(path.join(RAIZ, "src", "db"))});
    (async () => {
      const [t] = await consultar(\`SELECT COUNT(*)::int AS n,
        COUNT(*) FILTER (WHERE encontrou_sem_ajuda)::int AS sem_ajuda,
        COUNT(*) FILTER (WHERE busca_facilitou)::int AS busca,
        COUNT(*) FILTER (WHERE celular = 'sim')::int AS celular,
        COUNT(*) FILTER (WHERE celular <> 'nao_usou')::int AS usou_celular,
        COUNT(*) FILTER (WHERE reserva_clara)::int AS reserva,
        COUNT(*) FILTER (WHERE consultaria)::int AS consultaria,
        COUNT(*) FILTER (WHERE vinculo = 'externo')::int AS externos,
        ROUND(AVG(nota)::numeric, 1)::float AS nota
        FROM avaliacao\`);
      process.stdout.write(JSON.stringify(t));
      await encerrar();
    })().catch(() => process.exit(1));`;
  try {
    const saida = require("node:child_process").execFileSync(process.execPath, ["-e", consulta],
      { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 });
    const r = JSON.parse(saida);
    return r.n > 0 ? r : null;
  } catch (e) {
    return null;
  }
}
const AVALIACAO = resultadosAvaliacao();

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.author = "Projeto Integrador ADS CIESA";
pres.title = "Acervo+ — Biblioteca CIESA";

/* --------------------------------------------------------------- helpers */

/* o total de slides e contado aqui: um numero escrito a mao na mensagem final
   envelhece na primeira vez que alguem acrescenta um slide */
let totalSlides = 0;
function novoSlide() {
  totalSlides++;
  return pres.addSlide();
}

function tituloSecao(slide, texto, sub) {
  slide.addText(texto, {
    x: 0.7, y: 0.45, w: 11.9, h: 0.75, isTextBox: true, margin: 0,
    fontFace: SERIF, fontSize: 36, bold: true, color: NAVY,
  });
  if (sub) {
    slide.addText(sub, {
      x: 0.7, y: 1.2, w: 11.9, h: 0.45, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 15, color: MUDO,
    });
  }
}

function marcador(slide, x, y) {
  slide.addShape(pres.ShapeType.ellipse, {
    x, y, w: 0.16, h: 0.16, fill: { color: VERDE }, line: { color: VERDE, width: 0 },
  });
}

function cartaoNumero(slide, x, y, w, valor, rotulo) {
  slide.addShape(pres.ShapeType.roundRect, {
    x, y, w, h: 1.55, rectRadius: 0.1,
    fill: { color: GELO }, line: { color: LINHA, width: 1 },
  });
  slide.addText(valor, {
    x: x + 0.15, y: y + 0.2, w: w - 0.3, h: 0.75, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 40, bold: true, color: NAVY, align: "center",
  });
  slide.addText(rotulo, {
    x: x + 0.15, y: y + 0.98, w: w - 0.3, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12, color: MUDO, align: "center",
  });
}

function itens(slide, lista, x, y, w, tamanho = 15, altura = 3.4) {
  slide.addText(
    lista.map((t, i) => ({
      text: t,
      options: { bullet: true, breakLine: i !== lista.length - 1 },
    })),
    {
      x, y, w, h: altura, isTextBox: true, margin: 0, valign: "top",
      fontFace: SANS, fontSize: tamanho, color: TINTA,
      lineSpacingMultiple: 1.2, paraSpaceAfter: 8,
    }
  );
}

function tela(slide, nome, x, y, maxL, maxA, legenda) {
  const img = encaixar(nome, x, y, maxL, maxA);
  slide.addImage({
    path: img.path, x: img.x, y: img.y, w: img.w, h: img.h,
    shadow: { type: "outer", angle: 90, blur: 12, offset: 3, opacity: 0.18, color: "0A1230" },
  });
  if (legenda) {
    slide.addText(legenda, {
      x, y: y + maxA + 0.08, w: maxL, h: 0.3, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 10, color: MUDO, align: "center", italic: true,
    });
  }
}

/** Tabela padrao dos slides tecnicos: cabecalho em gelo, primeira coluna em negrito. */
function tabela(slide, cabecalho, linhas, x, y, colW, tamanho = 12, altLinha = 0.4) {
  const cab = cabecalho.map((t) => ({
    text: t, options: { bold: true, color: NAVY, fill: { color: GELO } },
  }));
  const corpo = linhas.map((l) =>
    l.map((t, i) => ({ text: t, options: i === 0 ? { bold: true, color: NAVY } : {} }))
  );
  slide.addTable([cab, ...corpo], {
    x, y, w: colW.reduce((a, b) => a + b, 0), colW,
    fontFace: SANS, fontSize: tamanho, color: TINTA,
    border: { type: "solid", color: LINHA, pt: 1 },
    rowH: altLinha, valign: "middle",
  });
}

/** Cartao com titulo e texto, usado nos slides de conceito. */
function cartao(slide, x, y, w, h, titulo, corpo, destaque = false) {
  slide.addShape(pres.ShapeType.roundRect, {
    x, y, w, h, rectRadius: 0.12,
    fill: { color: destaque ? NAVY : GELO }, line: { color: destaque ? NAVY : LINHA, width: 1 },
  });
  slide.addText(titulo, {
    x: x + 0.3, y: y + 0.2, w: w - 0.6, h: 0.45, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 18, bold: true, color: destaque ? BRANCO : NAVY,
  });
  slide.addText(corpo, {
    x: x + 0.3, y: y + 0.75, w: w - 0.6, h: h - 0.95, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: destaque ? "C6CFF0" : TINTA,
    lineSpacingMultiple: 1.2, valign: "top",
  });
}

/* ==================================================== 1. capa */
{
  const s = novoSlide();
  s.background = { color: NAVY_FUNDO };

  const dl = dimensoes(LOGO);
  const lw = 1.5;
  s.addImage({ path: LOGO, x: 0.9, y: 0.7, w: lw, h: (dl.altura / dl.largura) * lw });

  s.addText("ACERVO+", {
    x: 0.9, y: 2.5, w: 9, h: 1.4, isTextBox: true, margin: 0,
    fontFace: SERIF, fontSize: 72, bold: true, color: BRANCO, charSpacing: 1,
  });
  s.addText("Sistema de consulta ao acervo físico da Biblioteca CIESA", {
    x: 0.95, y: 3.85, w: 9.5, h: 0.6, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 20, color: "C6CFF0",
  });
  s.addText("Projeto de Extensão · Projeto Integrador · Análise e Desenvolvimento de Sistemas · 4º período", {
    x: 0.95, y: 5.5, w: 11, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: "8E9BC8",
  });
  s.addText("José Lima da Mota Neto  ·  Rodrigo Miranda Braga  ·  Orientadora: Profa. Janaina Souza", {
    x: 0.95, y: 5.95, w: 11.5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: BRANCO,
  });
  s.addText("Manaus, 2026", {
    x: 0.95, y: 6.45, w: 5, h: 0.35, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12, color: "8E9BC8",
  });
  s.addNotes("Apresentação do Acervo+, sistema de consulta ao acervo físico da biblioteca do CIESA, desenvolvido como projeto de extensão vinculado ao Projeto Integrador.");
}

/* ==================================================== 2. o problema */
{
  const s = novoSlide();
  tituloSecao(s, "O problema", "Levantado em entrevista com a bibliotecária Mara Bacury");

  /* a fala da bibliotecaria e a prova; os dois cartoes sao o problema; a
     faixa de baixo liga os dois a solucao. Le-se da esquerda para a direita
     e de cima para baixo, na ordem em que se explica. */
  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 1.9, w: 5.6, h: 4.15, rectRadius: 0.12,
    fill: { color: GELO }, line: { color: LINHA, width: 1 },
  });
  s.addText("O que a biblioteca nos disse", {
    x: 1.05, y: 2.1, w: 4.9, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 14, bold: true, color: MUDO,
  });
  s.addText('"A procura pelo acervo é espontânea e nem sempre conseguimos obter um retorno sistemático dos usuários."', {
    x: 1.05, y: 2.6, w: 4.9, h: 2.1, isTextBox: true, margin: 0, valign: "top",
    fontFace: SERIF, fontSize: 20, italic: true, color: NAVY, lineSpacingMultiple: 1.15,
  });
  s.addText("Mara Bacury, bibliotecária do CIESA, em entrevista", {
    x: 1.05, y: 5.35, w: 4.9, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12, color: MUDO,
  });

  const problemas = [
    { n: "1", t: "Achar o livro que existe", d: "O acervo só aparece em PDFs ou no balcão. O aluno não sabe se o livro está lá antes de ir.", y: 1.9 },
    { n: "2", t: "Saber o livro que falta", d: "Ninguém registra o que foi procurado e não encontrado. A biblioteca compra sem esse dado.", y: 4.0 },
  ];
  problemas.forEach((p) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: 6.55, y: p.y, w: 6.1, h: 2.05, rectRadius: 0.12,
      fill: { color: BRANCO }, line: { color: LINHA, width: 1 },
    });
    s.addShape(pres.ShapeType.ellipse, { x: 6.8, y: p.y + 0.25, w: 0.55, h: 0.55, fill: { color: NAVY }, line: { color: NAVY, width: 0 } });
    s.addText(p.n, { x: 6.8, y: p.y + 0.3, w: 0.55, h: 0.45, isTextBox: true, margin: 0, fontFace: SANS, fontSize: 18, bold: true, color: BRANCO, align: "center" });
    s.addText(p.t, { x: 7.55, y: p.y + 0.27, w: 4.9, h: 0.5, isTextBox: true, margin: 0, valign: "middle", fontFace: SANS, fontSize: 18, bold: true, color: NAVY });
    s.addText(p.d, { x: 7.55, y: p.y + 0.9, w: 4.9, h: 1.05, isTextBox: true, margin: 0, valign: "top", fontFace: SANS, fontSize: 14, color: TINTA, lineSpacingMultiple: 1.15 });
  });

  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 6.3, w: 11.95, h: 0.85, rectRadius: 0.12,
    fill: { color: "F7FAF7" }, line: { color: "C5E9CE", width: 1 },
  });
  s.addText([
    { text: "O que liga os dois: ", options: { bold: true } },
    { text: "toda procura se perde. O Acervo+ acha o livro e, a cada busca, registra o que a comunidade quer." },
  ], {
    x: 1.0, y: 6.35, w: 11.4, h: 0.75, isTextBox: true, margin: 0, valign: "middle", align: "center",
    fontFace: SANS, fontSize: 15, color: "1F6E30",
  });

  s.addNotes(
    "COMO FALAR (uns 40 segundos):\n" +
    "1. Comece pela esquerda: “Antes de programar, fomos à biblioteca. A bibliotecária nos disse que a procura pelo acervo é espontânea e que eles não sabem o que os alunos procuram.”\n" +
    "2. Cartão 1: “O primeiro problema é achar o livro que já existe: o acervo só aparece em PDFs ou no balcão, e o aluno vai até a biblioteca sem saber se o livro está lá.”\n" +
    "3. Cartão 2: “O segundo é saber o livro que falta: quando o aluno não encontra, ninguém fica sabendo, e a biblioteca compra sem esse dado.”\n" +
    "4. Faixa verde: “Os dois têm a mesma causa: a procura se perde. Por isso o Acervo+ faz as duas coisas: ajuda a achar o livro e, a cada busca, registra o que a comunidade quer.”\n" +
    "Se perguntarem: o problema não é falta de livro, é falta de visibilidade sobre o que a biblioteca já tem e falta de registro do que falta.");
}

/* ==================================================== para quem e o projeto */
{
  const s = novoSlide();
  tituloSecao(s, "Para quem é o projeto", "Uma atividade de extensão precisa envolver a comunidade de fora da instituição");

  cartao(s, 0.7, 1.95, 3.85, 2.75, "Comunidade acadêmica",
    "A biblioteca do CIESA, parceira do projeto: forneceu os dados e validou a solução.\n" +
    "Estudantes e professores, que usam o acervo.");
  cartao(s, 4.75, 1.95, 3.85, 2.75, "Comunidade externa",
    "Pessoas sem vínculo com o CIESA: ex-alunos, familiares e moradores.\n" +
    "A consulta não pede cadastro nem login, para alcançar esse público.", true);
  tela(s, "21-biblioteca-estantes.jpg", 8.85, 1.95, 3.8, 2.4, "Biblioteca do CIESA: as estantes por assunto");

  /* tres perguntas curtas, uma por cartao: lidas de longe, numa banca */
  const respostas = [
    { t: "O que queremos", d: "Que qualquer pessoa encontre os livros físicos da biblioteca pelo celular, usando os relatórios que a própria biblioteca já tem." },
    { t: "Quem ganha mais", d: "Quem estuda à noite e trabalha de dia.\nODS 4: educação de qualidade.\nODS 10: menos desigualdade." },
    { t: "Por que é extensão", d: "A regra nacional (Resolução CNE/CES nº 7/2018) pede que o projeto alcance pessoas de fora da faculdade. Por isso a consulta é aberta." },
  ];
  respostas.forEach((r, i) => {
    const x = 0.7 + i * 4.03;
    s.addShape(pres.ShapeType.roundRect, {
      x, y: 4.95, w: 3.89, h: 2.0, rectRadius: 0.12,
      fill: { color: "F7FAF7" }, line: { color: "C5E9CE", width: 1 },
    });
    s.addText(r.t, {
      x: x + 0.25, y: 5.08, w: 3.4, h: 0.4, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 15, bold: true, color: "1F6E30",
    });
    s.addText(r.d, {
      x: x + 0.25, y: 5.52, w: 3.4, h: 1.35, isTextBox: true, margin: 0, valign: "top",
      fontFace: SANS, fontSize: 12.5, color: TINTA, lineSpacingMultiple: 1.15,
    });
  });
  s.addNotes("Se perguntarem por que a biblioteca conta: ela integra o CIESA, mas é externa ao curso e à equipe, e atua como parceira e mediadora, porque é ela quem atende o público. O público externo, no sentido da resolução, são as pessoas sem vínculo com o CIESA, e a participação delas é medida no questionário, que pergunta o vínculo de cada um.");
}

/* ==================================================== como foi construido */
{
  const s = novoSlide();
  tituloSecao(s, "Como o projeto foi construído", "Da entrevista na biblioteca ao sistema avaliado por quem usa");

  const etapas = [
    { q: "Mar.–Abr.", t: "Levantamento", d: "Entrevista com a bibliotecária Mara Bacury e observação do balcão." },
    { q: "Abr.–Ago.", t: "Dados", d: "33 relatórios em PDF viram um banco: 3.815 títulos e 12.240 exemplares." },
    { q: "Ago.–Out.", t: "Sistema", d: "Do protótipo em arquivo único ao sistema com servidor, banco e painel." },
    { q: "Out.", t: "Ajustes", d: "Dashboard de buscas e migração do banco de MariaDB para PostgreSQL." },
    { q: "29/10", t: "Validação", d: "A bibliotecária Sônia Gaspar assina o termo e responde o questionário." },
    { q: "Nov.", t: "Avaliação", d: "Testes por link no celular, ajustes e questionário para os usuários." },
  ];
  const larg = 1.85;
  etapas.forEach((e, i) => {
    const x = 0.7 + i * (larg + 0.17);
    s.addShape(pres.ShapeType.roundRect, {
      x, y: 2.3, w: larg, h: 3.6, rectRadius: 0.12,
      fill: { color: i === 4 ? NAVY : GELO }, line: { color: i === 4 ? NAVY : LINHA, width: 1 },
    });
    s.addText(e.q, {
      x: x + 0.15, y: 2.45, w: larg - 0.3, h: 0.4, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 13, bold: true, color: VERDE,
    });
    s.addText(e.t, {
      x: x + 0.15, y: 2.9, w: larg - 0.3, h: 0.45, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 17, bold: true, color: i === 4 ? BRANCO : NAVY,
    });
    s.addText(e.d, {
      x: x + 0.15, y: 3.45, w: larg - 0.3, h: 2.3, isTextBox: true, margin: 0, valign: "top",
      fontFace: SANS, fontSize: 12.5, color: i === 4 ? "C6CFF0" : TINTA, lineSpacingMultiple: 1.15,
    });
  });
  s.addText("2026. Cada mudança no código ficou registrada no Git, com o motivo: o histórico do projeto pode ser reconstruído passo a passo.", {
    x: 0.7, y: 6.15, w: 11.95, h: 0.5, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: MUDO, italic: true, align: "center",
  });
  s.addNotes("A bibliotecária que deu a entrevista deixou o CIESA durante o projeto; a validação foi feita com a que assumiu o setor. Por isso aparecem dois nomes.");
}

/* ==================================================== curta: o que oferece */
if (CURTA) {
  const s = novoSlide();
  tituloSecao(s, "O que o Acervo+ oferece", "Para cada pessoa que usa a biblioteca");

  const publicos = [
    { t: "Alunos", d: "Saber pelo celular se o livro existe e quantos exemplares há, sem login.\nBuscar sem se preocupar com acento.\nNavegar pela área ou pelo curso.\nQR Code na estante.\nReservar com protocolo e retirar no balcão.\nLista de interesse." },
    { t: "Professores", d: "Ver o que o acervo tem em cada área e curso antes de indicar bibliografia.\nConferir quantos exemplares existem para a turma.\nCom a biblioteca e as coordenações, usar a demanda não atendida para pedir compras." },
    { t: "Biblioteca", d: "Painel com os números do acervo.\nFila de retirada: entregue ou cancelada.\nDashboard de buscas e demanda não atendida.\nRelatórios em CSV.\nImporta os PDFs que já emite.\nEtiquetas com QR Code.", destaque: true },
    { t: "Qualquer pessoa", d: "Consulta pública, sem cadastro.\nFunciona no celular, no tablet e no computador.\nTamanho do texto, oito temas de cor e uso pelo teclado." },
  ];
  publicos.forEach((pb, i) => cartao(s, 0.7 + i * 3.04, 1.95, 2.88, 4.75, pb.t, pb.d, pb.destaque));
  s.addNotes("Este slide responde “o que muda para quem usa”. Na demonstração, mostrar uma ação de cada coluna.");
}

/* ==================================================== curta: modos de busca */
if (CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Modos de busca", "Do jeito que a pessoa lembra do livro, o sistema encontra");
  tela(s, "23-busca-atual.png", 0.7, 1.85, 7.3, 4.6, "Busca por “chaui”, sem acento: 9 publicações de Marilena Chauí");

  marcador(s, 8.4, 2.0);
  s.addText("Como dá para procurar", {
    x: 8.75, y: 1.87, w: 4, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Por título, autor, número do tombo ou código.",
    "Sem acento e sem maiúscula.",
    "Só um pedaço da palavra já basta.",
    "Vários termos: todos precisam aparecer.",
    "Filtro por curso e por área (32 áreas).",
    "Ordenar por título, exemplares ou ano.",
    "QR Code da estante abre a área direto.",
  ], 8.75, 2.4, 3.9, 13.5, 4.4);
  s.addNotes("Se perguntarem por que não ordena por relevância: a busca segue o modelo booleano, em que cada termo precisa aparecer. Isso está explicado no referencial teórico, com Baeza-Yates e Ribeiro-Neto.");
}

/* ==================================================== 3. a solucao */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "A solução", "Catálogo público, com registro do que os alunos procuram");
  tela(s, "01-inicio.png", 0.7, 1.85, 6.5, 4.9);

  marcador(s, 7.9, 2.0);
  s.addText("Acervo+", {
    x: 8.25, y: 1.87, w: 4.5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Consulta pública, sem exigir login.",
    "Navegação por área do conhecimento ou por curso.",
    "Busca por título, autor, tombo ou código.",
    "Reserva com protocolo para retirada no balcão.",
    "Painel de gestão com relatórios para a biblioteca.",
    "Funciona no celular, tablet e computador.",
  ], 8.25, 2.4, 4.4, 14);
  s.addNotes("A tela inicial organiza o acervo por área, exatamente como o aluno pensa quando procura um assunto.");
}

/* ==================================================== 4. numeros */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "O acervo em números", "Dados reais, extraídos dos relatórios emitidos pela biblioteca");

  cartaoNumero(s, 0.7, 2.1, 2.85, "3.815", "títulos");
  cartaoNumero(s, 3.75, 2.1, 2.85, "12.240", "exemplares");
  cartaoNumero(s, 6.8, 2.1, 2.85, "32", "áreas do conhecimento");
  cartaoNumero(s, 9.85, 2.1, 2.8, "33", "relatórios processados");

  s.addText("As cinco maiores áreas", {
    x: 0.7, y: 4.1, w: 6, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  s.addTable(
    [
      [
        { text: "Área", options: { bold: true, color: NAVY, fill: { color: GELO } } },
        { text: "Títulos", options: { bold: true, color: NAVY, fill: { color: GELO }, align: "right" } },
        { text: "Exemplares", options: { bold: true, color: NAVY, fill: { color: GELO }, align: "right" } },
      ],
      ["Direito", { text: "821", options: { align: "right" } }, { text: "2.176", options: { align: "right" } }],
      ["Educação", { text: "378", options: { align: "right" } }, { text: "1.115", options: { align: "right" } }],
      ["Economia", { text: "370", options: { align: "right" } }, { text: "973", options: { align: "right" } }],
      ["Ciências sociais e sociologia", { text: "356", options: { align: "right" } }, { text: "937", options: { align: "right" } }],
      ["Administração", { text: "292", options: { align: "right" } }, { text: "1.287", options: { align: "right" } }],
    ],
    {
      x: 0.7, y: 4.6, w: 6.3, colW: [3.3, 1.5, 1.5],
      fontFace: SANS, fontSize: 12, color: TINTA,
      border: { type: "solid", color: LINHA, pt: 1 },
      rowH: 0.32, valign: "middle",
    }
  );

  s.addShape(pres.ShapeType.roundRect, {
    x: 7.4, y: 4.1, w: 5.25, h: 2.3, rectRadius: 0.12,
    fill: { color: "F7FAF7" }, line: { color: "C5E9CE", width: 1 },
  });
  s.addText("Relatórios emitidos entre 25/07/2025 e 02/03/2026. Nenhum dado foi inventado ou estimado: tudo vem dos arquivos da própria biblioteca.", {
    x: 7.75, y: 4.4, w: 4.6, h: 1.7, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 14, color: "1F6E30", lineSpacingMultiple: 1.2,
  });
  s.addNotes("12.240 é a contagem de exemplares distintos em cada publicação. Nas 32 áreas, os relatórios somam 15.087 linhas, porque repetem linhas do mesmo tombo. Um dos 33 arquivos era o relatório de Biologia em duplicidade, por isso são 32 áreas.");
}

/* ==================================================== 5. busca */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Busca que perdoa o erro", "Sem acento, sem maiúscula, e encontra até o que está escrito errado na fonte");
  tela(s, "03-busca.png", 0.7, 1.85, 7.6, 4.9);

  marcador(s, 8.7, 2.0);
  s.addText("Como funciona", {
    x: 9.05, y: 1.87, w: 3.8, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Atravessa título e autoria ao mesmo tempo.",
    "Vários termos funcionam como E lógico.",
    "Número procura também tombo e código.",
    "Buscar “chaui” acha “CONVITE ÁFILOSOFIA”, com o erro de digitação que veio do relatório.",
  ], 9.05, 2.4, 3.6, 13);
  s.addNotes("O dado original é preservado no banco; a busca é que resolve. Corrigir o acervo automaticamente seria alterar o registro da biblioteca.");
}

/* ==================================================== 6. QR */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "QR Code em cada estante", "Sugestão da própria bibliotecária, na entrevista");

  tela(s, "13-gestao-etiquetas.png", 0.7, 1.85, 7.3, 4.9);

  marcador(s, 8.4, 2.0);
  s.addText("Da estante para o celular", {
    x: 8.75, y: 1.87, w: 4.2, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Cada área tem o próprio QR, na cor da área.",
    "A bibliotecária baixa o arquivo e imprime.",
    "O aluno aponta o celular na prateleira de Direito e chega aos 821 títulos daquela área.",
    "Também serve para cartaz no balcão e no plano de ensino.",
  ], 8.75, 2.4, 4, 13);
  s.addNotes("O QR guarda o endereço público do catálogo já filtrado pela área. Depende de o sistema estar hospedado.");
}

/* ==================================================== 7. reserva */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Reserva com protocolo", "O elo entre o pedido no celular e o atendimento no balcão");
  tela(s, "09-gestao-fila.png", 0.7, 1.9, 7.5, 3.6);

  s.addShape(pres.ShapeType.roundRect, {
    x: 8.5, y: 1.9, w: 4.15, h: 1.5, rectRadius: 0.1,
    fill: { color: NAVY }, line: { color: NAVY, width: 0 },
  });
  s.addText("R260919-001", {
    x: 8.6, y: 2.15, w: 3.95, h: 0.6, isTextBox: true, margin: 0,
    fontFace: "Courier New", fontSize: 28, bold: true, color: BRANCO, align: "center",
  });
  s.addText("protocolo apresentado no balcão", {
    x: 8.6, y: 2.8, w: 3.95, h: 0.35, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 11, color: "C6CFF0", align: "center",
  });

  itens(s, [
    "Único no banco: dois pedidos simultâneos nunca recebem o mesmo número.",
    "A mesma obra não é reservada duas vezes pela mesma pessoa.",
    "A fila mostra nome, matrícula e curso, com o CPF mascarado.",
    "O balcão marca como entregue ou cancelada.",
  ], 8.5, 3.6, 4.15, 13);

  s.addText("A reserva não promete disponibilidade: os relatórios não trazem situação de empréstimo, então o sistema registra a intenção e entrega um número.", {
    x: 0.7, y: 5.75, w: 7.5, h: 0.9, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: MUDO, italic: true, lineSpacingMultiple: 1.15,
  });
  s.addNotes("Esse é o ponto em que o sistema encosta no atendimento presencial, sem prometer o que não pode cumprir.");
}

/* ==================================================== 8. entrada */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Entrada no sistema", "Uma conta por aluno, criada na mesma tela");
  tela(s, "16-login.png", 0.7, 1.85, 7.4, 4.6);

  marcador(s, 8.5, 2.0);
  s.addText("Como funciona", {
    x: 8.85, y: 1.87, w: 4, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "RA ou e-mail no mesmo campo: o aluno decora a matrícula da carteirinha, o e-mail institucional nem sempre.",
    "Entrar e criar conta em abas, sem trocar de página.",
    "Senha com mostrar e ocultar, e limite de cinco tentativas por identificador.",
    "Sem recuperação por e-mail: a tela manda ao balcão, que redefine a senha no painel.",
  ], 8.85, 2.4, 3.9, 12.5);

  s.addText("A senha nunca é gravada como texto: o banco guarda só o hash bcrypt.", {
    x: 0.7, y: 5.75, w: 7.4, h: 0.5, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: MUDO, italic: true,
  });
  s.addNotes("A tela foi desenhada em duas colunas, com a marca à esquerda e o formulário à direita. As cores saem das variáveis de tema, então a mesma tela acompanha os oito temas do sistema.");
}

/* ==================================================== 9. sessao */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Sair é sair", "O computador da biblioteca é compartilhado");
  tela(s, "17-login-criar-conta.png", 0.7, 1.85, 6.6, 4.6);

  marcador(s, 7.9, 2.0);
  s.addText("Proteção da sessão", {
    x: 8.25, y: 1.87, w: 4.5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Sair leva à tela de entrada, e não ao catálogo ainda identificado.",
    "Gestão e lista de interesse conferem a sessão: sem login, caem na entrada.",
    "Voltar pelo histórico depois de sair também cai na entrada, porque o navegador remonta a página do cache e a checagem se repete.",
    "Depois de entrar, a pessoa volta para a página que tentou abrir.",
  ], 8.25, 2.4, 4.4, 12.5);

  s.addText("O cadastro é o que dá dono ao pedido: um protocolo de reserva sem aluno não serve ao balcão.", {
    x: 0.7, y: 5.75, w: 6.6, h: 0.7, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: MUDO, italic: true, lineSpacingMultiple: 1.15,
  });
  s.addNotes("Sem essa guarda, o proximo aluno do terminal herdaria a sessao do anterior, inclusive no painel da biblioteca.");
}

/* ==================================================== 10. gestao */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Painel da biblioteca", "Dez seções, com acesso bloqueado no servidor");
  tela(s, "07-gestao-painel.png", 0.7, 1.85, 7.4, 4.5);

  marcador(s, 8.5, 2.0);
  s.addText("O que a equipe encontra", {
    x: 8.85, y: 1.87, w: 4, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Painel com os indicadores do acervo",
    "Gerenciar acervo, com busca e filtros",
    "Fila de retirada",
    "Alunos cadastrados",
    "Dashboard de buscas",
    "Avaliações do sistema",
    "Importar listas",
    "Relatórios",
    "Etiquetas e QR",
  ], 8.85, 2.4, 3.8, 13, 4.3);
  s.addNotes("Cada seção carrega os próprios dados quando é aberta.");
}

/* ==================================================== 11. relatorios */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "A resposta ao pedido da bibliotecária", "Demanda não atendida: o que os alunos procuram e o acervo não tem");
  tela(s, "12-gestao-relatorios.png", 0.7, 1.85, 7.6, 4.9);

  marcador(s, 8.7, 2.0);
  s.addText("Relatórios", {
    x: 9.05, y: 1.87, w: 3.8, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Toda busca é registrada, inclusive as que retornam zero.",
    "Termos mais pesquisados e publicações mais marcadas.",
    "Exportação em CSV para abrir no Excel.",
    "Todos agregados: nenhuma linha identifica um aluno.",
  ], 9.05, 2.4, 3.6, 13);
  s.addNotes("Este relatório é a resposta direta ao problema descrito na entrevista: saber o que os alunos procuram.");
}

/* ==================================================== dashboard */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Dashboard de buscas", "A procura dos alunos em gráficos, para a biblioteca decidir o que comprar");
  tela(s, "18-dashboard.png", 0.7, 1.85, 7.6, 4.9, "Período “Tudo”: 45 buscas registradas, 75,6% encontraram algum título");

  marcador(s, 8.7, 2.0);
  s.addText("O que ele mostra", {
    x: 9.05, y: 1.87, w: 3.8, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Buscas por dia e quantas não acharam nada.",
    "Termos mais pesquisados e demanda não atendida.",
    "Horário e dia da semana de maior uso.",
    "Áreas mais procuradas, por reservas e marcações.",
    "Gráficos feitos pelo próprio sistema, sem biblioteca externa, e que seguem os oito temas de cor.",
  ], 9.05, 2.4, 3.6, 13, 4.3);
  s.addNotes("Ajuste importante: a busca roda enquanto o aluno digita, então “c”, “ci”, “cie” virariam três buscas. O registro passou a gravar só o termo final, e as buscas feitas pela equipe da biblioteca não entram na conta.");
}

/* ==================================================== 12. acessibilidade */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Acessibilidade", "Oito temas de cor, tamanho de texto e navegação por teclado");
  tela(s, "06-tema-escuro.png", 0.7, 1.85, 7.4, 4.6);

  marcador(s, 8.5, 2.0);
  s.addText("Recursos", {
    x: 8.85, y: 1.87, w: 4, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Temas claro, escuro, noturno, âmbar, sépia, verde, lilás e alto contraste.",
    "Ajuste do tamanho do texto, lembrado pelo navegador.",
    "Atalho para o conteúdo e navegação por teclado.",
    "Anúncios para leitores de tela.",
    "Alvos de toque conforme a WCAG 2.2.",
  ], 8.85, 2.4, 3.8, 13);
  s.addNotes("Acessibilidade foi uma das quatro funcionalidades essenciais apontadas na entrevista.");
}

/* ==================================================== 13. importacao */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "De 33 PDFs a um banco pesquisável", "A importação presta contas do que leu");
  tela(s, "11-gestao-importacao.png", 0.7, 1.85, 7.3, 4.5);

  marcador(s, 8.4, 2.0);
  s.addText("Defeitos tratados na fonte", {
    x: 8.75, y: 1.87, w: 4.2, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Linhas de exemplar repetidas: 15.087 linhas para 12.240 exemplares distintos.",
    "Registros partidos por quebra de página.",
    "Títulos em duas linhas, sem rótulo na segunda.",
    "Ano não numérico, como [s.d] e (S.D).",
    "Reimportar a mesma área não duplica nada.",
  ], 8.75, 2.4, 4, 13);
  s.addNotes("A leitura dos 33 arquivos bate exatamente com o total declarado em cada relatório: divergência zero.");
}

/* ==================================================== 14. decisoes */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Três decisões que valem explicar", "Onde o dado real contrariou o projeto inicial");

  const blocos = [
    {
      t: "O tombo não é único",
      d: "Dez números de tombo pertencem a mais de uma publicação. Com a restrição global, o banco recusa a carga inteira. A unicidade passou a ser por publicação.",
    },
    {
      t: "O PDF precisou ser remontado",
      d: "A leitura padrão devolvia “79902ª11991”, com o tombo antes do número do exemplar. Reconstruímos linhas e colunas pelas coordenadas do texto.",
    },
    {
      t: "Não afirmamos disponibilidade",
      d: "Os relatórios dizem o que a biblioteca possui, não o que está emprestado. As telas falam em “exemplares no acervo” e remetem ao balcão.",
    },
  ];

  blocos.forEach((b, i) => {
    const x = 0.7 + i * 4.15;
    pres;
    const slide = s;
    slide.addShape(pres.ShapeType.roundRect, {
      x, y: 2.0, w: 3.85, h: 3.9, rectRadius: 0.12,
      fill: { color: BRANCO }, line: { color: LINHA, width: 1 },
      shadow: { type: "outer", angle: 90, blur: 10, offset: 2, opacity: 0.1, color: "0A1230" },
    });
    slide.addShape(pres.ShapeType.ellipse, {
      x: x + 0.3, y: 2.3, w: 0.42, h: 0.42,
      fill: { color: VERDE }, line: { color: VERDE, width: 0 },
    });
    slide.addText(String(i + 1), {
      x: x + 0.3, y: 2.33, w: 0.42, h: 0.36, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 15, bold: true, color: BRANCO, align: "center",
    });
    slide.addText(b.t, {
      x: x + 0.3, y: 2.95, w: 3.25, h: 0.75, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 17, bold: true, color: NAVY, lineSpacingMultiple: 1.05,
    });
    slide.addText(b.d, {
      x: x + 0.3, y: 3.75, w: 3.25, h: 1.95, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 13, color: TINTA, lineSpacingMultiple: 1.2,
    });
  });
  s.addNotes("Cada uma dessas decisões veio de conferir a documentação contra os arquivos reais.");
}

/* ==================================================== front-end e back-end */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Front-end e back-end", "Quem faz o quê, e onde cada parte mora no projeto");

  cartao(s, 0.7, 1.9, 5.9, 3.7, "Front-end: a parte que o aluno vê",
    "É a tela: botões, cores, campo de busca.\n" +
    "Roda no navegador, no celular ou no computador de quem usa.\n" +
    "Feito com HTML (estrutura), CSS (visual) e JavaScript (ação).\n" +
    "No projeto: pasta publico/.\n" +
    "Como num restaurante: é o salão, com o cardápio e a mesa.");
  cartao(s, 6.75, 1.9, 5.9, 3.7, "Back-end: a parte que o aluno não vê",
    "É o programa que pensa: faz a busca, confere a senha, grava a reserva.\n" +
    "Roda no servidor, feito em Node.js.\n" +
    "É o único que conversa com o banco de dados.\n" +
    "No projeto: pasta src/.\n" +
    "Como num restaurante: é a cozinha.", true);

  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 5.8, w: 11.95, h: 1.05, rectRadius: 0.1,
    fill: { color: "F7FAF7" }, line: { color: "C5E9CE", width: 1 },
  });
  s.addText("API é o garçom: leva o pedido do salão até a cozinha e traz a resposta, escrita em JSON.\nBanco de dados é a despensa: onde tudo fica guardado.", {
    x: 1.0, y: 5.9, w: 11.4, h: 0.85, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 15, bold: true, color: "1F6E30", valign: "middle",
    lineSpacingMultiple: 1.2,
  });
  s.addNotes("Se perguntarem por que separar: o front-end pode mudar de aparência sem mexer nas regras, e as regras ficam num lugar só, protegidas. O aluno nunca tem acesso direto ao banco.");
}

/* ==================================================== caminho de uma busca */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "O caminho de uma busca", "O que acontece entre o clique do aluno e a lista na tela");

  const passos = [
    { n: "1", t: "Front-end", d: "O aluno digita “chaui” e clica em Buscar.", x: 0.7 },
    { n: "2", t: "API", d: "O navegador envia o pedido GET /api/publicacoes?q=chaui.", x: 3.8 },
    { n: "3", t: "Back-end e banco", d: "O servidor consulta o PostgreSQL, monta a lista e registra a busca.", x: 6.9 },
    { n: "4", t: "Front-end", d: "A resposta volta em JSON e a tela desenha os cartões dos livros.", x: 10.0 },
  ];
  passos.forEach((p) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: p.x, y: 2.3, w: 2.65, h: 3.0, rectRadius: 0.12,
      fill: { color: GELO }, line: { color: LINHA, width: 1 },
    });
    s.addShape(pres.ShapeType.ellipse, {
      x: p.x + 0.25, y: 2.55, w: 0.5, h: 0.5, fill: { color: VERDE }, line: { color: VERDE, width: 0 },
    });
    s.addText(p.n, {
      x: p.x + 0.25, y: 2.6, w: 0.5, h: 0.4, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 16, bold: true, color: BRANCO, align: "center",
    });
    s.addText(p.t, {
      x: p.x + 0.25, y: 3.2, w: 2.2, h: 0.4, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 16, bold: true, color: NAVY,
    });
    s.addText(p.d, {
      x: p.x + 0.25, y: 3.7, w: 2.2, h: 1.4, isTextBox: true, margin: 0, valign: "top",
      fontFace: SANS, fontSize: 13, color: TINTA, lineSpacingMultiple: 1.2,
    });
  });
  [3.4, 6.5, 9.6].forEach((x) => {
    s.addShape(pres.ShapeType.line, {
      x, y: 3.8, w: 0.35, h: 0,
      line: { color: VERDE, width: 2.5, endArrowType: "triangle" },
    });
  });

  s.addText("Tudo isso leva uma fração de segundo. O aluno só percebe a tela mudando.", {
    x: 0.7, y: 5.75, w: 11.95, h: 0.5, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 14, color: MUDO, italic: true, align: "center",
  });
  s.addNotes("Serve para qualquer ação do sistema: reservar, entrar, importar. Sempre é o front-end pedindo, a API levando, o back-end decidindo e o banco guardando.");
}

/* ==================================================== API e JSON */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "O que é a API e o que é JSON", "Respostas reais do Acervo+, copiadas do sistema em funcionamento");

  marcador(s, 0.7, 1.95);
  s.addText("API", {
    x: 1.05, y: 1.82, w: 5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Conjunto de endereços que o servidor oferece para o front-end pedir dados.",
    "Estilo REST: o verbo diz a ação. GET lê, POST cria, PATCH altera, DELETE apaga.",
    "Exemplo: GET /api/publicacoes?q=chaui devolve a lista de títulos da busca.",
  ], 0.7, 2.35, 5.3, 13, 1.9);

  marcador(s, 0.7, 4.55);
  s.addText("JSON", {
    x: 1.05, y: 4.42, w: 5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Formato de texto com pares chave e valor, legível por pessoas e por qualquer linguagem.",
    "É o que viaja entre servidor e navegador. O banco guarda em tabelas, não em JSON.",
  ], 0.7, 4.95, 5.3, 13, 1.7);

  s.addShape(pres.ShapeType.roundRect, {
    x: 6.3, y: 1.85, w: 6.35, h: 4.85, rectRadius: 0.1,
    fill: { color: NAVY_FUNDO }, line: { color: NAVY_FUNDO, width: 0 },
  });
  s.addText(
    [
      { text: "GET /api/estatisticas", options: { color: VERDE, bold: true, breakLine: true } },
      { text: '{ "publicacoes": 3815,', options: { color: BRANCO, breakLine: true } },
      { text: '  "exemplares": 12240,', options: { color: BRANCO, breakLine: true } },
      { text: '  "areas": 32, ... }', options: { color: BRANCO, breakLine: true } },
      { text: " ", options: { breakLine: true } },
      { text: "GET /api/publicacoes?q=chaui", options: { color: VERDE, bold: true, breakLine: true } },
      { text: '{ "itens": [ {', options: { color: BRANCO, breakLine: true } },
      { text: '    "id": 19,', options: { color: BRANCO, breakLine: true } },
      { text: '    "titulo": "CONVITE À FILOSOFIA",', options: { color: BRANCO, breakLine: true } },
      { text: '    "autor": "CHAUI, MARILENA",', options: { color: BRANCO, breakLine: true } },
      { text: '    "ano": "2003", "edicao": "13ª",', options: { color: BRANCO, breakLine: true } },
      { text: '    "area": "FILOSOFIA",', options: { color: BRANCO, breakLine: true } },
      { text: '    "exemplares": 3', options: { color: BRANCO, breakLine: true } },
      { text: "  }, ... ] }", options: { color: BRANCO, breakLine: true } },
      { text: " ", options: { breakLine: true } },
      { text: "(alguns campos foram omitidos para caber no slide)", options: { color: "8E9BC8", italic: true } },
    ],
    {
      x: 6.6, y: 2.1, w: 5.8, h: 4.4, isTextBox: true, margin: 0,
      fontFace: "Consolas", fontSize: 13, valign: "top", lineSpacingMultiple: 1.1,
    }
  );
  s.addNotes("Onde as APIs ficam salvas: no código, em src/rotas/, um arquivo por assunto (publicacoes.js, auth.js, reservas.js...). Elas não são um arquivo JSON parado; são funções do Node que, a cada pedido, consultam o PostgreSQL e montam a resposta em JSON. Os dados mesmos ficam no banco.");
}

/* ==================================================== rotas da API */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "As rotas da API", "31 rotas em 9 arquivos, todas sob o prefixo /api. O bloqueio é feito no servidor");

  tabela(s, ["Assunto", "Rotas", "Quem acessa"], [
    ["Consulta", "GET publicacoes, publicacoes/:id, areas, areas/:id/qr.svg, capas, estatisticas, cursos", "Qualquer pessoa"],
    ["Avaliação", "POST avaliacoes · GET relatorios/avaliacoes", "Qualquer pessoa envia; só a biblioteca lê"],
    ["Conta", "POST auth/registrar, auth/login · GET auth/eu · POST auth/logout", "Público, exceto sair (exige sessão)"],
    ["Interesses", "GET, POST interesses · DELETE interesses/:id", "Aluno logado"],
    ["Reservas", "POST, GET reservas · DELETE reservas/:id", "Aluno logado"],
    ["Fila de retirada", "GET reservas/fila · PATCH reservas/:id", "Bibliotecário ou admin"],
    ["Importação", "POST, GET importacoes · GET importacoes/:id", "Bibliotecário ou admin"],
    ["Relatórios", "GET relatorios/resumo, mais-buscados, buscas-sem-resultado, interesses, dashboard-buscas", "Bibliotecário ou admin"],
    ["Usuários", "GET usuarios · PATCH usuarios/:id", "Bibliotecário lista; só o admin altera"],
  ], 0.7, 1.95, [2.0, 6.6, 3.35], 11.5, 0.44);

  s.addText("Além dessas, GET /api/saude confirma que o servidor e o banco estão de pé. Erro 401 significa “entre na conta”; 403 significa “sua conta não pode fazer isto”.", {
    x: 0.7, y: 6.55, w: 11.95, h: 0.55, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12, color: MUDO, italic: true,
  });
  s.addNotes("Os arquivos ficam em src/rotas. A regra de acesso está em src/middleware/permissao.js: exigirLogin, exigirAluno e exigirBiblioteca. Esconder um botão na tela não protege nada; por isso a checagem é feita no servidor, em cada rota.");
}

/* ==================================================== tecnologias */
{
  const s = novoSlide();
  tituloSecao(s, "Tecnologias usadas", "O que cada peça faz e por que está no projeto");

  tabela(s, ["Tecnologia", "Versão", "Para que serve"], [
    ["Node.js", "20 ou mais (aqui, 24)", "Executa o JavaScript no servidor, fora do navegador"],
    ["Express", "4.22", "Cria as rotas /api e entrega os arquivos da pasta publico/"],
    ["PostgreSQL", "17", "Banco relacional: acervo, usuários, reservas, buscas e avaliações"],
    ["pg", "8.23", "Conecta o Node ao PostgreSQL, com consultas parametrizadas"],
    ["express-session e connect-pg-simple", "1.19 e 10.0", "Sessão de login, guardada na tabela sessions do banco"],
    ["bcrypt", "5.1", "Transforma a senha em hash; a senha em texto nunca é gravada"],
    ["pdf-parse e csv-parse", "1.1 e 5.6", "Leem os 33 relatórios em PDF e listas em CSV"],
    ["multer e qrcode", "1.4 e 1.5", "Recebem o arquivo da importação e geram o QR Code de cada área"],
    ["compression", "1.7", "Compacta as respostas: o CSS cai de 46 KB para 11 KB no celular"],
    ["Git e GitHub", "—", "Histórico de cada mudança, com o motivo, e cópia do código"],
  ], 0.7, 1.9, [3.1, 2.2, 6.65], 12, 0.47);
  s.addNotes("Front-end sem biblioteca nenhuma: HTML, CSS e JavaScript puro. As versões são as declaradas no package.json; a do Node é a instalada neste computador. O banco começou em MariaDB e foi migrado para PostgreSQL em outubro, por ser o banco usado nas disciplinas e o oferecido por serviços de hospedagem gratuitos; a contagem de registros foi conferida tabela a tabela.");
}

/* ==================================================== banco */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Banco de dados", "13 tabelas no PostgreSQL 17, em UTF-8 para guardar acentos sem perda");

  tabela(s, ["Tabela", "O que guarda"], [
    ["area", "As 32 áreas do conhecimento, com a cor de cada uma"],
    ["publicacao", "Cada título: autor, ano, edição, área"],
    ["exemplar", "Cada cópia física, identificada pelo tombo"],
    ["usuario", "Alunos e equipe, com perfil aluno, bibliotecário ou admin"],
    ["reserva", "Pedidos com protocolo, como R260919-001"],
    ["interesse", "Publicações que o aluno marcou"],
  ], 0.7, 1.95, [2.0, 4.0], 12, 0.5);
  tabela(s, ["Tabela", "O que guarda"], [
    ["busca_log", "Toda busca feita, inclusive as sem resultado"],
    ["importacao", "Cada arquivo lido: área, data e contagens"],
    ["curso e curso_area", "Cursos e as áreas ligadas a eles"],
    ["circulacao", "Empréstimos: existe, mas está vazia"],
    ["avaliacao", "Respostas anônimas do questionário"],
    ["sessions", "As sessões de login ativas"],
  ], 6.95, 1.95, [2.1, 3.6], 12, 0.5);

  s.addText("Scripts em sql/: 01_schema cria as tabelas; 02_seed e 04_seed_cursos trazem os dados iniciais. O acervo entra pela importação dos PDFs, e uma cópia do banco leva tudo para outro computador.", {
    x: 0.7, y: 6.0, w: 11.95, h: 0.7, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12.5, color: MUDO, italic: true, lineSpacingMultiple: 1.15,
  });
  s.addNotes("A tabela circulacao existe para o dia em que a biblioteca fornecer o relatório de empréstimos; hoje está vazia, por isso o sistema não afirma disponibilidade.");
}

/* ==================================================== 15. arquitetura */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Arquitetura", "Três camadas, sem o navegador falar direto com o banco");

  const caixas = [
    { t: "Navegador", d: "HTML, CSS e JavaScript puro\nSem framework, sem build", x: 0.9 },
    { t: "Servidor Node.js", d: "Express, API em /api\nSessão, permissões e importação", x: 5.0 },
    { t: "Banco de dados", d: "PostgreSQL 17\nAcervo, usuários e registros de uso", x: 9.1 },
  ];
  caixas.forEach((c) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: c.x, y: 2.5, w: 3.35, h: 1.9, rectRadius: 0.12,
      fill: { color: c.x === 5.0 ? NAVY : GELO },
      line: { color: c.x === 5.0 ? NAVY : LINHA, width: 1 },
    });
    s.addText(c.t, {
      x: c.x + 0.25, y: 2.75, w: 2.85, h: 0.45, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 18, bold: true,
      color: c.x === 5.0 ? BRANCO : NAVY, align: "center",
    });
    s.addText(c.d, {
      x: c.x + 0.25, y: 3.25, w: 2.85, h: 0.9, isTextBox: true, margin: 0,
      fontFace: SANS, fontSize: 12, color: c.x === 5.0 ? "C6CFF0" : MUDO,
      align: "center", lineSpacingMultiple: 1.15,
    });
  });

  [4.35, 8.45].forEach((x) => {
    s.addShape(pres.ShapeType.line, {
      x, y: 3.45, w: 0.62, h: 0,
      line: { color: VERDE, width: 2.5, endArrowType: "triangle", beginArrowType: "triangle" },
    });
  });

  s.addText("O navegador não fala com o banco: a senha ficaria visível no código da página, e qualquer pessoa poderia apagar o acervo.", {
    x: 0.9, y: 4.9, w: 11.55, h: 0.6, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 14, color: TINTA, align: "center",
  });
  s.addText("Cada busca de cada aluno cai na mesma tabela. É isso que permite à biblioteca enxergar a demanda, o que o protótipo de arquivo único não fazia.", {
    x: 0.9, y: 5.55, w: 11.55, h: 0.6, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 14, color: MUDO, align: "center", italic: true,
  });
  s.addNotes("No computador da equipe, localhost só existe na máquina que executa o servidor; nos primeiros testes, um túnel gratuito criou um link temporário para ela. Hoje o mesmo servidor está hospedado no Render, com o banco no Neon, em endereço fixo: acervo-ciesa.onrender.com.");
}

/* ==================================================== validacao */
{
  const s = novoSlide();
  tituloSecao(s, "Validação com a biblioteca", "29 de outubro de 2026, com a bibliotecária Sônia Raimunda de Freitas Gaspar");
  tela(s, "22-biblioteca-balcao.jpg", 0.7, 1.9, 5.2, 3.9, "O balcão, onde o aluno apresenta o protocolo de reserva");

  marcador(s, 6.3, 2.05);
  s.addText("Termo de validação: os 4 itens confirmados", {
    x: 6.65, y: 1.92, w: 6, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 16, bold: true, color: NAVY,
  });
  itens(s, [
    "O projeto atende a uma necessidade real da biblioteca.",
    "Os dados vêm dos relatórios emitidos pela própria biblioteca.",
    "O sistema foi apresentado a ela pela equipe.",
    "Autoriza citar a biblioteca e usar as fotos do espaço.",
  ], 6.65, 2.4, 6.0, 13, 1.9);

  marcador(s, 6.3, 4.45);
  s.addText("Questionário: “sim” em todas as perguntas", {
    x: 6.65, y: 4.32, w: 6, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 16, bold: true, color: NAVY,
  });
  s.addText("Atende às necessidades da entrevista, a busca facilita, a reserva funcionaria no balcão, os relatórios ajudariam a decidir compras e a biblioteca usaria o sistema quando abrir ao público.", {
    x: 6.65, y: 4.8, w: 6.0, h: 1.1, isTextBox: true, margin: 0, valign: "top",
    fontFace: SANS, fontSize: 13, color: TINTA, lineSpacingMultiple: 1.15,
  });

  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 6.2, w: 11.95, h: 0.75, rectRadius: 0.1,
    fill: { color: "F7FAF7" }, line: { color: "C5E9CE", width: 1 },
  });
  s.addText("Avaliação dela: “muito bom”, “muito intuitivo”, “satisfatório” e “muito prático”.", {
    x: 1.0, y: 6.25, w: 11.4, h: 0.65, isTextBox: true, margin: 0, valign: "middle", align: "center",
    fontFace: SERIF, fontSize: 18, italic: true, color: "1F6E30",
  });
  s.addNotes("O termo e o questionário assinados estão nos Anexos A e B do projeto escrito. Na pergunta sobre o que mudaria, a resposta registrada foi “sim”, sem dizer o quê; isso está relatado assim no documento.");
}

/* ==================================================== avaliacao dos usuarios */
{
  const s = novoSlide();
  tituloSecao(s, "Avaliação por quem usa", "Questionário anônimo dentro do próprio sistema, aberto a qualquer pessoa pelo link");
  tela(s, "20-avaliar-celular.png", 0.7, 1.85, 2.6, 5.0);
  tela(s, "19-avaliacoes.png", 3.55, 1.85, 4.9, 3.2, "O painel soma as respostas sozinho");

  if (AVALIACAO) {
    const a = AVALIACAO;
    const pct = (parte, todo) => (todo ? Math.round((parte / todo) * 100) + "%" : "—");
    cartaoNumero(s, 8.75, 1.9, 1.9, String(a.n), "avaliações");
    cartaoNumero(s, 10.8, 1.9, 1.85, a.nota.toLocaleString("pt-BR"), "nota média (1 a 5)");
    tabela(s, ["Pergunta", "Sim"], [
      ["Achou o livro sem ajuda", pct(a.sem_ajuda, a.n)],
      ["Busca e filtros ajudaram", pct(a.busca, a.n)],
      ["Fácil pelo celular", pct(a.celular, a.usou_celular)],
      ["Entendeu a reserva", pct(a.reserva, a.n)],
      ["Consultaria antes de ir", pct(a.consultaria, a.n)],
      ["Sem vínculo com o CIESA", a.externos + " de " + a.n],
    ], 8.75, 3.65, [2.85, 1.05], 11.5, 0.42);
  } else {
    s.addShape(pres.ShapeType.roundRect, {
      x: 8.75, y: 1.9, w: 3.9, h: 3.1, rectRadius: 0.12,
      fill: { color: "FFF8E8" }, line: { color: "EFD9A6", width: 1 },
    });
    s.addText("Questionário no ar desde a semana final. A coleta não foi concluída a tempo: as respostas que chegarem aparecem ao vivo no painel.", {
      x: 9.05, y: 2.1, w: 3.3, h: 2.7, isTextBox: true, margin: 0, valign: "middle",
      fontFace: SANS, fontSize: 15, bold: true, color: "6B4E13", lineSpacingMultiple: 1.2,
    });
  }

  itens(s, [
    "Pede só o vínculo com o CIESA, nunca nome ou documento.",
    "Separa a comunidade acadêmica da comunidade externa.",
    "Tarefa real: achar um livro sem ajuda, depois responder.",
  ], 3.55, 5.45, 9.1, 13, 1.5);
  s.addNotes("A orientadora pediu números reais de participantes, e não estimativa: este questionário responde a isso. Ele também pergunta as dificuldades e as sugestões, que entram no projeto escrito. Um mesmo aparelho só envia cinco respostas por hora, para ninguém encher o resultado.");
}

/* ==================================================== testes e ajustes */
{
  const s = novoSlide();
  tituloSecao(s, "Testado por outras pessoas, ajustado pelos testes", "Como o sistema saiu do computador da equipe para o celular de quem testou");

  cartao(s, 0.7, 1.9, 3.85, 4.2, "Link público temporário",
    "Nos primeiros testes, o sistema rodava no computador da equipe.\n" +
    "Um túnel gratuito (Cloudflare, ou localhost.run como reserva) cria um link que abre em qualquer celular.\n" +
    "Um atalho de dois cliques liga tudo e copia a mensagem pronta para o WhatsApp, com QR Code.");
  cartao(s, 4.75, 1.9, 3.85, 4.2, "O problema no teste",
    "No celular, com 4G, a página demorou e chegou sem o visual: o arquivo de estilo, de 46 KB, não terminava de chegar pelo túnel.\n" +
    "Cada busca ainda pedia até 20 capas de livro que não existem.");
  cartao(s, 8.8, 1.9, 3.85, 4.2, "O ajuste feito",
    "O servidor passou a compactar as respostas: 46 KB viraram 11 KB, e o script principal, de 25 KB, virou 8 KB.\n" +
    "As capas só são pedidas quando existem.\n" +
    "No mesmo teste, a página passou a abrir completa.", true);

  s.addText("Segunda mudança, vinda da orientadora: o questionário em papel virou uma página do sistema, com resultados somados no painel.", {
    x: 0.7, y: 6.3, w: 11.95, h: 0.5, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13.5, color: MUDO, italic: true, align: "center",
  });
  s.addNotes("Este slide mostra a relação entre avaliação e mudança: o que o teste revelou e o que foi feito por causa dele. Mudanças vindas das respostas do questionário entram aqui depois da coleta.");
}

/* ==================================================== resultados */
{
  const s = novoSlide();
  tituloSecao(s, "Resultados: o que já foi alcançado e o que se espera", "Publicado para testes não é o mesmo que implantado pelo CIESA");

  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 1.95, w: 5.9, h: 4.75, rectRadius: 0.12,
    fill: { color: "F7FAF7" }, line: { color: "C5E9CE", width: 1 },
  });
  s.addText("Alcançado", {
    x: 1.05, y: 2.2, w: 5.2, h: 0.45, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 18, bold: true, color: "1F6E30",
  });
  itens(s, [
    "Base com 3.815 títulos e 12.240 exemplares, com as falhas dos relatórios documentadas.",
    "Sistema funcional e publicado: consulta, reserva, painel, dashboard e avaliação.",
    "Validação assinada pela bibliotecária responsável.",
    "No ar em endereço fixo, acervo-ciesa.onrender.com, testado no celular e ajustado.",
  ], 1.05, 2.8, 5.2, 13.5, 3.8);

  s.addShape(pres.ShapeType.roundRect, {
    x: 6.75, y: 1.95, w: 5.9, h: 4.75, rectRadius: 0.12,
    fill: { color: GELO }, line: { color: LINHA, width: 1 },
  });
  s.addText("Esperado após a implantação", {
    x: 7.1, y: 2.2, w: 5.2, h: 0.45, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 18, bold: true, color: NAVY,
  });
  itens(s, [
    "Alunos consultando o acervo antes de ir à biblioteca.",
    "A biblioteca decidindo compras pela demanda não atendida.",
    "QR Codes nas estantes levando à área certa do catálogo.",
    "Uso pelo público externo, no endereço definido pela instituição.",
  ], 7.1, 2.8, 5.2, 13.5, 3.8);
  s.addNotes("Hoje o sistema está no ar em acervo-ciesa.onrender.com, num plano gratuito (aplicação no Render, banco no Neon), e abre sem o computador da equipe. Ainda não está implantado pelo CIESA: domínio próprio, cópia de segurança e responsável pela manutenção são decisões da instituição.");
}

/* ==================================================== 16. limitacoes */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Limitações e próximos passos", "O que falta não se resolve escrevendo mais código");

  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 2.0, w: 5.9, h: 4.1, rectRadius: 0.12,
    fill: { color: "FFF8E8" }, line: { color: "EFD9A6", width: 1 },
  });
  s.addText("Faltam dados que só a biblioteca tem", {
    x: 1.05, y: 2.3, w: 5.2, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: "6B4E13",
  });
  itens(s, [
    "Situação de empréstimo, para exibir disponibilidade real.",
    "Bibliografia por curso e disciplina, das coordenações.",
    "Nove áreas ainda não recebidas, entre elas Criminologia, Geografia e Publicidade.",
  ], 1.05, 2.85, 5.2, 13);

  s.addShape(pres.ShapeType.roundRect, {
    x: 6.9, y: 2.0, w: 5.75, h: 4.1, rectRadius: 0.12,
    fill: { color: GELO }, line: { color: LINHA, width: 1 },
  });
  s.addText("Próximos passos", {
    x: 7.25, y: 2.3, w: 5.05, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Levar a hospedagem para a instituição: domínio próprio, cópia de segurança e responsável.",
    "Concluir a coleta de avaliações e ajustar o sistema a partir delas.",
    "Solicitar relatório de circulação: a tabela já existe, vazia.",
    "Obter a bibliografia por curso das coordenações.",
  ], 7.25, 2.85, 5.05, 13);
  s.addNotes("Separar o que é gap de código do que é gap de dado foi o que permitiu priorizar.");
}

/* ==================================================== perguntas: seguranca */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Se perguntarem: segurança", "Respostas curtas, todas conferidas no código");

  tabela(s, ["Pergunta", "Resposta"], [
    ["Como a senha é guardada?", "Só o hash bcrypt vai ao banco. Nem a equipe consegue ler a senha."],
    ["E injeção de SQL?", "Toda consulta usa parâmetros; nenhuma é montada juntando texto do usuário."],
    ["Como o login se mantém?", "Cookie de sessão httpOnly e sameSite=lax, com o registro no banco. Dura 12 horas."],
    ["E tentativas de adivinhar a senha?", "Limite de cinco tentativas por identificador."],
    ["O aluno acessa área da equipe?", "Não. O servidor confere o perfil em cada rota, não só a tela."],
    ["E o CPF?", "É mascarado na fila de retirada. Os relatórios são agregados e não identificam o aluno."],
    ["Onde ficam senha do banco e segredo?", "No arquivo .env, fora do Git e fora do código."],
  ], 0.7, 1.9, [3.7, 8.25], 12.5, 0.6);
  s.addNotes("Ao publicar na internet, é obrigatório usar HTTPS. O cookie já muda para secure quando NODE_ENV=production.");
}

/* ==================================================== perguntas: projeto */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Se perguntarem: o projeto", "Respostas curtas sobre dados, limites e futuro");

  tabela(s, ["Pergunta", "Resposta"], [
    ["De onde vêm os dados?", "De 33 relatórios em PDF emitidos pela biblioteca, entre 25/07/2025 e 02/03/2026."],
    ["Por que mais linhas que exemplares?", "Os relatórios repetem o mesmo tombo: 15.087 linhas viram 12.240 exemplares distintos."],
    ["Mostra se o livro está disponível?", "Não. Os relatórios não trazem empréstimo. A reserva é um pedido; o balcão confere."],
    ["Está na internet?", "Sim, em acervo-ciesa.onrender.com, em plano gratuito. Ainda não é uma implantação oficial do CIESA."],
    ["Por que PostgreSQL?", "É o banco das disciplinas e o oferecido por hospedagens gratuitas. A migração conferiu cada tabela."],
    ["O que falta?", "Hospedagem institucional, situação de empréstimo e bibliografia por curso, que dependem do CIESA."],
    ["Quem pediu isso?", "A bibliotecária Mara Bacury, em entrevista; a validação foi com Sônia Gaspar, que assumiu o setor."],
  ], 0.7, 1.9, [3.7, 8.25], 12.5, 0.6);
  s.addNotes("Se a pergunta fugir dessa lista, o manual técnico Acervo-Mais-Documentacao.docx e o artigo têm o detalhe.");
}

/* ==================================================== perguntas: extensao */
if (!CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Se perguntarem: a extensão", "Respostas curtas sobre comunidade, avaliação e impacto");

  tabela(s, ["Pergunta", "Resposta"], [
    ["A biblioteca é comunidade externa?", "Ela é do CIESA, mas externa ao curso e à equipe: é a parceira que atende o público e validou o sistema."],
    ["Quem é o público externo?", "Pessoas sem vínculo com o CIESA. O questionário pergunta o vínculo, e isso aparece nos resultados."],
    ["Quantos participaram?", "Duas bibliotecárias, a equipe e alguns professores no teste. O questionário está no ar e soma quem responder."],
    ["Como sabem que as respostas são reais?", "Vêm de uma página do sistema, gravadas no banco, com limite de envios por aparelho."],
    ["O que mudou por causa dos testes?", "Compactação das respostas e capas pedidas só quando existem: a página passou a abrir no 4G."],
    ["Qual a dimensão social?", "Transformar a procura individual por um livro em dado coletivo para a biblioteca decidir compras."],
    ["Qual ODS?", "ODS 4, Educação de Qualidade, e ODS 10, Redução das Desigualdades."],
  ], 0.7, 1.9, [3.7, 8.25], 12.5, 0.6);
  s.addNotes("Base normativa: Resolução CNE/CES nº 7/2018, art. 7º. Se pedirem a política de extensão do CIESA, dizer que o projeto seguiu a resolução nacional e a orientação da professora.");
}

/* ==================================================== curta: roteiro da demonstracao */
if (CURTA) {
  const s = novoSlide();
  tituloSecao(s, "Demonstração ao vivo", "O sistema funcionando, do celular do aluno ao balcão da biblioteca");

  const passos = [
    ["1", "Celular no QR Code", "Abrir o catálogo apontando a câmera."],
    ["2", "Buscar “chaui”", "Sem acento, encontra Chauí."],
    ["3", "Filtrar", "Por curso e por área do conhecimento."],
    ["4", "Ficha do livro", "Exemplares e números de tombo."],
    ["5", "Reservar", "Entrar e receber o protocolo."],
    ["6", "Fila de retirada", "O protocolo chega ao balcão: “Entregue”."],
    ["7", "Dashboard", "O que foi buscado e o que não foi encontrado."],
    ["8", "Avaliar", "Quem quiser responde no próprio celular."],
  ];
  passos.forEach(([n, t, d], i) => {
    const col = i % 4, lin = Math.floor(i / 4);
    const x = 0.7 + col * 3.04, y = 2.0 + lin * 2.25;
    const biblioteca = i >= 5 && i <= 6;
    s.addShape(pres.ShapeType.roundRect, {
      x, y, w: 2.88, h: 2.0, rectRadius: 0.12,
      fill: { color: biblioteca ? NAVY : GELO }, line: { color: biblioteca ? NAVY : LINHA, width: 1 },
    });
    s.addShape(pres.ShapeType.ellipse, { x: x + 0.22, y: y + 0.22, w: 0.5, h: 0.5, fill: { color: VERDE }, line: { color: VERDE, width: 0 } });
    s.addText(n, { x: x + 0.22, y: y + 0.27, w: 0.5, h: 0.4, isTextBox: true, margin: 0, fontFace: SANS, fontSize: 16, bold: true, color: BRANCO, align: "center" });
    s.addText(t, { x: x + 0.85, y: y + 0.25, w: 1.9, h: 0.45, isTextBox: true, margin: 0, fontFace: SANS, fontSize: 15, bold: true, color: biblioteca ? BRANCO : NAVY, valign: "middle" });
    s.addText(d, { x: x + 0.22, y: y + 0.9, w: 2.45, h: 0.95, isTextBox: true, margin: 0, valign: "top", fontFace: SANS, fontSize: 13, color: biblioteca ? "C6CFF0" : TINTA, lineSpacingMultiple: 1.15 });
  });
  s.addText("Claro: o que o aluno faz no celular · Escuro: o que a biblioteca vê no painel", {
    x: 0.7, y: 6.6, w: 11.95, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12.5, color: MUDO, italic: true, align: "center",
  });
  s.addNotes("Antes de começar: abrir acervo-ciesa.onrender.com no navegador uns minutos antes (o plano gratuito dorme e leva cerca de 50 segundos para acordar), notebook na tomada, conta de aluno à mão para a reserva e login admin@ciesa.br para o painel. Se a internet cair, usar o atalho “abrir sistema”: tudo funciona no notebook, com o banco local, e só o celular fica de fora.");
}

/* PNG do QR Code em data URL. A biblioteca qrcode so gera imagem de forma
   assincrona, e este gerador monta os slides em sequencia: roda num processo
   a parte, como a consulta ao banco. Sem a biblioteca, o slide sai sem o QR. */
function qrCodePng(texto) {
  const codigo = `require("qrcode").toDataURL(${JSON.stringify(texto)}, {
    errorCorrectionLevel: "M", margin: 2, width: 600,
    color: { dark: "#0E1B3DFF", light: "#FFFFFFFF" },
  }).then((u) => process.stdout.write(u));`;
  try {
    return require("node:child_process").execFileSync(process.execPath, ["-e", codigo],
      { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15000 });
  } catch (e) {
    return null;
  }
}

/* ==================================================== curta: chamada para o sistema */
if (CURTA) {
  const s = novoSlide();
  s.background = { color: NAVY_FUNDO };
  marcador(s, 1.0, 1.75);
  s.addText("DEMONSTRAÇÃO AO VIVO", {
    x: 1.35, y: 1.6, w: 8, h: 0.45, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 15, bold: true, color: VERDE, charSpacing: 2,
  });
  s.addText("Agora, o Acervo+ funcionando.", {
    x: 1.0, y: 2.3, w: 11.3, h: 1.2, isTextBox: true, margin: 0,
    fontFace: SERIF, fontSize: 46, bold: true, color: BRANCO,
  });
  s.addText("Vamos abrir o sistema para um teste visual. Peguem o celular e apontem para o QR Code: quem quiser pode procurar um livro junto com a gente.", {
    x: 1.0, y: 3.75, w: 10.3, h: 1.1, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 19, color: "C6CFF0", lineSpacingMultiple: 1.2,
  });
  /* QR Code fixo para o site hospedado: a banca aponta o celular para o slide */
  const qr = qrCodePng(SITE);
  if (qr) {
    s.addImage({ data: qr, x: 10.67, y: 1.33, w: 1.83, h: 1.83, altText: "QR Code que abre " + SITE });
    s.addText(SITE.replace("https://", ""), {
      x: 10.25, y: 3.22, w: 2.67, h: 0.3, isTextBox: true, margin: 0, align: "center",
      fontFace: SANS, fontSize: 12, color: "C6CFF0",
    });
  }
  s.addShape(pres.ShapeType.roundRect, {
    x: 1.0, y: 5.3, w: 11.3, h: 0.95, rectRadius: 0.12,
    fill: { color: "16285A" }, line: { color: "2C4486", width: 1 },
  });
  s.addText("Celular: buscar, filtrar e reservar   ·   Notebook: fila de retirada e dashboard   ·   No fim: “Avalie o Acervo+”", {
    x: 1.25, y: 5.38, w: 10.8, h: 0.8, isTextBox: true, margin: 0, valign: "middle", align: "center",
    fontFace: SANS, fontSize: 15, bold: true, color: BRANCO,
  });
  s.addNotes("Deixar a banca apontar o celular para o QR Code deste slide, que abre acervo-ciesa.onrender.com. Depois trocar para o navegador (Alt+Tab), já aberto no site, e seguir os 8 passos do slide anterior. Ao terminar, voltar à apresentação no slide final, para as perguntas.");
}

/* ==================================================== 17. fechamento */
{
  const s = novoSlide();
  s.background = { color: NAVY_FUNDO };

  s.addText("O acervo existe. Faltava enxergá-lo.", {
    x: 1.0, y: 2.5, w: 11.3, h: 1.1, isTextBox: true, margin: 0,
    fontFace: SERIF, fontSize: 40, bold: true, color: BRANCO,
  });
  s.addText("3.815 títulos e 12.240 exemplares que a biblioteca já tinha, agora pesquisáveis pelo celular do aluno, com a biblioteca enxergando o que ele procura.", {
    x: 1.0, y: 3.75, w: 9.8, h: 1.0, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, color: "C6CFF0", lineSpacingMultiple: 1.2,
  });

  marcador(s, 1.0, 5.35);
  s.addText("José Lima da Mota Neto e Rodrigo Miranda Braga · Projeto de Extensão · ADS · CIESA", {
    x: 1.35, y: 5.22, w: 11, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: "8E9BC8",
  });
  s.addText(CURTA ? "Obrigado. Perguntas?" : "Obrigado.", {
    x: 1.0, y: 6.0, w: 5, h: 0.5, isTextBox: true, margin: 0,
    fontFace: SERIF, fontSize: 22, bold: true, color: VERDE,
  });
  s.addNotes("Encerramento. Abrir para perguntas e, se possível, demonstrar o sistema ao vivo.");
}

pres.writeFile({ fileName: SAIDA }).then(() => {
  const tamanho = fs.statSync(SAIDA).size;
  console.log("apresentacao gerada: " + SAIDA);
  console.log("slides: " + totalSlides + " | tamanho: " + (tamanho / 1024).toFixed(0) + " KB");
});
