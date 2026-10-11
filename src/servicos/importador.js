"use strict";

/**
 * Importador das listas da biblioteca.
 *
 * Aceita PDF no formato "LISTA DE PUBLICACOES POR GRUPO" e CSV. Grava tudo em
 * uma unica transacao: erro em qualquer etapa desfaz a importacao inteira e o
 * banco volta ao estado anterior.
 *
 * Regras que este modulo faz valer:
 *   RN02  a contagem de exemplares e de tombos distintos, nunca o total
 *         declarado no relatorio, que conferido nos 33 arquivos reais conta
 *         LINHAS: soma 15.405 contra 12.418 tombos de verdade.
 *   RN03  reimportar a mesma area e idempotente.
 *   RN04  importar uma area nunca toca em dado de outra area.
 */

const fs = require("node:fs/promises");
const path = require("node:path");

const { emTransacao } = require("../db");
const { lerRelatorio, renderizarPaginaComLayout } = require("./parserPdf");
const { lerCsv } = require("./parserCsv");
const { normalizar } = require("./texto");

const LIMITE_LINHAS_LOG = 400;

/* Limites das colunas de texto no banco. Truncar com aviso e melhor do que
   deixar o servidor abortar a transacao inteira por causa de um registro
   corrompido na origem. */
const LIMITES = { titulo: 500, autor: 300, ano: 30, edicao: 30 };

function limitar(valor, maximo, campo, defeitos) {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor);
  if (texto.length <= maximo) return texto;
  defeitos.push(`campo ${campo} truncado de ${texto.length} para ${maximo} caracteres`);
  return texto.slice(0, maximo);
}

/**
 * Descobre a area do arquivo pelo campo GRUPO das publicacoes.
 *
 * Usa o grupo mais frequente em vez do primeiro: um unico bloco com o campo
 * corrompido na virada de pagina nao pode decidir a area do arquivo inteiro.
 */
function deduzirArea(publicacoes) {
  const contagem = new Map();
  for (const p of publicacoes) {
    if (!p.grupo) continue;
    const chave = p.grupo.trim().toUpperCase();
    contagem.set(chave, (contagem.get(chave) || 0) + 1);
  }
  if (contagem.size === 0) return null;
  return [...contagem.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

async function acharOuCriarArea(banco, nome) {
  const existentes = await banco.consultar(
    "SELECT id FROM area WHERE nome = ? LIMIT 1",
    [nome]
  );
  if (existentes.length) return existentes[0].id;

  const criada = await banco.executar(
    "INSERT INTO area (nome, cor) VALUES (?, ?) RETURNING id",
    [nome, "#2E3BE0"]
  );
  return criada.linhas[0].id;
}

/**
 * Le o arquivo e devolve a estrutura comum aos dois formatos.
 */
async function analisar(caminhoOuBuffer, nomeArquivo) {
  const extensao = path.extname(nomeArquivo).toLowerCase();
  const conteudo = Buffer.isBuffer(caminhoOuBuffer)
    ? caminhoOuBuffer
    : await fs.readFile(caminhoOuBuffer);

  if (extensao === ".csv") {
    return lerCsv(conteudo.toString("utf8"));
  }
  if (extensao === ".pdf") {
    /* require tardio: pdf-parse le arquivo de teste no carregamento em algumas
       versoes, e so queremos pagar isso quando houver PDF de verdade */
    const pdfParse = require("pdf-parse");
    /* sem o pagerender proprio, o texto sai sem espacos e com as colunas fora
       de ordem, corrompendo tombos. Ver o comentario em parserPdf.js */
    const { text } = await pdfParse(conteudo, {
      pagerender: renderizarPaginaComLayout,
    });
    return lerRelatorio(text);
  }
  throw new Error(`Formato nao suportado: ${extensao}. Use .pdf ou .csv.`);
}

/**
 * Importa um arquivo.
 *
 * @param {object} opcoes
 * @param {string|Buffer} opcoes.origem  caminho no disco ou conteudo
 * @param {string} opcoes.nomeArquivo    nome original, define o formato
 * @param {number|null} opcoes.usuarioId quem disparou, null para a linha de comando
 * @returns {Promise<object>} relatorio da importacao
 */
async function importarArquivo({ origem, nomeArquivo, usuarioId = null }) {
  const analise = await analisar(origem, nomeArquivo);

  if (analise.publicacoes.length === 0) {
    throw new Error(
      "Nenhuma publicacao reconhecida no arquivo. Confira se e a LISTA DE " +
        "PUBLICACOES POR GRUPO ou um CSV com as colunas esperadas."
    );
  }

  const nomeArea = deduzirArea(analise.publicacoes);
  if (!nomeArea) {
    throw new Error(
      "Nao foi possivel identificar a area do conhecimento: nenhuma publicacao " +
        "traz o campo GRUPO PUBLICACAO."
    );
  }

  return emTransacao(async (banco) => {
    const areaId = await acharOuCriarArea(banco, nomeArea);

    /* a importacao e criada antes das publicacoes porque exemplar aponta para
       ela; os numeros sao atualizados no fim */
    const inserida = await banco.executar(
      `INSERT INTO importacao
         (nome_arquivo, area_id, data_emissao_relatorio, usuario_id,
          total_declarado_relatorio, status)
       VALUES (?, ?, ?, ?, ?, 'sucesso')
       RETURNING id`,
      [
        nomeArquivo,
        areaId,
        analise.dataEmissao,
        usuarioId,
        analise.totalPublicacoesDeclarado,
      ]
    );
    const importacaoId = inserida.linhas[0].id;

    const registroDefeitos = [];
    const colisoesDeTombo = [];
    let publicacoesGravadas = 0;
    let exemplaresGravados = 0;

    for (const p of analise.publicacoes) {
      const defeitosDaLinha = p.defeitos.slice();
      const titulo = limitar(p.titulo, LIMITES.titulo, "titulo", defeitosDaLinha);
      const autor = limitar(p.autor, LIMITES.autor, "autor", defeitosDaLinha);
      const ano = limitar(p.ano, LIMITES.ano, "ano", defeitosDaLinha);
      const edicao = limitar(
        p.exemplares[0] ? p.exemplares[0].edicao : null,
        LIMITES.edicao, "edicao", defeitosDaLinha
      );

      /* RN04: a chave e (cod_publicacao, area_id), entao a gravacao nunca
         alcanca publicacao de outra area. EXCLUDED e a linha que tentou
         entrar; o RETURNING devolve o id tanto na criacao quanto na
         atualizacao */
      const gravada = await banco.executar(
        `INSERT INTO publicacao
           (cod_publicacao, titulo, titulo_busca, autor, autor_busca, ano,
            edicao, area_id, assunto, editora, titulo_original,
            observacao_importacao)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (cod_publicacao, area_id) DO UPDATE SET
           titulo = EXCLUDED.titulo,
           titulo_busca = EXCLUDED.titulo_busca,
           autor = EXCLUDED.autor,
           autor_busca = EXCLUDED.autor_busca,
           ano = EXCLUDED.ano,
           edicao = EXCLUDED.edicao,
           assunto = COALESCE(EXCLUDED.assunto, publicacao.assunto),
           editora = COALESCE(EXCLUDED.editora, publicacao.editora),
           titulo_original = COALESCE(EXCLUDED.titulo_original, publicacao.titulo_original),
           observacao_importacao = EXCLUDED.observacao_importacao
         RETURNING id`,
        [
          p.cod,
          titulo,
          (p.tituloBusca || normalizar(titulo)).slice(0, LIMITES.titulo),
          autor,
          autor ? normalizar(autor).slice(0, LIMITES.autor) : null,
          ano,
          edicao,
          areaId,
          p.assunto ?? null,
          p.editora ?? null,
          p.tituloOriginal ?? null,
          defeitosDaLinha.length ? defeitosDaLinha.join(" | ").slice(0, 500) : null,
        ]
      );

      const publicacaoId = gravada.linhas[0].id;
      publicacoesGravadas++;

      /* RN03: apagar e reinserir os exemplares desta publicacao torna a
         reimportacao idempotente, sem duplicar nem deixar orfao para tras */
      await banco.executar("DELETE FROM exemplar WHERE publicacao_id = ?", [
        publicacaoId,
      ]);

      for (const e of p.exemplares) {
        if (e.tombo) {
          /* o mesmo numero de tombo em outra publicacao e legitimo no acervo:
             acontece 10 vezes nas listas reais. Nao bloqueia, mas fica no log */
          const donos = await banco.consultar(
            `SELECT p.cod_publicacao, p.titulo
               FROM exemplar e
               JOIN publicacao p ON p.id = e.publicacao_id
              WHERE e.tombo = ? AND e.publicacao_id <> ?
              LIMIT 1`,
            [e.tombo, publicacaoId]
          );
          if (donos.length) {
            colisoesDeTombo.push(
              `tombo ${e.tombo} tambem consta na publicacao ${donos[0].cod_publicacao} (${donos[0].titulo})`
            );
          }
        }

        await banco.executar(
          `INSERT INTO exemplar
             (publicacao_id, tombo, numero_sequencial, edicao, ano, importacao_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [publicacaoId, e.tombo, e.numeroSequencial, e.edicao, e.ano, importacaoId]
        );
        exemplaresGravados++;
      }

      if (defeitosDaLinha.length) {
        registroDefeitos.push(`cod ${p.cod}: ${defeitosDaLinha.join(" | ")}`);
      }
    }

    const divergencia =
      analise.totalPublicacoesDeclarado === null
        ? 0
        : publicacoesGravadas - analise.totalPublicacoesDeclarado;

    const status =
      divergencia !== 0 || registroDefeitos.length > 0 ? "parcial" : "sucesso";

    const log = montarLog({
      analise,
      nomeArea,
      divergencia,
      registroDefeitos,
      colisoesDeTombo,
    });

    await banco.executar(
      `UPDATE importacao
          SET publicacoes_lidas = ?, exemplares_lidos = ?, exemplares_distintos = ?,
              divergencia = ?, status = ?, log = ?
        WHERE id = ?`,
      [
        publicacoesGravadas,
        analise.resumo.exemplaresLidos,
        exemplaresGravados,
        divergencia,
        status,
        log,
        importacaoId,
      ]
    );

    return {
      importacaoId,
      area: nomeArea,
      areaId,
      nomeArquivo,
      dataEmissaoRelatorio: analise.dataEmissao,
      publicacoesLidas: publicacoesGravadas,
      totalDeclaradoRelatorio: analise.totalPublicacoesDeclarado,
      divergencia,
      exemplaresLidos: analise.resumo.exemplaresLidos,
      exemplaresDistintos: exemplaresGravados,
      exemplaresDeclaradosNoRelatorio: analise.resumo.exemplaresDeclarados,
      publicacoesComDefeito: analise.resumo.publicacoesComDefeito,
      colisoesDeTombo: colisoesDeTombo.length,
      status,
      log,
    };
  });
}

function montarLog({ analise, nomeArea, divergencia, registroDefeitos, colisoesDeTombo }) {
  const linhas = [];
  linhas.push(`area: ${nomeArea}`);
  linhas.push(`data de emissao do relatorio: ${analise.dataEmissao || "nao identificada"}`);
  linhas.push(
    `publicacoes: ${analise.resumo.publicacoesLidas} lidas, ` +
      `${analise.totalPublicacoesDeclarado ?? "?"} declaradas, divergencia ${divergencia}`
  );
  linhas.push(
    `exemplares: ${analise.resumo.exemplaresLidos} linhas lidas, ` +
      `${analise.resumo.exemplaresDistintos} tombos distintos`
  );
  linhas.push(
    `total de exemplares declarado nos blocos: ${analise.resumo.exemplaresDeclarados} ` +
      `(conta linhas, nao exemplares fisicos; ver RN02)`
  );
  if (colisoesDeTombo.length) {
    linhas.push("");
    linhas.push(`tombos que aparecem em mais de uma publicacao: ${colisoesDeTombo.length}`);
    linhas.push(...colisoesDeTombo.slice(0, 40).map((c) => "  " + c));
  }
  if (registroDefeitos.length) {
    linhas.push("");
    linhas.push(`publicacoes com defeito: ${registroDefeitos.length}`);
    linhas.push(...registroDefeitos.slice(0, LIMITE_LINHAS_LOG).map((d) => "  " + d));
    if (registroDefeitos.length > LIMITE_LINHAS_LOG) {
      linhas.push(`  ... e mais ${registroDefeitos.length - LIMITE_LINHAS_LOG}`);
    }
  }
  return linhas.join("\n");
}

module.exports = { importarArquivo, deduzirArea, analisar };
