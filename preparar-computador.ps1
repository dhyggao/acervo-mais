# =============================================================================
#  Acervo+ : prepara um computador novo para rodar o sistema
#
#  Instala Node.js e MariaDB, instala as dependencias do projeto, restaura o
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
Titulo "1 de 6 - Node.js"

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
Titulo "2 de 6 - Banco de dados"

$servico = Get-Service -Name '*mariadb*', '*mysql*' -ErrorAction SilentlyContinue |
           Select-Object -First 1

if ($servico) {
    Ok ("ja instalado: servico " + $servico.Name + " (" + $servico.Status + ")")
    if ($servico.Status -ne "Running") {
        Start-Service $servico.Name
        Ok "servico iniciado"
    }
} else {
    Write-Host "    O MariaDB precisa de uma senha para o usuario root."
    Write-Host "    Anote a que voce escolher: ela vai no arquivo .env do projeto."
    $senhaSegura = Read-Host "    Senha do root do banco" -AsSecureString
    $senhaTexto = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($senhaSegura))

    Write-Host "    instalando MariaDB, aguarde..."
    winget install --id MariaDB.Server --source winget --exact --silent `
        --accept-package-agreements --accept-source-agreements `
        --custom "PASSWORD=$senhaTexto SERVICENAME=MariaDB"
    Start-Sleep -Seconds 10
    $servico = Get-Service -Name '*mariadb*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($servico) { Ok "MariaDB instalado" }
    else {
        Erro "A instalacao do MariaDB nao concluiu. Instale manualmente por"
        Erro "https://mariadb.org/download/ e rode este script de novo."
        Read-Host "Pressione Enter para sair"
        exit 1
    }
}

# localiza o cliente de linha de comando
$cliente = Get-ChildItem "C:\Program Files\MariaDB*\bin\mysql.exe",
                         "C:\Program Files\MySQL\*\bin\mysql.exe" `
           -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $cliente) {
    Erro "Nao encontrei o mysql.exe. Confira a instalacao do banco."
    Read-Host "Pressione Enter para sair"
    exit 1
}
Ok ("cliente do banco: " + $cliente.FullName)

# ---------------------------------------------------------------- 3. .env
Titulo "3 de 6 - Configuracao (.env)"

if (Test-Path "$raiz\.env") {
    Ok ".env ja existe, mantido como esta"
    $linhaSenha = Select-String -Path "$raiz\.env" -Pattern "^DB_SENHA=(.*)$"
    $senhaBanco = if ($linhaSenha) { $linhaSenha.Matches[0].Groups[1].Value } else { "" }
} else {
    if (-not $senhaTexto) {
        $s = Read-Host "    Senha do root do banco" -AsSecureString
        $senhaTexto = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
            [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
    }
    $senhaBanco = $senhaTexto

    $segredo = -join ((1..48) | ForEach-Object {
        [char[]]"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" | Get-Random
    })

    @"
PORTA=3000
NODE_ENV=development
DB_HOST=localhost
DB_PORTA=3306
DB_USUARIO=root
DB_SENHA=$senhaBanco
DB_NOME=acervo_mais
SESSAO_SEGREDO=$segredo
SESSAO_HORAS=12
ADMIN_NOME=Administrador
ADMIN_EMAIL=admin@ciesa.br
ADMIN_SENHA=biblioteca2026
UPLOAD_MAX_MB=25
URL_PUBLICA=
"@ | Set-Content "$raiz\.env" -Encoding utf8
    Ok ".env criado com um segredo de sessao gerado na hora"
}

# ---------------------------------------------------------------- 4. pacotes
Titulo "4 de 6 - Dependencias do projeto"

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
Titulo "5 de 6 - Restaurando o acervo"

$env:MYSQL_PWD = $senhaBanco
# o backup do banco fica fora do GitHub, porque tem dados pessoais: ele viaja
# na pasta backups, levada por pendrive. Vale o mais recente com os dados atuais.
$backup = Get-ChildItem "$raiz\backups\*dados_atuais*.sql" -ErrorAction SilentlyContinue |
          Sort-Object Name -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $backup) { $backup = "$raiz\sql\99_backup_completo.sql" }

if (Test-Path $backup) {
    Write-Host ("    restaurando " + (Split-Path $backup -Leaf) + ", com o acervo completo...")
    Get-Content $backup -Raw -Encoding UTF8 | & $cliente.FullName -u root --default-character-set=utf8mb4
    if ($LASTEXITCODE -eq 0) { Ok "banco restaurado a partir do backup" }
    else { Erro "falha ao restaurar. Confira se a senha do root esta correta no .env." }
} else {
    Aviso "backup nao encontrado; criando o banco vazio pelos scripts"
    foreach ($f in @("01_schema.sql", "02_seed.sql", "04_seed_cursos.sql")) {
        if (Test-Path "$raiz\sql\$f") {
            Get-Content "$raiz\sql\$f" -Raw -Encoding UTF8 | & $cliente.FullName -u root --default-character-set=utf8mb4
        }
    }
    Aviso "banco criado SEM o acervo. Importe os PDFs pela tela de gestao."
}

$conta = "USE acervo_mais; SELECT CONCAT((SELECT COUNT(*) FROM publicacao),' titulos, ',(SELECT COUNT(*) FROM exemplar),' exemplares') AS resumo;" |
         & $cliente.FullName -u root --default-character-set=utf8mb4 --skip-column-names 2>$null
if ($conta) { Ok ("acervo no banco: " + ($conta -join "").Trim()) }
$env:MYSQL_PWD = $null

# ---------------------------------------------------------------- 6. admin
Titulo "6 de 6 - Usuario administrador"

node src/scripts/criar-admin.js
if ($LASTEXITCODE -eq 0) { Ok "administrador pronto" } else { Aviso "confira o .env e rode: npm run criar-admin" }

# ---------------------------------------------------------------- fim
Write-Host ""
Write-Host "  ===========================================================" -ForegroundColor Green
Write-Host "    TUDO PRONTO" -ForegroundColor Green
Write-Host "  ===========================================================" -ForegroundColor Green
Write-Host ""
Write-Host "    Para abrir o sistema, use o atalho:  iniciar.bat"
Write-Host "    Ou pelo terminal, nesta pasta:       npm start"
Write-Host ""
Write-Host "    Endereco:  http://localhost:3000"
Write-Host "    Gestao:    http://localhost:3000/admin.html"
Write-Host "    Entrar:    admin@ciesa.br"
Write-Host "    Senha:     a que esta em ADMIN_SENHA no arquivo .env"
Write-Host ""
Write-Host "    Deixe a janela preta do iniciar.bat ABERTA durante a apresentacao:"
Write-Host "    fechar a janela desliga o catalogo."
Write-Host ""
Read-Host "  Pressione Enter para fechar"
