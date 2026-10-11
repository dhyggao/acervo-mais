"use strict";

/**
 * Busca no acervo.
 *
 * RN08: insensivel a acento e maiuscula, atravessa titulo e autor ao mesmo
 * tempo, e trata varios termos como "e" logico. Um termo so de digitos e
 * testado tambem contra tombo exato e codigo da publicacao exato.
 *
 * A insensibilidade a acento nao depende da collation do servidor: o
 * importador ja gravou titulo_busca e autor_busca normalizados. Assim o
 * resultado e o mesmo com qualquer configuracao de idioma do banco.
 */

const { consultar } = require("../db");
const { termos: quebrarTermos, ehNumerico } = require("./texto");

const POR_PAGINA_PADRAO = 20;
const POR_PAGINA_MAXIMO = 100;

const ORDENS = {
  titulo: "p.titulo_busca ASC",
  exemplares: "exemplares DESC, p.titulo_busca ASC",
  /* o ano e texto porque a fonte traz [s.d] e (S.D). Para ordenar, extrai-se
     o primeiro grupo de quatro digitos; quem nao tem ano vai para o fim. */
  ano: "CAST(SUBSTRING(p.ano FROM '[0-9]{4}') AS INTEGER) DESC NULLS LAST, p.titulo_busca ASC",
};

/**
 * Monta a clausula WHERE e os parametros a partir dos filtros.
 */
function montarCondicoes({ q, areaId, cursoId }) {
  const condicoes = [];
  const parametros = [];

  if (areaId) {
    condicoes.push("p.area_id = ?");
    parametros.push(areaId);
  }

  /* curso recorta pelo conjunto de areas ligadas a ele */
  if (cursoId) {
    condicoes.push(
      "EXISTS (SELECT 1 FROM curso_area ca WHERE ca.curso_id = ? AND ca.area_id = p.area_id)"
    );
    parametros.push(cursoId);
  }

  for (const termo of quebrarTermos(q)) {
    const alternativas = ["p.titulo_busca LIKE ?", "p.autor_busca LIKE ?"];
    parametros.push(`%${termo}%`, `%${termo}%`);

    if (ehNumerico(termo)) {
      alternativas.push("p.cod_publicacao = ?");
      parametros.push(termo);
      alternativas.push(
        "EXISTS (SELECT 1 FROM exemplar ex WHERE ex.publicacao_id = p.id AND ex.tombo = ?)"
      );
      parametros.push(termo);
    }

    /* cada termo precisa casar em algum lugar: e logico entre termos */
    condicoes.push(`(${alternativas.join(" OR ")})`);
  }

  return {
    sql: condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "",
    parametros,
  };
}

/**
 * Executa a busca paginada.
 *
 * @returns {Promise<{itens: object[], total: number, pagina: number, porPagina: number}>}
 */
async function buscar({ q = "", areaId = null, cursoId = null, ordem = "titulo", pagina = 1, porPagina } = {}) {
  const tamanho = Math.min(
    Math.max(Number(porPagina) || POR_PAGINA_PADRAO, 1),
    POR_PAGINA_MAXIMO
  );
  const numeroPagina = Math.max(Number(pagina) || 1, 1);
  const deslocamento = (numeroPagina - 1) * tamanho;
  const ordenacao = ORDENS[ordem] || ORDENS.titulo;

  const { sql: onde, parametros } = montarCondicoes({ q, areaId, cursoId });

  const [{ total }] = await consultar(
    `SELECT COUNT(*) AS total FROM publicacao p ${onde}`,
    parametros
  );

  const itens = await consultar(
    `SELECT p.id, p.cod_publicacao, p.titulo, p.autor, p.ano, p.edicao,
            p.tem_capa, a.nome AS area, a.cor AS area_cor,
            COUNT(e.id) AS exemplares
       FROM publicacao p
       JOIN area a ON a.id = p.area_id
       LEFT JOIN exemplar e ON e.publicacao_id = p.id
       ${onde}
      GROUP BY p.id, p.cod_publicacao, p.titulo, p.autor, p.ano, p.edicao,
               p.tem_capa, a.nome, a.cor
      ORDER BY ${ordenacao}
      LIMIT ? OFFSET ?`,
    [...parametros, tamanho, deslocamento]
  );

  return { itens, total: Number(total), pagina: numeroPagina, porPagina: tamanho };
}

/**
 * Ficha completa de uma publicacao, com os tombos e a procedencia do dado.
 *
 * RN05: a ficha carrega a data de emissao do relatorio e a data da importacao.
 * RN06: nada aqui afirma disponibilidade; devolve quais exemplares existem.
 */
async function ficha(id) {
  const linhas = await consultar(
    `SELECT p.id, p.cod_publicacao, p.titulo, p.autor, p.ano, p.edicao,
            p.assunto, p.editora, p.titulo_original, p.tem_capa,
            p.observacao_importacao,
            a.id AS area_id, a.nome AS area, a.cor AS area_cor
       FROM publicacao p
       JOIN area a ON a.id = p.area_id
      WHERE p.id = ?
      LIMIT 1`,
    [id]
  );
  if (linhas.length === 0) return null;
  const publicacao = linhas[0];

  publicacao.exemplares = await consultar(
    `SELECT e.tombo, e.numero_sequencial, e.edicao, e.ano
       FROM exemplar e
      WHERE e.publicacao_id = ?
      ORDER BY e.numero_sequencial, e.tombo`,
    [id]
  );

  const origem = await consultar(
    `SELECT i.nome_arquivo, i.data_emissao_relatorio, i.data_importacao
       FROM importacao i
      WHERE i.area_id = ?
      ORDER BY i.data_importacao DESC
      LIMIT 1`,
    [publicacao.area_id]
  );
  publicacao.origem = origem[0] || null;

  return publicacao;
}

/**
 * Areas com quantas publicacoes e quantos exemplares cada uma tem.
 */
async function areas() {
  return consultar(
    `SELECT a.id, a.nome, a.cor,
            COUNT(DISTINCT p.id) AS publicacoes,
            COUNT(e.id) AS exemplares
       FROM area a
       LEFT JOIN publicacao p ON p.area_id = a.id
       LEFT JOIN exemplar e ON e.publicacao_id = p.id
      GROUP BY a.id, a.nome, a.cor
      HAVING COUNT(DISTINCT p.id) > 0
      ORDER BY a.nome`
  );
}

/**
 * Totais gerais e a ultima importacao de cada area.
 */
async function estatisticas() {
  const [totais] = await consultar(
    `SELECT (SELECT COUNT(*) FROM publicacao) AS publicacoes,
            (SELECT COUNT(*) FROM exemplar)   AS exemplares,
            (SELECT COUNT(*) FROM area a
              WHERE EXISTS (SELECT 1 FROM publicacao p WHERE p.area_id = a.id)) AS areas`
  );

  const importacoes = await consultar(
    `SELECT a.nome AS area, i.nome_arquivo, i.data_emissao_relatorio,
            i.data_importacao, i.publicacoes_lidas, i.exemplares_distintos
       FROM importacao i
       JOIN area a ON a.id = i.area_id
      WHERE i.id = (SELECT MAX(i2.id) FROM importacao i2 WHERE i2.area_id = i.area_id)
      ORDER BY a.nome`
  );

  return { ...totais, importacoes };
}

module.exports = { buscar, ficha, areas, estatisticas, POR_PAGINA_MAXIMO };
