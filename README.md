# Acervo+

Sistema de consulta ao acervo **físico** da biblioteca do Centro Universitário de
Ensino Superior do Amazonas (CIESA), desenvolvido no Projeto Integrador e no
Projeto de Extensão do curso de Análise e Desenvolvimento de Sistemas.

## Equipe

- **José Lima da Mota Neto**
- **Rodrigo Miranda Braga**

Acadêmicos do curso de Análise e Desenvolvimento de Sistemas do CIESA, Manaus,
2026.

Não substitui a plataforma Minha Biblioteca, que é o acervo digital contratado
pela instituição. O Acervo+ cobre o acervo físico, que é outro conjunto de obras
e tem outro problema de acesso.

Base atual: **3.815 publicações**, **12.240 exemplares** e **32 áreas**,
carregadas dos 33 relatórios em PDF emitidos pela própria biblioteca.

**No ar:** <https://acervo-ciesa.onrender.com>, em plano gratuito, para testes e
avaliação. A avaliação anônima fica em
<https://acervo-ciesa.onrender.com/avaliar.html>. Ainda não é uma implantação
oficial do CIESA (veja [Hospedagem](#hospedagem-render--neon)).

## Como subir

Precisa de Node 20 ou superior e de um servidor PostgreSQL 14 ou superior.

```bash
npm install
createdb -U postgres -E UTF8 -T template0 acervo_mais
psql -U postgres -d acervo_mais -f sql/01_schema.sql
psql -U postgres -d acervo_mais -f sql/02_seed.sql
psql -U postgres -d acervo_mais -f sql/04_seed_cursos.sql
cp .env.example .env      # preencha DB_USUARIO, DB_SENHA e SESSAO_SEGREDO
npm start
```

O catálogo abre em <http://localhost:3000>. Para encerrar, `Ctrl+C` na janela do
terminal.

**No Windows, sem terminal:** dê um duplo clique em `iniciar.bat`. Ele confere o
Node, confere o `.env`, instala as dependências na primeira vez, sobe o servidor
e abre o navegador. Deixe a janela preta aberta enquanto estiver usando o site:
fechá-la desliga o catálogo.

**Para outras pessoas testarem pelo celular:** dê um duplo clique em
`compartilhar.bat`. Ele liga o servidor se precisar, abre um link público por um
túnel gratuito (Cloudflare e, se ela não responder, localhost.run), deixa o link
copiado para colar no WhatsApp e mostra um QR code. Enquanto a janela estiver
aberta, o notebook não dorme. O link muda a cada vez que o script abre, e o do
localhost.run pode mudar sozinho: o novo aparece na mesma janela. Para um endereço
fixo, use o site hospedado (seção [Hospedagem](#hospedagem-render--neon)).

O servidor **não sobe sozinho quando o computador liga**. Depois de reiniciar a
máquina, o banco volta sozinho, porque o PostgreSQL é serviço do Windows, mas o Node
precisa ser iniciado de novo. Se a tela der erro de conexão, quase sempre é isso.

Rodando assim, o sistema é **local**: `localhost` é um endereço que só existe
dentro da máquina que está rodando o servidor. Nenhum colega alcança esse
endereço do computador dele, e o GitHub Pages não serve este projeto, porque
Pages só entrega arquivos estáticos e aqui há Node e banco de dados. Para acesso
de fora, sem o computador ligado, existe a versão hospedada.

## Hospedagem (Render + Neon)

A versão pública roda em dois serviços gratuitos, na mesma região (Estados
Unidos, leste), para que cada busca não atravesse o continente:

- **Render**: executa o servidor Node. A configuração está em `render.yaml`
  (Blueprint): instala só as dependências de produção, sobe com `npm start` e
  confere `/api/saude` para saber se o serviço está vivo.
- **Neon**: guarda o banco PostgreSQL. O conteúdo foi restaurado de um backup do
  banco local, com a contagem conferida tabela a tabela.

Para montar do zero:

1. No Neon, crie um projeto na região **AWS US East 1** e restaure nele um
   backup gerado com `pg_dump` do banco local.
2. No Render, **New > Blueprint** e escolha este repositório. Ele lê o
   `render.yaml` e pede dois valores:
   - `DATABASE_URL`: o endereço de conexão do Neon (botão *Connect*, com
     *Connection pooling* desligado). Leva a senha do banco, por isso fica só
     no painel do Render, nunca no repositório;
   - `URL_PUBLICA`: o endereço que o Render der ao site, usado nos QR Codes.
3. Clique em **Deploy Blueprint**. A cada `git push` na `main`, o Render
   publica a versão nova sozinho.

O `render.yaml` já define o resto: `NODE_ENV=production` (cookie de sessão só
por HTTPS, com o proxy do Render como confiável), `DB_SSL=1`, `DB_FUSO` em
`America/Manaus` e um `SESSAO_SEGREDO` gerado pelo próprio Render.

Limites do plano gratuito: o site **dorme após 15 minutos sem acesso** e o
primeiro acesso depois disso leva cerca de 50 segundos. Antes de uma
apresentação, abra o site alguns minutos antes. Uma implantação pelo CIESA
pediria domínio próprio, plano sem suspensão, cópia de segurança periódica e um
responsável pela manutenção.

## Instalar em outro computador (Windows)

Num computador novo, dois cliques em `INSTALAR.bat` abrem o
`preparar-computador.ps1` como administrador. Ele instala Node e PostgreSQL,
instala as dependências, restaura o banco a partir do backup mais recente em
`backups/` e cria o administrador. A pasta `backups/` não vai para o GitHub,
porque a cópia do banco tem dados pessoais; sem ela, o banco é montado com os
comandos da seção [Como subir](#como-subir).

## Como importar as listas da biblioteca

Coloque os relatórios em `dados/` e rode:

```bash
npm run importar -- "dados/Acervo Físico - Economia.pdf"
```

Aceita PDF no formato **LISTA DE PUBLICAÇÕES POR GRUPO** e CSV com as colunas
`cod_publicacao;titulo;autor;ano;edicao;grupo;exemplares;tombos;arquivo_origem;data_relatorio`,
mais as opcionais `assunto`, `editora` e `titulo_original`.

A bibliotecária também importa pela tela, em **Gestão da biblioteca**, sem
precisar de terminal.

Reimportar a mesma área é idempotente: rodar duas vezes deixa o banco no mesmo
estado. Verificado carregando os 33 arquivos duas vezes seguidas, com as
publicações paradas em 3.815 e os exemplares em 12.240; só o histórico de
importações cresce, que é a trilha de auditoria.

## Como criar o primeiro usuário

Preencha `ADMIN_NOME`, `ADMIN_EMAIL` e `ADMIN_SENHA` no `.env` e rode:

```bash
npm run criar-admin
```

A senha nunca fica no código nem em claro no banco: é gravada com hash bcrypt de
custo 12. Depois disso, entre em <http://localhost:3000/login.html>.

Alunos criam a própria conta pela tela. Consultar o acervo **não exige login**:
a busca aberta é o que alimenta o relatório de demanda não atendida, que é o
problema que a bibliotecária descreveu na entrevista.

## Reserva com protocolo

O aluno reserva pela ficha e recebe um protocolo no formato `R260919-001`, que
apresenta no balcão. O número é único no banco, e essa restrição é o que impede
dois pedidos simultâneos receberem o mesmo. A mesma obra não pode ser reservada
duas vezes pela mesma pessoa enquanto a primeira estiver em aberto.

A reserva **não promete disponibilidade**: os relatórios não trazem situação de
empréstimo, então o sistema registra a intenção e entrega um número para o
atendimento resolver. A tela diz isso ao aluno.

No painel da biblioteca, a **fila de retirada** lista os pedidos em aberto na
ordem em que chegaram, com nome, matrícula, curso e o CPF mascarado, e os botões
de marcar como entregue ou cancelar. O CSV de uso interno traz o CPF completo,
porque é o documento que o atendimento confere.

## Filtro por curso

O aluno de Análise e Desenvolvimento de Sistemas não sabe se o livro está em
Informática, Matemática ou Estatística. O curso reúne essas áreas num recorte
só, e curso e área são filtros concorrentes: escolher um solta o outro.

O agrupamento vive nas tabelas `curso` e `curso_area`, **não em código**, porque
é provisório. A bibliografia real de cada curso vem das coordenações e não
existe nos relatórios do acervo. Quando ela chegar, a correção é feita no banco,
sem tocar em programa, e a tela avisa que o agrupamento é uma proposta.

## Migração de bancos que já existem

O sistema nasceu em MariaDB e hoje roda em PostgreSQL. Quem ainda tem o banco
antigo cria o banco novo com os comandos de "Como subir", aponta o `.env` para
ele e roda, uma vez:

```bash
npm run migrar-do-mariadb
```

O comando copia as tabelas mantendo os ids e confere as contagens. Ele esvazia o
banco de destino antes de copiar. Instalações novas não precisam dele.

## Perfis e permissões

| Perfil | Pode |
|---|---|
| visitante | consultar o acervo |
| aluno | consultar e manter a lista de interesse |
| bibliotecário | importar listas, ver relatórios e a lista de alunos, redefinir senha de aluno |
| admin | tudo, mais ativar e desativar contas e redefinir senha de bibliotecário |

O bloqueio está no servidor. Esconder um botão na tela é conveniência, não
segurança.

**Esqueceu a senha?** O sistema não envia e-mail. O aluno vai ao balcão com
documento com foto, e o bibliotecário clica em **Redefinir**, na tela
**Alunos** do painel. Aparece uma senha provisória (por exemplo
`Livro-482731`), uma única vez, para passar à pessoa. A senha antiga deixa de
valer, quem estava logado naquela conta é desconectado, e o bloqueio por
tentativas erradas é liberado. A senha do administrador não muda pelo painel:
para ela, use `npm run criar-admin` com a nova `ADMIN_SENHA` no `.env`.

## Dados pessoais

Guardamos nome, e-mail, matrícula, CPF, curso e telefone. O CPF existe porque
é o que identifica a pessoa na fila do balcão, e aparece **mascarado** nas telas
de gestão, no formato `***.***.247-25`, completo apenas no CSV interno do setor.
Ele é validado pelos dois dígitos verificadores: sem isso, um erro de digitação
cria um segundo cadastro para a mesma pessoa e quebra a fila. A equipe da biblioteca vê **quem
está cadastrado**, porque um pedido no balcão precisa ter dono, mas **não vê o
que cada pessoa pesquisou nem quais títulos marcou**. Os relatórios de busca são
sempre somados. Contas são desativadas, nunca apagadas, para não quebrar o
histórico.

## Correções de fato na especificação

Duas afirmações do documento de construção não sobreviveram à conferência contra
os 33 relatórios reais. As duas estão tratadas no código.

**O tombo não é identificador único global.** A especificação pede `tombo` único
no sistema inteiro. Dez números de tombo pertencem a duas ou três publicações
diferentes, somando onze linhas em conflito: o tombo 1988, por exemplo, aparece
em *Economia*, em *A loucura do trabalho* e em *Adolescência normal*. Com a
restrição global o servidor responde `ERROR 1062` e a carga aborta. A unicidade
aplicada é por publicação, que é verdadeira no dado, e a colisão entre
publicações vira defeito registrado no log da importação.

**O `pdf-parse` não lê estes PDFs na configuração padrão.** Ele devolve o texto
sem espaço nenhum (`TITULOPUBLICAÇÃO:OQUEÉQUÍMICA`) e com as colunas fora da
ordem visual: a linha `1  2ª  7990  1991` sai como `79902ª11991`, com o tombo
antes do número do exemplar. Adivinhar onde termina um tombo de quatro dígitos é
justamente a corrupção que a especificação manda evitar. A solução mantém a
dependência exigida: `src/servicos/parserPdf.js` fornece ao `pdf-parse` uma
função de renderização própria, que remonta linhas e colunas pelas coordenadas
de cada fragmento.

## Limitações conhecidas dos dados

O total de exemplares declarado no rodapé de cada bloco **conta linhas, não
exemplares físicos**. Somando os 33 arquivos dá 15.405 contra 12.418 tombos
distintos, porque linhas de exemplar se repetem na origem. A contagem correta é
sempre a de tombos distintos.

Os relatórios **não trazem informação de empréstimo**. O sistema informa quantos
exemplares existem e quais são os tombos, e nunca afirma que algum está
disponível. A tela diz isso ao aluno em vez de deixá-lo concluir sozinho.

Não há ISBN nem localização física, e os campos `assunto`, `editora` e
`titulo_original` existem no banco mas ficam vazios: o sistema interno da
biblioteca os possui, os PDFs não.

O ano é texto, porque a fonte traz `(S.D)`, `[s.d]` e `[S. d.]`. Há sujeira de
digitação preservada de propósito, como `CONVITE ÁFILOSOFIA` e `MAX, KARL` no
lugar de Karl Marx: o dado original fica intacto no banco e a busca resolve,
ignorando acento e maiúscula.

Quatro publicações não têm nenhum exemplar, e são importadas com o defeito
anotado em vez de descartadas em silêncio.

Biologia aparece em dois arquivos, com emissões diferentes. São 33 relatórios e
32 áreas: por isso o importador processa 3.862 publicações e o banco guarda
3.815.

## Testes

```bash
npm test
```

Cobrem o parser em todos os defeitos verificados da fonte: bloco simples, tombos
repetidos, tombo de quatro dígitos sem truncar, ano não numérico, linha sem
tombo, bloco partido por quebra de página com o marcador `{0:#}`, publicação sem
exemplar e normalização de acento para busca.

## Estrutura

```
sql/        esquema e dados iniciais
src/
  db.js         pool de conexões e transações
  server.js     servidor Express
  rotas/        publicacoes, auth, interesses, importacoes, relatorios, usuarios
  servicos/     busca, importador, parserPdf, parserCsv, texto
  middleware/   sessao, permissao, erros, limitador
  scripts/      importar-cli, criar-admin
publico/    interface: index, login, interesses, admin
testes/     testes do parser
dados/      relatórios de origem, fora do controle de versão
```

## Dependências além das listadas na especificação

Nenhuma biblioteca extra foi adicionada. `src/servicos/texto.js` é um arquivo
novo, fora da estrutura proposta, criado porque o parser e a busca precisam
exatamente da mesma regra de normalização: duplicar essa função nos dois lugares
é o caminho curto para as duas versões divergirem e a busca deixar de encontrar
o que foi gravado.
