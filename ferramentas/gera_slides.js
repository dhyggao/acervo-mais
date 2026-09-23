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
const SAIDA = path.join(RAIZ, "documentos", "Acervo-Mais-Apresentacao.pptx");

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

function dimensoes(arquivo) {
  const buf = fs.readFileSync(arquivo);
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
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

function itens(slide, lista, x, y, w, tamanho = 15) {
  slide.addText(
    lista.map((t, i) => ({
      text: t,
      options: { bullet: true, breakLine: i !== lista.length - 1 },
    })),
    {
      x, y, w, h: 3.4, isTextBox: true, margin: 0,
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
  s.addText("Projeto Integrador · Prática Extensionista · Análise e Desenvolvimento de Sistemas", {
    x: 0.95, y: 5.5, w: 10, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: "8E9BC8",
  });
  s.addText("Aryane Vivian Nascimento Gomes  ·  José Lima da Mota Neto  ·  Rodrigo Miranda Braga", {
    x: 0.95, y: 5.95, w: 11.5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: BRANCO,
  });
  s.addText("Manaus, 2026", {
    x: 0.95, y: 6.45, w: 5, h: 0.35, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12, color: "8E9BC8",
  });
  s.addNotes("Apresentação do Acervo+, sistema de consulta ao acervo físico da biblioteca do CIESA, desenvolvido no Projeto Integrador.");
}

/* ==================================================== 2. o problema */
{
  const s = novoSlide();
  tituloSecao(s, "O problema", "Levantado em entrevista com a bibliotecária Mara Bacury");

  s.addShape(pres.ShapeType.roundRect, {
    x: 0.7, y: 1.9, w: 6.1, h: 4.3, rectRadius: 0.12,
    fill: { color: GELO }, line: { color: LINHA, width: 1 },
  });
  s.addText('"A procura pelo acervo é espontânea e nem sempre conseguimos obter um retorno sistemático dos usuários."', {
    x: 1.05, y: 2.3, w: 5.4, h: 1.5, isTextBox: true, margin: 0,
    fontFace: SERIF, fontSize: 19, italic: true, color: NAVY, lineSpacingMultiple: 1.15,
  });
  s.addText("Mara Bacury, bibliotecária do CIESA", {
    x: 1.05, y: 3.9, w: 5.4, h: 0.35, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 12, color: MUDO,
  });
  s.addText("Dificuldade relatada: identificar de forma precisa quais livros os alunos mais precisam, sem uma ferramenta digital que registre essa procura.", {
    x: 1.05, y: 4.5, w: 5.4, h: 1.3, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 14, color: TINTA, lineSpacingMultiple: 1.2,
  });

  marcador(s, 7.35, 2.05);
  s.addText("O que isso significa na prática", {
    x: 7.7, y: 1.92, w: 5, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "O aluno não sabe se o livro existe antes de subir até a biblioteca.",
    "Quem não encontra vai embora sem deixar registro nenhum.",
    "A biblioteca decide compras sem dado sobre o que foi procurado.",
    "O impacto é maior no turno da noite, com quem trabalha de dia.",
  ], 7.7, 2.45, 4.9, 14);

  s.addNotes("O problema não é falta de acervo: é falta de visibilidade sobre um acervo que a instituição já possui.");
}

/* ==================================================== 3. a solucao */
{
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
{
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
  s.addNotes("12.240 é a contagem de tombos distintos. Os relatórios somam 15.405 linhas, porque repetem linhas de exemplar.");
}

/* ==================================================== 5. busca */
{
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
{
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
{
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
{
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
{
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
{
  const s = novoSlide();
  tituloSecao(s, "Painel da biblioteca", "Oito seções, com acesso bloqueado no servidor");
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
    "Importar listas",
    "Relatórios",
    "Etiquetas e QR",
  ], 8.85, 2.4, 3.8, 13);
  s.addNotes("Cada seção carrega os próprios dados quando é aberta.");
}

/* ==================================================== 11. relatorios */
{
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

/* ==================================================== 12. acessibilidade */
{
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
{
  const s = novoSlide();
  tituloSecao(s, "De 33 PDFs a um banco pesquisável", "A importação presta contas do que leu");
  tela(s, "11-gestao-importacao.png", 0.7, 1.85, 7.3, 4.5);

  marcador(s, 8.4, 2.0);
  s.addText("Defeitos tratados na fonte", {
    x: 8.75, y: 1.87, w: 4.2, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 17, bold: true, color: NAVY,
  });
  itens(s, [
    "Linhas de exemplar repetidas: 15.405 linhas para 12.418 tombos reais.",
    "Registros partidos por quebra de página.",
    "Títulos em duas linhas, sem rótulo na segunda.",
    "Ano não numérico, como [s.d] e (S.D).",
    "Reimportar a mesma área não duplica nada.",
  ], 8.75, 2.4, 4, 13);
  s.addNotes("A leitura dos 33 arquivos bate exatamente com o total declarado em cada relatório: divergência zero.");
}

/* ==================================================== 14. decisoes */
{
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

/* ==================================================== 15. arquitetura */
{
  const s = novoSlide();
  tituloSecao(s, "Arquitetura", "Três camadas, sem o navegador falar direto com o banco");

  const caixas = [
    { t: "Navegador", d: "HTML, CSS e JavaScript puro\nSem framework, sem build", x: 0.9 },
    { t: "Servidor Node.js", d: "Express, API em /api\nSessão, permissões e importação", x: 5.0 },
    { t: "Banco de dados", d: "MySQL 8 ou MariaDB\nAcervo, usuários e registros de uso", x: 9.1 },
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
  s.addNotes("O sistema roda localmente: localhost só existe na máquina que executa o servidor.");
}

/* ==================================================== 16. limitacoes */
{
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
    "Solicitar à biblioteca as listas que faltam.",
    "Solicitar relatório de circulação: a tabela já existe, vazia.",
    "Obter a bibliografia por curso das coordenações.",
    "Hospedar em endereço público, o que dá destino aos QR Codes.",
  ], 7.25, 2.85, 5.05, 13);
  s.addNotes("Separar o que é gap de código do que é gap de dado foi o que permitiu priorizar.");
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
  s.addText("Projeto Integrador e Prática Extensionista · Análise e Desenvolvimento de Sistemas · CIESA", {
    x: 1.35, y: 5.22, w: 11, h: 0.4, isTextBox: true, margin: 0,
    fontFace: SANS, fontSize: 13, color: "8E9BC8",
  });
  s.addText("Obrigado.", {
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
