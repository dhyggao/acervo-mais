"use strict";

/**
 * Parser da "LISTA DE PUBLICACOES POR GRUPO", o relatorio em PDF emitido pela
 * biblioteca do CIESA.
 *
 * O modulo e puro: recebe texto e devolve estrutura. Quem le o PDF e o
 * importador. Isso permite testar todos os defeitos da fonte com trechos de
 * texto, sem depender de arquivo binario.
 */

const { normalizar } = require("./texto");

/* Rotulos aceitos. A acentuacao dos PDFs varia entre arquivos, entao cada
   rotulo aceita a forma com e sem acento. */
const ROTULOS = {
  cod: /COD\.?\s*PUBLICA[ÇC][ÃA]O\s*:/i,
  titulo: /TITULO\s*PUBLICA[ÇC][ÃA]O\s*:/i,
  ano: /ANO\s*PUBLICA[ÇC][ÃA]O\s*:/i,
  grupo: /GRUPO\s*PUBLICA[ÇC][ÃA]O\s*:/i,
  autor: /AUTOR\s*PUBLICA[ÇC][ÃA]O\s*:/i,
};

const INICIO_BLOCO = /COD\.?\s*PUBLICA[ÇC][ÃA]O\s*:/gi;
const CABECALHO_EXEMPLARES = /EXEMPLARES\s+EDI[ÇC][ÃA]O\s+TOMBO\s+ANO\s+EXEMPLAR/i;
const TOTAL_DO_BLOCO = /N[ÚU]MERO\s+DE\s+EXEMPLARES\s+POR\s+PUBLICA[ÇC][ÃA]O\s*:\s*(\d+)/i;
const TOTAL_DO_ARQUIVO = /N[ÚU]MERO\s+DE\s+PUBLICA[ÇC][ÕO]ES\s*:\s*(\d+)/i;

/* Linhas de cabecalho e rodape que se repetem a cada pagina e nao pertencem a
   nenhuma publicacao. Se nao forem removidas, contaminam titulo e autor dos
   registros que ficam na virada de pagina. */
const RUIDO_DE_PAGINA = [
  /CENTRO\s+UNIVERSIT[ÁA]RIO\s+DE\s+ENSINO\s+SUPERIOR/i,
  /UNICIESA/i,
  /C\.?N\.?P\.?J/i,
  /LISTA\s+DE\s+PUBLICA[ÇC][ÕO]ES\s+POR\s+GRUPO/i,
  /^\s*P[ÁA]GINA\s*:?\s*\d+/i,
  /^\s*F[ÔO]LHA\s*:?\s*\d+/i,
  /^\s*AV\.?\s/i,
  /^\s*\d+\s*\/\s*\d+\s*$/,
];

/**
 * Tira do texto bruto tudo que e artefato de paginacao: o marcador {0:#}, o
 * form feed e as linhas de cabecalho institucional repetidas.
 */
function limparPaginacao(textoBruto) {
  const semMarcadores = String(textoBruto)
    .replace(/\{0:#\}/g, " ")
    .replace(/\f/g, "\n");

  return semMarcadores
    .split(/\r?\n/)
    .filter((linha) => !RUIDO_DE_PAGINA.some((padrao) => padrao.test(linha)))
    .join("\n");
}

/**
 * Data de emissao do relatorio, no formato dd/mm/aaaa, procurada no inicio do
 * arquivo. Devolve ISO (aaaa-mm-dd) ou null.
 */
function extrairDataEmissao(texto) {
  const inicio = String(texto).slice(0, 4000);
  const achado = inicio.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!achado) return null;
  const [, dia, mes, ano] = achado;
  return `${ano}-${mes}-${dia}`;
}

/**
 * Total de publicacoes declarado no rodape do arquivo, ou null.
 */
function extrairTotalDeclarado(texto) {
  const achado = String(texto).match(TOTAL_DO_ARQUIVO);
  return achado ? Number(achado[1]) : null;
}

/**
 * Le uma linha da tabela de exemplares.
 *
 * Nao fatia por posicao de coluna: o alinhamento muda de arquivo para arquivo e
 * truncar por coluna corrompe tombos de quatro digitos. Trabalha por tokens,
 * na ordem definida na especificacao.
 */
function lerLinhaExemplar(linha) {
  const tokens = String(linha).trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  /* 2. o ultimo token e o ano do exemplar quando tem caractere nao numerico,
        ou quando tem quatro digitos e existe antes dele outro token puramente
        numerico de dois digitos ou mais */
  let ano = null;
  const ultimo = tokens[tokens.length - 1];
  const temNumeroAntes = tokens
    .slice(0, -1)
    .some((t) => /^\d{2,}$/.test(t));
  if (/\D/.test(ultimo) || (/^\d{4}$/.test(ultimo) && temNumeroAntes)) {
    ano = tokens.pop();
  }

  /* 3. do que restou, o ultimo token puramente numerico com dois digitos ou
        mais e o tombo */
  let tombo = null;
  for (let i = tokens.length - 1; i >= 0; i--) {
    if (/^\d{2,}$/.test(tokens[i])) {
      tombo = tokens[i];
      tokens.splice(i, 1);
      break;
    }
  }

  /* 4. do que restou, o primeiro token puramente numerico e o sequencial */
  let numeroSequencial = null;
  for (let i = 0; i < tokens.length; i++) {
    if (/^\d+$/.test(tokens[i])) {
      numeroSequencial = Number(tokens[i]);
      tokens.splice(i, 1);
      break;
    }
  }

  /* 5. o que sobrou e a edicao */
  const edicao = tokens.join(" ").trim() || null;

  return { numeroSequencial, edicao, tombo, ano };
}

/**
 * Extrai o valor de um rotulo dentro do bloco: tudo entre o rotulo e o proximo
 * rotulo conhecido, ou o inicio da tabela de exemplares.
 *
 * E o que resolve titulo quebrado em duas linhas e campo que caiu na pagina
 * seguinte: nenhuma suposicao de que os cinco campos estao em linhas seguidas.
 */
function extrairCampo(bloco, chave) {
  const rotulo = ROTULOS[chave];
  const achado = bloco.match(rotulo);
  if (!achado) return null;

  const depois = bloco.slice(achado.index + achado[0].length);

  /* corta no proximo rotulo, venha ele qual for, ou na tabela */
  let corte = depois.length;
  for (const outro of Object.values(ROTULOS)) {
    const m = depois.match(outro);
    if (m && m.index < corte) corte = m.index;
  }
  const mTabela = depois.match(CABECALHO_EXEMPLARES);
  if (mTabela && mTabela.index < corte) corte = mTabela.index;
  const mTotal = depois.match(TOTAL_DO_BLOCO);
  if (mTotal && mTotal.index < corte) corte = mTotal.index;

  const valor = depois.slice(0, corte).replace(/\s+/g, " ").trim();
  return valor || null;
}

/**
 * Le as linhas de exemplar de um bloco e devolve as lidas e as distintas.
 *
 * A deduplicacao por tombo e feita DENTRO da publicacao. Duas publicacoes
 * diferentes podem legitimamente carregar o mesmo numero de tombo: conferido
 * nas 33 listas reais, isso acontece 10 vezes. Ver README, "Correcoes de fato".
 */
function extrairExemplares(bloco) {
  const cabecalho = bloco.match(CABECALHO_EXEMPLARES);
  if (!cabecalho) return { lidos: [], distintos: [], defeitos: [] };

  let regiao = bloco.slice(cabecalho.index + cabecalho[0].length);
  const fim = regiao.match(TOTAL_DO_BLOCO);
  if (fim) regiao = regiao.slice(0, fim.index);

  const defeitos = [];
  const lidos = [];
  for (const linha of regiao.split(/\r?\n/)) {
    if (!linha.trim()) continue;
    const exemplar = lerLinhaExemplar(linha);
    if (!exemplar) continue;
    /* linha sem nenhum numero nao e exemplar, e sobra de layout */
    if (exemplar.tombo === null && exemplar.numeroSequencial === null) continue;
    lidos.push(exemplar);
  }

  const vistos = new Set();
  const distintos = [];
  for (const exemplar of lidos) {
    if (exemplar.tombo === null) {
      defeitos.push("linha de exemplar sem tombo identificavel");
      distintos.push(exemplar);
      continue;
    }
    if (vistos.has(exemplar.tombo)) {
      defeitos.push(`tombo ${exemplar.tombo} repetido no mesmo bloco`);
      continue;
    }
    vistos.add(exemplar.tombo);
    distintos.push(exemplar);
  }

  return { lidos, distintos, defeitos };
}

/**
 * Le o relatorio inteiro.
 *
 * Devolve { dataEmissao, totalPublicacoesDeclarado, publicacoes[], resumo }.
 * Nenhum registro e descartado em silencio: publicacao sem exemplar entra com
 * a lista vazia e um defeito anotado.
 */
function lerRelatorio(textoBruto) {
  /* a data de emissao fica na MESMA linha do cabecalho institucional que
     limparPaginacao remove, entao ela precisa ser lida antes da limpeza */
  const dataEmissao = extrairDataEmissao(textoBruto);

  const texto = limparPaginacao(textoBruto);
  const totalPublicacoesDeclarado = extrairTotalDeclarado(texto);

  /* separa os blocos pelo marcador de inicio, sem consumi-lo */
  const inicios = [];
  INICIO_BLOCO.lastIndex = 0;
  let achado;
  while ((achado = INICIO_BLOCO.exec(texto)) !== null) {
    inicios.push(achado.index);
  }

  const publicacoes = [];
  for (let i = 0; i < inicios.length; i++) {
    const bloco = texto.slice(inicios[i], inicios[i + 1] ?? texto.length);

    const codBruto = extrairCampo(bloco, "cod");
    const cod = codBruto ? codBruto.split(/\s+/)[0] : null;
    if (!cod) continue;

    const titulo = extrairCampo(bloco, "titulo");
    const grupo = extrairCampo(bloco, "grupo");
    const autor = extrairCampo(bloco, "autor");
    const anoBruto = extrairCampo(bloco, "ano");

    const { lidos, distintos, defeitos } = extrairExemplares(bloco);

    const declaradoNoBloco = bloco.match(TOTAL_DO_BLOCO);
    const exemplaresDeclarados = declaradoNoBloco ? Number(declaradoNoBloco[1]) : null;

    const anotacoes = defeitos.slice();
    if (distintos.length === 0) {
      anotacoes.push("publicacao sem nenhum exemplar no relatorio");
    }
    if (exemplaresDeclarados !== null && exemplaresDeclarados !== distintos.length) {
      anotacoes.push(
        `declarado ${exemplaresDeclarados}, extraido ${distintos.length}`
      );
    }
    if (!titulo) anotacoes.push("publicacao sem titulo");

    publicacoes.push({
      cod,
      titulo: titulo || "(sem titulo no relatorio)",
      tituloBusca: normalizar(titulo || ""),
      autor: autor || null,
      autorBusca: autor ? normalizar(autor) : null,
      /* ano fica como texto: a fonte traz (S.D), [s.d], [S. d.] */
      ano: anoBruto || null,
      grupo: grupo || null,
      exemplaresDeclarados,
      linhasLidas: lidos.length,
      exemplares: distintos,
      defeitos: anotacoes,
    });
  }

  const exemplaresLidos = publicacoes.reduce((s, p) => s + p.linhasLidas, 0);
  const exemplaresDistintos = publicacoes.reduce((s, p) => s + p.exemplares.length, 0);
  /* Conferido nos 33 relatorios reais: em 100% dos 3.856 blocos o total
     declarado no rodape e igual ao numero de LINHAS, nao ao de tombos
     distintos. Ele soma 15.405 contra 12.418 tombos reais. Por isso a RN02
     esta certa: esse numero serve para auditar a leitura, nunca para contar
     exemplares. */
  const exemplaresDeclarados = publicacoes.reduce(
    (s, p) => s + (p.exemplaresDeclarados || 0),
    0
  );

  return {
    dataEmissao,
    totalPublicacoesDeclarado,
    publicacoes,
    resumo: {
      publicacoesLidas: publicacoes.length,
      exemplaresLidos,
      exemplaresDistintos,
      exemplaresDeclarados,
      divergenciaExemplares: exemplaresDeclarados - exemplaresDistintos,
      divergenciaPublicacoes:
        totalPublicacoesDeclarado === null
          ? 0
          : publicacoes.length - totalPublicacoesDeclarado,
      publicacoesComDefeito: publicacoes.filter((p) => p.defeitos.length > 0).length,
    },
  };
}

/* ---------------------------------------------------------------------------
 * Reconstrucao do layout em colunas.
 *
 * O pdf-parse, na configuracao padrao, devolve estes relatorios sem espaco
 * nenhum e com as colunas fora da ordem visual: "TITULOPUBLICACAO:OQUEEQUIMICA"
 * e, pior, "79902ª11991", em que o tombo 7990 vem antes do numero do exemplar.
 * Reconstruir a linha a partir dessa string e adivinhacao, e adivinhar onde
 * termina um tombo de quatro digitos e exatamente a corrupcao que a
 * especificacao manda evitar.
 *
 * A saida abaixo e entregue ao pdf-parse pela opcao pagerender. Ela usa a
 * posicao x e y de cada fragmento para remontar linhas e colunas, produzindo
 * o mesmo texto que um extrator que preserva layout. Mantem a dependencia
 * exigida pela especificacao e resolve o problema na origem.
 * ------------------------------------------------------------------------- */

/* largura media de caractere na fonte do relatorio, usada para converter a
   lacuna horizontal entre dois fragmentos em numero de espacos */
const LARGURA_CARACTERE = 4.6;
/* variacao de baseline ainda considerada a mesma linha */
const TOLERANCIA_LINHA = 2.5;

function renderizarPaginaComLayout(pagina) {
  return pagina
    .getTextContent({ normalizeWhitespace: false, disableCombineTextItems: true })
    .then((conteudo) => {
      const linhas = new Map();

      for (const item of conteudo.items) {
        if (!item.str) continue;
        const x = item.transform[4];
        const y = item.transform[5];

        let chave = null;
        for (const existente of linhas.keys()) {
          if (Math.abs(existente - y) <= TOLERANCIA_LINHA) {
            chave = existente;
            break;
          }
        }
        if (chave === null) {
          chave = y;
          linhas.set(chave, []);
        }
        linhas.get(chave).push({ x, texto: item.str, largura: item.width || 0 });
      }

      /* y cresce para cima no PDF, entao a ordem de leitura e decrescente */
      const ordenadas = [...linhas.entries()].sort((a, b) => b[0] - a[0]);
      const saida = [];

      for (const [, fragmentos] of ordenadas) {
        fragmentos.sort((a, b) => a.x - b.x);
        let linha = "";
        let fimAnterior = null;
        for (const f of fragmentos) {
          if (fimAnterior !== null) {
            const lacuna = f.x - fimAnterior;
            if (lacuna > 1) {
              linha += " ".repeat(Math.max(1, Math.round(lacuna / LARGURA_CARACTERE)));
            }
          }
          linha += f.texto;
          fimAnterior = f.x + f.largura;
        }
        saida.push(linha);
      }

      return saida.join("\n");
    });
}

module.exports = {
  lerRelatorio,
  lerLinhaExemplar,
  renderizarPaginaComLayout,
  extrairCampo,
  extrairDataEmissao,
  extrairTotalDeclarado,
  limparPaginacao,
};
