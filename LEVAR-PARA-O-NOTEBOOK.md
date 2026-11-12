# Levar o Acervo+ para outro computador

Guia para rodar o sistema no notebook, para a apresentação. O tempo total é de
15 a 25 minutos, quase todo de download.

**Faça isso com antecedência, não no dia.** Instalar banco de dados na frente da
banca é o tipo de risco que não compensa.

---

## O que já existe no notebook e o que falta

Você disse que já tem o Visual Studio Code e o pacote Office. Nenhum dos dois é
necessário para o sistema rodar; servem para abrir o código e os documentos.

O que o Acervo+ precisa de fato:

| Ferramenta | Para quê | Obrigatório |
|---|---|---|
| **Node.js 20 ou superior** | executa o servidor | sim |
| **PostgreSQL 14 ou superior** | guarda o acervo | sim |
| **Google Chrome, Edge ou Firefox** | abre o site | sim, qualquer um serve |
| Git | baixar e atualizar o projeto | opcional |

O Windows 10 e 11 já vêm com o Edge, então o navegador está resolvido.

---

## Caminho rápido: o script faz quase tudo

1. **Leve a pasta do projeto** para o notebook. Vale pendrive, OneDrive, ou
   `git clone` depois que o repositório estiver publicado. A pasta inteira tem
   cerca de 30 MB sem o `node_modules`.

   **A pasta `backups` não vem pelo GitHub.** Ela guarda a cópia do banco, que tem
   dados pessoais, e por isso fica fora do repositório. Se você usar `git clone`,
   copie a pasta `backups` por pendrive para dentro da pasta do projeto no
   notebook antes do passo 2. Pelo pendrive ou OneDrive, ela já vai junto.

2. No notebook, abra a pasta e dê dois cliques em **`INSTALAR.bat`**. Ele abre o
   `preparar-computador.ps1` já como administrador; quando o Windows perguntar se
   permite alterações, clique em **Sim**.

   Se o `INSTALAR.bat` não abrir, abra o PowerShell **como administrador**, vá até a
   pasta e rode:

   ```powershell
   Set-ExecutionPolicy -Scope Process Bypass -Force
   .\preparar-computador.ps1
   ```

3. O script instala o Node, instala o PostgreSQL, usando a senha que estiver no
   `.env` ou perguntando uma nova, instala as dependências, **restaura o banco completo a partir do backup** e
   cria o usuário administrador. Por último, instala o `cloudflared` e põe dois
   atalhos na área de trabalho. A senha do administrador aparece em amarelo no
   final: anote.

4. Ao terminar, use o atalho **Acervo+ - abrir sistema** e abra
   <http://localhost:3000>. Para outras pessoas testarem pelo celular, use o atalho
   **Acervo+ - compartilhar link**.

O backup fica em `backups/`, e o script usa o mais recente com os dados atuais,
com `pg_dados_atuais` no nome. Ele traz os 3.815 títulos
e 12.240 exemplares já prontos. É por isso que você **não precisa levar os 33
PDFs** nem esperar a importação rodar. Os `.sql` mais antigos da pasta são de
MariaDB e não entram neste banco.

Para gerar uma cópia nova antes de viajar, neste computador:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -U postgres -h localhost -d acervo_mais `
  --clean --if-exists --no-owner --exclude-table-data=sessions `
  -f backups\acervo_mais_pg_dados_atuais_AAAA-MM-DD.sql
```

Troque `AAAA-MM-DD` pela data do dia. Os logins ativos (`sessions`) ficam de fora
de propósito: não servem para restaurar e dariam acesso ao sistema.

---

## Caminho manual, se o script falhar

### 1. Node.js

Pelo PowerShell:

```powershell
winget install --id OpenJS.NodeJS.LTS --source winget --exact
```

Ou baixe o instalador em <https://nodejs.org/pt-br/download> e escolha a versão
LTS para Windows. Depois **feche e abra o PowerShell** e confira:

```powershell
node --version
```

### 2. PostgreSQL

```powershell
winget install --id PostgreSQL.PostgreSQL.17 --source winget --exact
```

Ou baixe em <https://www.postgresql.org/download/windows/>. Durante a instalação
ele pede a **senha do usuário postgres**: anote, porque ela vai no arquivo de
configuração.

### 3. Dependências do projeto

Na pasta do projeto:

```powershell
npm install
```

### 4. Arquivo de configuração

Copie `.env.example` para `.env` e preencha `DB_SENHA` com a senha do postgres,
`SESSAO_SEGREDO` com um texto longo e aleatório, e `ADMIN_NOME`, `ADMIN_EMAIL` e
`ADMIN_SENHA` com os dados do administrador.

### 5. Restaurar o banco

```powershell
$bin = "C:\Program Files\PostgreSQL\17\bin"
& "$bin\createdb.exe" -U postgres -h localhost -E UTF8 -T template0 acervo_mais
& "$bin\psql.exe" -U postgres -h localhost -d acervo_mais -f backups\acervo_mais_pg_dados_atuais_AAAA-MM-DD.sql
```

Ajuste o caminho conforme a versão instalada. Para conferir:

```powershell
& "$bin\psql.exe" -U postgres -h localhost -d acervo_mais -c "SELECT COUNT(*) FROM publicacao;"
```

Deve responder **3815**.

### 6. Usuário administrador

```powershell
npm run criar-admin
```

### 7. Subir o sistema

```powershell
npm start
```

E abrir <http://localhost:3000>.

---

## Acesso pelo celular

Vale a pena: mostrar o catálogo no celular da banca, aberto por QR code, é o que
prova que o sistema serve ao aluno no corredor da biblioteca, e não só na tela do
notebook. O servidor já atende a rede inteira, não apenas o próprio computador.

### Passo a passo

1. **Notebook e celular no mesmo Wi-Fi.**

2. **Descubra o endereço do notebook.** No PowerShell, na pasta do projeto:

   ```powershell
   ipconfig
   ```

   Procure a placa **Wi-Fi** e anote o **Endereço IPv4**, algo como
   `192.168.0.10`. Esse número muda a cada rede: o da sua casa não vale no CIESA.

3. **No celular, abra** `http://SEU-IP:3000`, por exemplo
   <http://192.168.0.10:3000>. Digite o endereço inteiro, com `http://` e com a
   porta `:3000`.

4. **Se não abrir**, o firewall do Windows está barrando. Abra o PowerShell
   **como administrador** e rode, uma única vez:

   ```powershell
   New-NetFirewallRule -DisplayName "Acervo+ (porta 3000)" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Any
   ```

### QR code das estantes

A grade de QR codes da gestão grava o endereço pelo qual **a página foi aberta**.
Se você gerar os códigos com o sistema aberto em `localhost`, eles só funcionam no
próprio notebook: o celular que ler vai tentar o `localhost` dele e não achar
nada. Para os QR codes abrirem no celular, abra a gestão pelo IP da rede, por
exemplo `http://192.168.0.10:3000/admin.html`, e só então gere ou imprima.

### Se a rede do CIESA isolar os aparelhos

Rede de visitante costuma impedir que um aparelho enxergue o outro, e aí o IP do
notebook simplesmente não responde no celular. O plano B não depende da
instituição:

1. Ative o **ponto de acesso** (roteador Wi-Fi) no seu celular.
2. Conecte o **notebook** nesse ponto de acesso.
3. Rode `ipconfig` no notebook de novo: o IP mudou.
4. Abra esse novo endereço no celular.

A rede passa a ser sua, e ninguém isola nada. Vale testar isso em casa antes, para
não descobrir na hora.

Uma observação: o acesso é por `http`, sem cadeado, porque é rede local. Alguns
navegadores de celular mostram "não seguro" na barra de endereço. É esperado, e
não impede o uso na demonstração.

---

## Checklist do dia da apresentação

- [ ] Notebook carregado e na tomada
- [ ] `iniciar.bat` executado, com a **janela preta aberta**
- [ ] <http://localhost:3000> abrindo e a busca respondendo
- [ ] Login de gestão funcionando em `admin@ciesa.br`
- [ ] IP do notebook anotado, com `ipconfig`
- [ ] Celular no mesmo Wi-Fi, abrindo `http://SEU-IP:3000`
- [ ] Documento e slides abertos, em `documentos/`
- [ ] Zoom do navegador em 100%, ou 110% se o projetor for pequeno

**Não feche a janela preta do terminal durante a apresentação.** Fechar a janela
desliga o servidor e o site para de responder no meio da demonstração.

---

## Roteiro sugerido da demonstração

1. Abrir a página inicial e mostrar o acervo organizado por área.
2. Buscar `chaui` e mostrar que encontra inclusive o registro com erro de
   digitação que veio do relatório da biblioteca.
3. Filtrar por curso, por exemplo Análise e Desenvolvimento de Sistemas, e
   mostrar que ele reúne seis áreas.
4. Abrir uma ficha, mostrar os tombos e fazer uma reserva, exibindo o protocolo.
5. Trocar para o tema escuro, pelo menu de cores.
6. Entrar na gestão e mostrar, nesta ordem: a fila de retirada com o protocolo
   que acabou de ser criado, o relatório de demanda não atendida e a grade de
   QR Codes para as estantes.
7. Fechar explicando o que falta e por quê: disponibilidade real depende de um
   relatório de circulação que a biblioteca ainda não forneceu.

---

## Plano B, se algo der errado no dia

O protótipo anterior, no repositório `acervo-biblioteca-ciesa`, é um **arquivo
HTML único** que abre com dois cliques em qualquer computador, sem instalar
nada. Ele não tem banco nem painel com dados somados, mas mostra o catálogo
completo funcionando.

Leve esse arquivo num pendrive. Se o notebook der problema, a apresentação
continua.
