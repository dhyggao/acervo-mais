"use strict";

/**
 * Parser do CSV alternativo de carga.
 *
 * Colunas obrigatorias:
 *   cod_publicacao;titulo;autor;ano;edicao;grupo;exemplares;tombos;
 *   arquivo_origem;data_relatorio
 * onde "tombos" e uma lista separada por virgula.
 *
 * Colunas opcionais aceitas quando presentes: assunto, editora,
 * titulo_original. Elas existem no sistema interno da biblioteca e nao nos
 * relatorios em PDF; quando nao vierem, ficam nulas e nada e inventado.
 *
 * Devolve a MESMA estrutura de lerRelatorio do parserPdf, para que o
 * importador nao precise saber de qual formato o dado veio.
 */

const { parse } = require("csv-parse/sync");
const { normalizar } = require("./texto");

const OBRIGATORIAS = ["cod_publicacao", "titulo"];

/**
 * Converte "02/03/2026" ou "2026-03-02" em ISO. Devolve null se nao reconhecer.
 */
function paraIso(valor) {
  const texto = String(valor || "").trim();
  const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto;
  return null;
}

function lerCsv(conteudo) {
  const texto = String(conteudo).replace(/^﻿/, "");

  const linhas = parse(texto, {
    columns: (cabecalho) => cabecalho.map((c) => String(c).trim().toLowerCase()),
    delimiter: ";",
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
  });

  if (linhas.length === 0) {
    return {
      dataEmissao: null,
      totalPublicacoesDeclarado: 0,
      publicacoes: [],
      resumo: {
        publicacoesLidas: 0, exemplaresLidos: 0, exemplaresDistintos: 0,
        exemplaresDeclarados: 0, divergenciaExemplares: 0,
        divergenciaPublicacoes: 0, publicacoesComDefeito: 0,
      },
    };
  }

  const colunas = Object.keys(linhas[0]);
  const faltando = OBRIGATORIAS.filter((c) => !colunas.includes(c));
  if (faltando.length) {
    throw new Error(
      `CSV sem as colunas obrigatorias: ${faltando.join(", ")}. ` +
        `Colunas encontradas: ${colunas.join(", ")}`
    );
  }

  let dataEmissao = null;
  const publicacoes = [];

  for (const linha of linhas) {
    const cod = String(linha.cod_publicacao || "").trim();
    if (!cod) continue;

    if (!dataEmissao) dataEmissao = paraIso(linha.data_relatorio);

    const brutos = String(linha.tombos || "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const defeitos = [];
    const vistos = new Set();
    const exemplares = [];
    for (const tombo of brutos) {
      if (vistos.has(tombo)) {
        defeitos.push(`tombo ${tombo} repetido na mesma linha do CSV`);
        continue;
      }
      vistos.add(tombo);
      exemplares.push({
        numeroSequencial: exemplares.length + 1,
        edicao: String(linha.edicao || "").trim() || null,
        tombo,
        ano: String(linha.ano || "").trim() || null,
      });
    }

    const declarado =
      linha.exemplares !== undefined && String(linha.exemplares).trim() !== ""
        ? Number(linha.exemplares)
        : null;

    if (declarado !== null && declarado !== exemplares.length) {
      defeitos.push(`declarado ${declarado}, extraido ${exemplares.length}`);
    }
    if (exemplares.length === 0) {
      defeitos.push("publicacao sem nenhum exemplar no arquivo");
    }

    const titulo = String(linha.titulo || "").trim();
    const autor = String(linha.autor || "").trim() || null;

    publicacoes.push({
      cod,
      titulo: titulo || "(sem titulo no arquivo)",
      tituloBusca: normalizar(titulo),
      autor,
      autorBusca: autor ? normalizar(autor) : null,
      ano: String(linha.ano || "").trim() || null,
      grupo: String(linha.grupo || "").trim() || null,
      /* opcionais: so entram quando a coluna existe de fato */
      assunto: String(linha.assunto || "").trim() || null,
      editora: String(linha.editora || "").trim() || null,
      tituloOriginal: String(linha.titulo_original || "").trim() || null,
      exemplaresDeclarados: declarado,
      linhasLidas: brutos.length,
      exemplares,
      defeitos,
    });
  }

  const exemplaresLidos = publicacoes.reduce((s, p) => s + p.linhasLidas, 0);
  const exemplaresDistintos = publicacoes.reduce((s, p) => s + p.exemplares.length, 0);
  const exemplaresDeclarados = publicacoes.reduce(
    (s, p) => s + (p.exemplaresDeclarados || 0), 0);

  return {
    dataEmissao,
    totalPublicacoesDeclarado: publicacoes.length,
    publicacoes,
    resumo: {
      publicacoesLidas: publicacoes.length,
      exemplaresLidos,
      exemplaresDistintos,
      exemplaresDeclarados,
      divergenciaExemplares: exemplaresDeclarados - exemplaresDistintos,
      divergenciaPublicacoes: 0,
      publicacoesComDefeito: publicacoes.filter((p) => p.defeitos.length > 0).length,
    },
  };
}

module.exports = { lerCsv };
