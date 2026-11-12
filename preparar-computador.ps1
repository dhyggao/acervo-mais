# =============================================================================
#  Acervo+ : prepara um computador novo para rodar o sistema
#
#  Instala Node.js e PostgreSQL, instala as dependencias do projeto, restaura o
#  banco a partir do backup e cria o usuario administrador.
#
#  COMO USAR
#    1. Copie a pasta do projeto para o computador novo.
#    2. Clique com o botao direito neste arquivo e escolha
#       "Executar com o PowerShell".
#       Se preferir o terminal, abra o PowerShell COMO ADMINISTRADOR e rode:
#          Set-ExecutionPolicy -Scope Process Bypass -Force
#          .\preparar-computador.ps1
#
#  O script pergunta a senha do banco e nao guarda nada fora do .env local.
# =============================================================================

$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $raiz

function Titulo($texto) {
    Write-Host ""
    Write-Host ("  " + $texto) -ForegroundColor Cyan
    Write-Host ("  " + ("-" * $texto.Length)) -ForegroundColor DarkCyan
}
function Ok($texto)    { Write-Host "    [ok]    $texto" -ForegroundColor Green }
function Aviso($texto) { Write-Host "    [aviso] $texto" -ForegroundColor Yellow }
function Erro($texto)  { Write-Host "    [erro]  $texto" -ForegroundColor Red }

function AtualizarCaminho {
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" +
                [System.Environment]::GetEnvironmentVariable("Path", "User")
}

function Existe($comando) {
    return [bool](Get-Command $comando -ErrorAction SilentlyContinue)
}

Write-Host ""
Write-Host "  ===========================================================" -ForegroundColor White
Write-Host "    ACERVO+  -  preparacao do computador" -ForegroundColor White
Write-Host "  ===========================================================" -ForegroundColor White

# ---------------------------------------------------------------- 0. checagens
Titulo "Verificando o ambiente"

$souAdmin = ([Security.Principal.WindowsPrincipal] `
    [Security.Principal.WindowsIdentity]::GetCurrent()
).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if ($souAdmin) { Ok "PowerShell com permissao de administrador" }
else {
    Aviso "Sem permissao de administrador."
    Aviso "As instalacoes podem falhar. Feche e abra o PowerShell como administrador."
}

if (Existe "winget") { Ok "winget disponivel" }
else {
    Erro "winget nao encontrado. Ele vem com o 'Instalador de Aplicativo' da Microsoft Store."
    Erro "Instale por https://apps.microsoft.com/detail/9nblggh4nns1 e rode este script de novo."
    Read-Host "Pressione Enter para sair"
    exit 1
}

if (-not (Test-Path "$raiz\package.json")) {
    Erro "Este script precisa estar na pasta do projeto, junto do package.json."
    Read-Host "Pressione Enter para sair"
    exit 1
}
Ok "pasta do projeto encontrada"

# ---------------------------------------------------------------- 1. Node.js
Titulo "1 de 7 - Node.js"

AtualizarCaminho
if (Existe "node") {
    Ok ("ja instalado: " + (node --version))
} else {
    Write-Host "    instalando Node.js LTS, aguarde alguns minutos..."
    # --source winget e obrigatorio: sem ele, a origem msstore pode falhar
    # com erro de certificado e o winget para por ambiguidade
    winget install --id OpenJS.NodeJS.LTS --source winget --exact --silent `
        --accept-package-agreements --accept-source-agreements
    AtualizarCaminho
    if (Existe "node") { Ok ("instalado: " + (node --version)) }
    else {
        Erro "Node nao ficou disponivel. Feche e abra o PowerShell e rode o script de novo."
        Read-Host "Pressione Enter para sair"
        exit 1
    }
}

# ---------------------------------------------------------------- 2. banco
Titulo "2 de 7 - Banco de dados"

# se o .env ja existe, a senha do banco e a dele: pedir outra faria o sistema
# nao conseguir entrar no banco que acabou de ser instalado
$senhaTexto = $null
if (Test-Path "$raiz\.env") {
    $linhaSenha = Select-String -Path "$raiz\.env" -Pattern "^DB_SENHA=(.*)$"
    if ($linhaSenha) { $senhaTexto = $linhaSenha.Matches[0].Groups[1].Value.Trim() }
}

$servico = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue |
           Select-Object -First 1

if ($servico) {
    Ok ("ja instalado: servico " + $servico.Name + " (" + $servico.Status + ")")
    if ($servico.Status -ne "Running") {
        Start-Service $servico.Name
        Ok "servico iniciado"
    }
} else {
    if (-not $senhaTexto) {
        Write-Host "    O PostgreSQL precisa de uma senha para o usuario postgres."
        Write-Host "    Use so letras e numeros. Ela fica guardada no arquivo .env do projeto."
        $senhaSegura = Read-Host "    Senha do usuario postgres" -AsSecureString
        $senhaTexto = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
            [Runtime.InteropServices.Marshal]::SecureStringToBSTR($senhaSegura))
    }

    Write-Host "    instalando PostgreSQL 17, aguarde alguns minutos..."
    winget install --id PostgreSQL.PostgreSQL.17 --source winget --exact --silent `
        --accept-package-agreements --accept-source-agreements `
        --custom "--superpassword $senhaTexto --serverport 5432"
    Start-Sleep -Seconds 10
    $servico = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($servico) { Ok "PostgreSQL instalado" }
    else {
        Erro "A instalacao do PostgreSQL nao concluiu. Instale manualmente por"
        Erro "https://www.postgresql.org/download/windows/ e rode este script de novo."
        Read-Host "Pressione Enter para sair"
        exit 1
    }
}

# localiza o cliente de linha de comando, na versao mais nova instalada
$cliente = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
           Sort-Object { [int]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (-not $cliente) {
    Erro "Nao encontrei o psql.exe. Confira a instalacao do banco."
    Read-Host "Pressione Enter para sair"
    exit 1
}
Ok ("cliente do banco: " + $cliente.FullName)

# ---------------------------------------------------------------- 3. .env
Titulo "3 de 7 - Configuracao (.env)"

if (Test-Path "$raiz\.env") {
    Ok ".env ja existe, mantido como esta"
    $senhaBanco = $senhaTexto
} else {
    if (-not $senhaTexto) {
        $s = Read-Host "    Senha do usuario postgres" -AsSecureString
        $senhaTexto = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
            [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
    }
    $senhaBanco = $senhaTexto

    $letras = [char[]]"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    $segredo = -join (1..48 | ForEach-Object { $letras | Get-Random })
    # senha do admin propria de cada instalacao: uma senha fixa aqui valeria em
    # toda copia do sistema, para quem lesse este arquivo
    $senhaAdmin = -join (1..16 | ForEach-Object { $letras | Get-Random })

    @"
PORTA=3000
NODE_ENV=development
DB_HOST=localhost
DB_PORTA=5432
DB_USUARIO=postgres
DB_SENHA=$senhaBanco
DB_NOME=acervo_mais
SESSAO_SEGREDO=$segredo
SESSAO_HORAS=12
ADMIN_NOME=Administrador
ADMIN_EMAIL=admin@ciesa.br
ADMIN_SENHA=$senhaAdmin
UPLOAD_MAX_MB=25
URL_PUBLICA=
"@ | Set-Content "$raiz\.env" -Encoding utf8
    Ok ".env criado com segredo de sessao e senha de admin gerados na hora"
}

# ---------------------------------------------------------------- 4. pacotes
Titulo "4 de 7 - Dependencias do projeto"

if (Test-Path "$raiz\node_modules") {
    Ok "node_modules ja existe"
} else {
    Write-Host "    rodando npm install, aguarde..."
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -eq 0) { Ok "dependencias instaladas" }
    else {
        Erro "npm install falhou. Leia a mensagem acima."
        Read-Host "Pressione Enter para sair"
        exit 1
    }
}

# ---------------------------------------------------------------- 5. banco
Titulo "5 de 7 - Restaurando o acervo"

$env:PGPASSWORD = $senhaBanco
$env:PGCLIENTENCODING = "UTF8"
$env:PGOPTIONS = "-c client_min_messages=warning"

function Psql {
    & $cliente.FullName -U postgres -h localhost @args
}

$existe = Psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'acervo_mais'"
if ($LASTEXITCODE -ne 0) {
    Erro "nao consegui entrar no banco. Confira se DB_SENHA no .env e a senha do postgres."
    $env:PGPASSWORD = $null
    Read-Host "Pressione Enter para sair"
    exit 1
}
if (-not $existe) {
    Psql -d postgres -c "CREATE DATABASE acervo_mais ENCODING 'UTF8' TEMPLATE template0" | Out-Null
    Ok "banco acervo_mais criado"
}

# o backup do banco fica fora do GitHub, porque tem dados pessoais: ele viaja
# na pasta backups, levada por pendrive. Vale o mais recente feito em PostgreSQL;
# os .sql antigos, de MariaDB, nao entram neste banco.
$backup = Get-ChildItem "$raiz\backups\*pg_dados_atuais*.sql" -ErrorAction SilentlyContinue |
          Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName

if ($backup) {
    Write-Host ("    restaurando " + (Split-Path $backup -Leaf) + ", com o acervo completo...")
    Psql -d acervo_mais -v ON_ERROR_STOP=1 -q -f $backup
    if ($LASTEXITCODE -eq 0) { Ok "banco restaurado a partir do backup" }
    else { Erro "falha ao restaurar. Leia a mensagem acima." }
} else {
    Aviso "backup nao encontrado; criando o banco vazio pelos scripts"
    foreach ($f in @("01_schema.sql", "02_seed.sql", "04_seed_cursos.sql")) {
        Psql -d acervo_mais -v ON_ERROR_STOP=1 -q -f "$raiz\sql\$f"
    }
    Aviso "banco criado SEM o acervo. Importe os PDFs pela tela de gestao."
}

$conta = Psql -d acervo_mais -tAc "SELECT (SELECT COUNT(*) FROM publicacao) || ' titulos, ' || (SELECT COUNT(*) FROM exemplar) || ' exemplares'"
if ($conta) { Ok ("acervo no banco: " + ($conta -join "").Trim()) }
$env:PGPASSWORD = $null
$env:PGOPTIONS = $null

# ---------------------------------------------------------------- 6. admin
Titulo "6 de 7 - Usuario administrador"

node src/scripts/criar-admin.js
if ($LASTEXITCODE -eq 0) { Ok "administrador pronto" } else { Aviso "confira o .env e rode: npm run criar-admin" }

# ---------------------------------------------------------------- 7. atalhos
Titulo "7 de 7 - Link publico e atalhos"

# o cloudflared e opcional: sem ele, o compartilhar.bat usa o localhost.run
# pelo SSH do Windows, so que mais lento
$cloudflared = (Test-Path "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe") -or
               (Test-Path "$env:ProgramFiles\cloudflared\cloudflared.exe") -or (Existe "cloudflared")
if ($cloudflared) {
    Ok "cloudflared ja instalado"
} else {
    Write-Host "    instalando o cloudflared, usado pelo link publico..."
    winget install --id Cloudflare.cloudflared --source winget --exact --silent `
        --accept-package-agreements --accept-source-agreements
    if ($LASTEXITCODE -eq 0) { Ok "cloudflared instalado" }
    else { Aviso "cloudflared nao instalou; o compartilhar.bat vai usar o localhost.run" }
}

$areaDeTrabalho = [Environment]::GetFolderPath("Desktop")
$shell = New-Object -ComObject WScript.Shell
foreach ($a in @(
    @{ nome = "Acervo+ - abrir sistema"; alvo = "iniciar.bat"; texto = "Liga o Acervo+ neste computador" },
    @{ nome = "Acervo+ - compartilhar link"; alvo = "compartilhar.bat"; texto = "Liga o Acervo+ e abre um link para outras pessoas testarem" }
)) {
    $atalho = $shell.CreateShortcut((Join-Path $areaDeTrabalho ($a.nome + ".lnk")))
    $atalho.TargetPath = Join-Path $raiz $a.alvo
    $atalho.WorkingDirectory = $raiz
    $atalho.Description = $a.texto
    $atalho.Save()
    Ok ("atalho na area de trabalho: " + $a.nome)
}

# ---------------------------------------------------------------- fim
Write-Host ""
Write-Host "  ===========================================================" -ForegroundColor Green
Write-Host "    TUDO PRONTO" -ForegroundColor Green
Write-Host "  ===========================================================" -ForegroundColor Green
Write-Host ""
$cfgFinal = @{}
Get-Content "$raiz\.env" | ForEach-Object { if ($_ -match '^\s*([A-Z_]+)=(.*)$') { $cfgFinal[$matches[1]] = $matches[2].Trim() } }

Write-Host "    Na area de trabalho:"
Write-Host "      'Acervo+ - abrir sistema'      liga o sistema neste computador"
Write-Host "      'Acervo+ - compartilhar link'  liga e gera um link para mandar no WhatsApp"
Write-Host ""
Write-Host "    Endereco:  http://localhost:3000"
Write-Host "    Gestao:    http://localhost:3000/admin.html"
Write-Host ("    Entrar:    " + $cfgFinal['ADMIN_EMAIL'])
Write-Host ("    Senha:     " + $cfgFinal['ADMIN_SENHA']) -ForegroundColor Yellow
Write-Host "    ANOTE a senha acima. Ela tambem fica em ADMIN_SENHA, no arquivo .env."
Write-Host ""
Write-Host "    Deixe a janela preta do iniciar.bat ABERTA durante a apresentacao:"
Write-Host "    fechar a janela desliga o catalogo."
Write-Host ""
Read-Host "  Pressione Enter para fechar"
