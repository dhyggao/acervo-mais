"use strict";

/**
 * Carga pela linha de comando.
 *
 *   npm run importar -- dados/Acervo_Fisico_-_Economia.pdf
 *   npm run importar -- dados/*.pdf
 *
 * Mostra o relatorio de cada arquivo e um consolidado no fim. Nunca resume um
 * erro a "falhou": o motivo aparece inteiro.
 */

const path = require("node:path");
const { importarArquivo } = require("../servicos/importador");
const { consultar, encerrar } = require("../db");

function coluna(valor, largura) {
  return String(valor).padStart(largura);
}

async function principal() {
  const arquivos = process.argv.slice(2).filter((a) => !a.startsWith("--"));

  if (arquivos.length === 0) {
    console.error("Informe ao menos um arquivo.");
    console.error("Exemplo: npm run importar -- dados/Acervo_Fisico_-_Economia.pdf");
    process.exitCode = 1;
    return;
  }

  console.log("");
  console.log(
    "arquivo".padEnd(44) +
      coluna("publ", 6) +
      coluna("decl", 6) +
      coluna("dif", 5) +
      coluna("linhas", 8) +
      coluna("tombos", 8) +
      "  status"
  );
  console.log("-".repeat(88));

  let totalPub = 0;
  let totalTombos = 0;
  let comFalha = 0;

  for (const arquivo of arquivos) {
    const nomeArquivo = path.basename(arquivo);
    try {
      const r = await importarArquivo({ origem: arquivo, nomeArquivo });
      totalPub += r.publicacoesLidas;
      totalTombos += r.exemplaresDistintos;
      console.log(
        nomeArquivo.slice(0, 42).padEnd(44) +
          coluna(r.publicacoesLidas, 6) +
          coluna(r.totalDeclaradoRelatorio ?? "?", 6) +
          coluna(r.divergencia, 5) +
          coluna(r.exemplaresLidos, 8) +
          coluna(r.exemplaresDistintos, 8) +
          "  " +
          r.status
      );
    } catch (erro) {
      comFalha++;
      console.log(nomeArquivo.slice(0, 42).padEnd(44) + "  ERRO: " + erro.message);
    }
  }

  console.log("-".repeat(88));
  /* "processadas" e nao "gravadas": duas listas da mesma area repetem
     publicacoes, e a segunda atualiza a primeira em vez de somar. Confundir os
     dois numeros faria o relatorio da importacao mentir para a biblioteca. */
  console.log(`publicacoes processadas : ${totalPub}`);
  console.log(`tombos processados      : ${totalTombos}`);
  console.log(`arquivos com falha      : ${comFalha}`);

  const totais = await consultar(
    `SELECT (SELECT COUNT(*) FROM publicacao) AS publicacoes,
            (SELECT COUNT(*) FROM exemplar)   AS exemplares,
            (SELECT COUNT(*) FROM area)       AS areas`
  );
  console.log("");
  console.log("estado do acervo no banco:");
  console.log(`  publicacoes : ${totais[0].publicacoes}`);
  console.log(`  exemplares  : ${totais[0].exemplares}`);
  console.log(`  areas       : ${totais[0].areas}`);
  console.log("");

  await encerrar();
  if (comFalha > 0) process.exitCode = 1;
}

principal().catch(async (erro) => {
  console.error("Falha geral na importacao:");
  console.error(erro);
  await encerrar();
  process.exitCode = 1;
});

