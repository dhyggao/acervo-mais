"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { lerRelatorio, lerLinhaExemplar } = require("../src/servicos/parserPdf");

const CABECALHO_ARQUIVO = [
  "CENTRO UNIVERSITÁRIO DE ENSINO SUPERIOR DO AMAZONAS - UNICIESA",
  "AV. JOAQUIM NABUCO, 1232 - CENTRO",
  "C.N.P.J: 04.391.049/0001-00",
  "LISTA DE PUBLICAÇÕES POR GRUPO                     02/03/2026",
  "",
].join("\n");

/* ------------------------------------------------------------------ 1 */
test("le um bloco com uma publicacao e um exemplar", () => {
  const texto =
    CABECALHO_ARQUIVO +
    [
      "COD. PUBLICAÇÃO: 292",
      "TITULO PUBLICAÇÃO: FILOSOFIA PARA PRINCIPIANTES",
      "ANO PUBLICAÇÃO: 2003",
      "GRUPO PUBLICAÇÃO: FILOSOFIA",
      "AUTOR PUBLICAÇÃO: BUZZELL, ROBERT D.",
      "",
      "        EXEMPLARES     EDIÇÃO     TOMBO     ANO EXEMPLAR",
      "             1           14ª       1245        2003",
      "",
      "        NUMERO DE EXEMPLARES POR PUBLICAÇÃO: 1",
      "",
      "NUMERO DE PUBLICAÇÕES : 1",
    ].join("\n");

  const r = lerRelatorio(texto);

  assert.strictEqual(r.dataEmissao, "2026-03-02");
  assert.strictEqual(r.totalPublicacoesDeclarado, 1);
  assert.strictEqual(r.publicacoes.length, 1);

  const p = r.publicacoes[0];
  assert.strictEqual(p.cod, "292");
  assert.strictEqual(p.titulo, "FILOSOFIA PARA PRINCIPIANTES");
  assert.strictEqual(p.ano, "2003");
  assert.strictEqual(p.grupo, "FILOSOFIA");
  assert.strictEqual(p.autor, "BUZZELL, ROBERT D.");
  assert.strictEqual(p.exemplares.length, 1);
  assert.deepStrictEqual(p.exemplares[0], {
    numeroSequencial: 1,
    edicao: "14ª",
    tombo: "1245",
    ano: "2003",
  });
  assert.deepStrictEqual(p.defeitos, []);
});

/* ------------------------------------------------------------------ 2 */
test("deduplica tombos repetidos e reporta divergencia do declarado", () => {
  const texto =
    CABECALHO_ARQUIVO +
    [
      "COD. PUBLICAÇÃO: 700",
      "TITULO PUBLICAÇÃO: O CAPITAL",
      "ANO PUBLICAÇÃO: 1996",
      "GRUPO PUBLICAÇÃO: ECONOMIA",
      "AUTOR PUBLICAÇÃO: MAX, KARL",
      "",
      "        EXEMPLARES     EDIÇÃO     TOMBO     ANO EXEMPLAR",
      "             1           2ª        3050        1996",
      "             2           2ª        3050        1996",
      "             3           2ª        3051        1996",
      "",
      "        NUMERO DE EXEMPLARES POR PUBLICAÇÃO: 3",
    ].join("\n");

  const p = lerRelatorio(texto).publicacoes[0];

  assert.strictEqual(p.linhasLidas, 3, "tres linhas foram lidas");
  assert.strictEqual(p.exemplares.length, 2, "so dois tombos distintos");
  assert.deepStrictEqual(
    p.exemplares.map((e) => e.tombo),
    ["3050", "3051"]
  );
  assert.ok(p.defeitos.some((d) => /3050 repetido/.test(d)));
  assert.ok(p.defeitos.some((d) => /declarado 3, extraido 2/.test(d)));
  /* o autor grafado errado na fonte e preservado, nao "corrigido" */
  assert.strictEqual(p.autor, "MAX, KARL");
});

/* ------------------------------------------------------------------ 3 */
test("le tombo de quatro digitos sem truncar", () => {
  assert.strictEqual(lerLinhaExemplar("   1    3ª   9876   2011").tombo, "9876");
  assert.strictEqual(lerLinhaExemplar("   2         1245").tombo, "1245");
  assert.strictEqual(lerLinhaExemplar("  10   12ª   10432  1999").tombo, "10432");
});

/* ------------------------------------------------------------------ 4 */
test("aceita ano nao numerico e linha de exemplar sem tombo", () => {
  const texto =
    CABECALHO_ARQUIVO +
    [
      "COD. PUBLICAÇÃO: 811",
      "TITULO PUBLICAÇÃO: O QUE É MAGIA",
      "ANO PUBLICAÇÃO: [s.d]",
      "GRUPO PUBLICAÇÃO: FILOSOFIA",
      "AUTOR PUBLICAÇÃO: SILVA, JOSE",
      "",
      "        EXEMPLARES     EDIÇÃO     TOMBO     ANO EXEMPLAR",
      "             1           3ª",
      "",
      "        NUMERO DE EXEMPLARES POR PUBLICAÇÃO: 1",
    ].join("\n");

  const p = lerRelatorio(texto).publicacoes[0];

  assert.strictEqual(p.ano, "[s.d]", "ano fica como texto");
  assert.strictEqual(p.exemplares.length, 1, "a linha nao e descartada");
  assert.strictEqual(p.exemplares[0].tombo, null);
  assert.ok(p.defeitos.some((d) => /sem tombo identificavel/.test(d)));
});

/* ------------------------------------------------------------------ 5 */
test("processa bloco partido por quebra de pagina com marcador {0:#}", () => {
  const texto =
    CABECALHO_ARQUIVO +
    [
      "COD. PUBLICAÇÃO: 1501",
      "TITULO PUBLICAÇÃO: O PAPEL DA PESQUISA NA FORMAÇÃO",
      "E NA PRATICA DOS PROFESSORES",
      "ANO PUBLICAÇÃO: 2001",
      "{0:#}",
      "\f",
      "CENTRO UNIVERSITÁRIO DE ENSINO SUPERIOR DO AMAZONAS - UNICIESA",
      "LISTA DE PUBLICAÇÕES POR GRUPO                     02/03/2026",
      "PÁGINA: 2",
      "GRUPO PUBLICAÇÃO: EDUCAÇÃO",
      "AUTOR PUBLICAÇÃO: PIMENTA, SELMA GARRIDO",
      "",
      "        EXEMPLARES     EDIÇÃO     TOMBO     ANO EXEMPLAR",
      "             1           1ª        2012        2001",
      "",
      "        NUMERO DE EXEMPLARES POR PUBLICAÇÃO: 1",
    ].join("\n");

  const p = lerRelatorio(texto).publicacoes[0];

  assert.strictEqual(p.cod, "1501");
  assert.strictEqual(
    p.titulo,
    "O PAPEL DA PESQUISA NA FORMAÇÃO E NA PRATICA DOS PROFESSORES",
    "titulo de duas linhas e juntado"
  );
  assert.strictEqual(p.grupo, "EDUCAÇÃO", "campo da pagina seguinte e recuperado");
  assert.strictEqual(p.autor, "PIMENTA, SELMA GARRIDO");
  assert.strictEqual(p.exemplares[0].tombo, "2012");
  assert.deepStrictEqual(p.defeitos, [], "sujeira de pagina nao vira defeito");
});

/* ------------------------------------------------------------------ 6 */
test("publicacao sem nenhum exemplar entra registrando o defeito", () => {
  const texto =
    CABECALHO_ARQUIVO +
    [
      "COD. PUBLICAÇÃO: 1766",
      "TITULO PUBLICAÇÃO: PLANEJAMENTO DE ENSINO E AVALIAÇÃO",
      "ANO PUBLICAÇÃO: 1991",
      "GRUPO PUBLICAÇÃO: EDUCAÇÃO",
      "AUTOR PUBLICAÇÃO: TURRA, CLODIA MARIA GODOY",
      "",
      "        NUMERO DE EXEMPLARES POR PUBLICAÇÃO: 0",
    ].join("\n");

  const p = lerRelatorio(texto).publicacoes[0];

  assert.strictEqual(p.cod, "1766", "o registro nao e descartado");
  assert.strictEqual(p.exemplares.length, 0);
  assert.ok(p.defeitos.some((d) => /sem nenhum exemplar/.test(d)));
});

/* ------------------------------------------------------------------ 7 */
test("normaliza titulo e autor para busca sem acento", () => {
  const texto =
    CABECALHO_ARQUIVO +
    [
      "COD. PUBLICAÇÃO: 55",
      "TITULO PUBLICAÇÃO: CONVITE ÁFILOSOFIA",
      "ANO PUBLICAÇÃO: 2000",
      "GRUPO PUBLICAÇÃO: FILOSOFIA",
      "AUTOR PUBLICAÇÃO: CHAUÍ, MARILENA",
      "",
      "        EXEMPLARES     EDIÇÃO     TOMBO     ANO EXEMPLAR",
      "             1           12ª       4400        2000",
      "",
      "        NUMERO DE EXEMPLARES POR PUBLICAÇÃO: 1",
    ].join("\n");

  const p = lerRelatorio(texto).publicacoes[0];

  assert.strictEqual(p.titulo, "CONVITE ÁFILOSOFIA", "o dado original e preservado");
  assert.strictEqual(p.tituloBusca, "convite afilosofia");
  assert.strictEqual(p.autorBusca, "chaui, marilena");
});
