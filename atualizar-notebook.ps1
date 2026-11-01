<#
  Acervo+ : atualiza uma instalacao ja existente a partir desta copia.

  Roda NO NOTEBOOK, a partir da pasta trazida no pendrive. Copia o codigo novo
  por cima da instalacao antiga sem tocar em tres coisas que sao do notebook e
  nao daqui:

    .env          a senha do banco e o segredo de sessao daquela maquina
    node_modules  o bcrypt e compilado para a versao de Node instalada la
    uploads       arquivos enviados pela tela de gestao

  Antes de mexer, guarda uma copia do .env e um dump do banco atual, para que
  qualquer passo possa ser desfeito.

  Uso: clique com o botao direito neste arquivo e escolha
       "Executar com o PowerShell".
#>

$ErrorActionPreference = "Stop"

function Titulo($texto) {
    Write-Host ""
    Write-Host ("  " + $texto) -ForegroundColor Cyan
    Write-Host ("  " + ("-" * $texto.Length)) -ForegroundColor DarkGray
}
function Ok($texto)    { Write-Host ("    [ok]    " + $texto) -ForegroundColor Green }
function Aviso($texto) { Write-Host ("    [aviso] " + $texto) -ForegroundColor Yellow }
function Erro($texto)  { Write-Host ("    [ERRO]  " + $texto) -ForegroundColor Red }

$origem = Split-Path -Parent $MyInvocation.MyCommand.Path
$carimbo = Get-Date -Format "yyyy-MM-dd_HHmm"

Write-Host ""
Write-Host "  ===================================================" -ForegroundColor Cyan
Write-Host "    ACERVO+  -  atualizar a instalacao do notebook" -ForegroundColor Cyan
Write-Host "  ===================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "    Copia de origem: $origem"

# ---------------------------------------------------------------- 1. destino
Titulo "1 de 6 - Onde esta a instalacao antiga"

$sugestao = Join-Path $env:USERPROFILE "Documents\GitHub\acervo-mais"
if (Test-Path (Join-Path $sugestao "package.json")) {
    Write-Host "    Encontrei uma instalacao em:"
    Write-Host "      $sugestao"
    $resposta = Read-Host "    Usar esta pasta? (S/n)"
    if ($resposta -eq "" -or $resposta -match '^[sS]') { $destino = $sugestao }
}
if (-not $destino) {
    $destino = Read-Host "    Caminho completo da pasta do Acervo+ no notebook"
}
$destino = $destino.Trim('"').Trim()

if (-not (Test-Path (Join-Path $destino "package.json"))) {
    Erro "nao encontrei package.json em $destino"
    Erro "essa nao parece ser a pasta do Acervo+. Nada foi alterado."
    Read-Host "    Pressione Enter para sair"
    exit 1
}
if ((Resolve-Path $destino).Path -eq (Resolve-Path $origem).Path) {
    Erro "a origem e o destino sao a mesma pasta. Nada a fazer."
    Read-Host "    Pressione Enter para sair"
    exit 1
}
$temEnv = Test-Path (Join-Path $destino ".env")
if (-not $temEnv) {
    Aviso "essa instalacao nao tem .env. Voce vai precisar cria-lo depois,"
    Aviso "copiando o .env.example e preenchendo DB_SENHA e SESSAO_SEGREDO."
}
Ok "destino: $destino"

# ------------------------------------------------------- 2. o que ja existe la
Titulo "2 de 6 - Conferindo o que existe no notebook"

Push-Location $destino
$temGit = Test-Path (Join-Path $destino ".git")
if ($temGit) {
    $pendentes = git status --porcelain 2>$null
    if ($pendentes) {
        Aviso "ha alteracoes nao salvas no Git desta instalacao:"
        $pendentes | Select-Object -First 10 | ForEach-Object { Write-Host ("             " + $_) }
        Aviso "elas serao SOBRESCRITAS pelos arquivos da copia nova."
        $segue = Read-Host "    Continuar mesmo assim? (s/N)"
        if ($segue -notmatch '^[sS]') {
            Write-Host "    Cancelado. Nada foi alterado."
            Pop-Location
            Read-Host "    Pressione Enter para sair"
            exit 0
        }
    } else {
        Ok "nenhuma alteracao pendente no Git"
    }
}
Pop-Location

# ------------------------------------------------------------- 3. rede de seguranca
Titulo "3 de 6 - Copias de seguranca"

if ($temEnv) {
    $copiaEnv = Join-Path $destino (".env.backup-" + $carimbo)
    Copy-Item (Join-Path $destino ".env") $copiaEnv
    Ok ("configuracao guardada em " + (Split-Path $copiaEnv -Leaf))
}

$cfg = @{}
if ($temEnv) {
    Get-Content (Join-Path $destino ".env") | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.*)$' } |
        ForEach-Object { $cfg[$matches[1]] = $matches[2].Trim().Trim('"').Trim("'") }
}

# instalacao anterior a migracao: copiar por cima deixaria o sistema sem banco
if ($cfg['DB_PORTA'] -eq '3306') {
    Erro "esta instalacao ainda usa MariaDB (DB_PORTA=3306 no .env), e o sistema agora usa PostgreSQL."
    Erro "Rode preparar-computador.ps1 nela e depois: npm run migrar-do-mariadb. Nada foi alterado."
    Read-Host "    Pressione Enter para sair"
    exit 1
}

$binarios = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
            Sort-Object { [int]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
$banco = $cfg['DB_NOME']
$env:PGCLIENTENCODING = "UTF8"
$env:PGOPTIONS = "-c client_min_messages=warning"
if ($binarios -and $banco) {
    $pastaBackups = Join-Path $destino "backups"
    if (-not (Test-Path $pastaBackups)) { New-Item -ItemType Directory -Force $pastaBackups | Out-Null }
    $saida = Join-Path $pastaBackups ("notebook_antes_da_atualizacao_" + $carimbo + ".sql")
    $env:PGPASSWORD = $cfg['DB_SENHA']
    & (Join-Path $binarios.DirectoryName "pg_dump.exe") -U $cfg['DB_USUARIO'] -h localhost -d $banco `
        --clean --if-exists --no-owner --exclude-table-data=sessions -f $saida
    $env:PGPASSWORD = $null
    if (Test-Path $saida) { Ok ("banco atual salvo em backups\" + (Split-Path $saida -Leaf)) }
    else { Aviso "nao consegui salvar o banco atual; siga so se tiver certeza" }
} else {
    Aviso "sem PostgreSQL ou sem DB_NOME no .env: o banco atual nao foi copiado"
}

# ---------------------------------------------------------------- 4. copia
Titulo "4 de 6 - Copiando os arquivos novos"

$log = robocopy $origem $destino /E /XF ".env" /XD "node_modules" "uploads" /NFL /NDL /NJH /NP
$codigo = $LASTEXITCODE
if ($codigo -ge 8) {
    Erro "a copia falhou (codigo $codigo). O .env e o backup do banco continuam intactos."
    Read-Host "    Pressione Enter para sair"
    exit 1
}
Ok "arquivos atualizados (.env, node_modules e uploads preservados)"

$sobra = Join-Path $destino "sql\99_backup_completo.sql"
if (Test-Path $sobra) {
    Remove-Item $sobra -Force
    Ok "backup antigo em sql\ removido: ele saiu do projeto e tinha dados pessoais"
}

# ------------------------------------------------------------ 5. dependencias
Titulo "5 de 6 - Dependencias"

Push-Location $destino
npm install --no-audit --no-fund
if ($LASTEXITCODE -eq 0) { Ok "dependencias em dia" }
else {
    Erro "npm install falhou. Leia a mensagem acima e rode de novo nesta pasta."
    Pop-Location
    Read-Host "    Pressione Enter para sair"
    exit 1
}
Pop-Location

# ------------------------------------------------------------------ 6. banco
Titulo "6 de 6 - Dados do acervo"

$novo = Get-ChildItem (Join-Path $destino "backups\*pg_dados_atuais*.sql") -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | Select-Object -First 1
$cliente = $binarios

if ($novo -and $cliente -and $banco) {
    Write-Host "    A copia traz os dados de: " -NoNewline
    Write-Host $novo.Name -ForegroundColor White
    Write-Host "    Restaurar substitui o conteudo atual do banco do notebook."
    Write-Host "    (o banco de antes ja foi salvo no passo 3)"
    $restaurar = Read-Host "    Restaurar agora? (s/N)"
    if ($restaurar -match '^[sS]') {
        $env:PGPASSWORD = $cfg['DB_SENHA']
        & $cliente.FullName -U $cfg['DB_USUARIO'] -h localhost -d $banco -v ON_ERROR_STOP=1 -q -f $novo.FullName
        if ($LASTEXITCODE -eq 0) { Ok "banco restaurado" } else { Erro "falha ao restaurar; o banco antigo continua no arquivo do passo 3" }
        $resumo = & $cliente.FullName -U $cfg['DB_USUARIO'] -h localhost -d $banco -tAc "SELECT (SELECT COUNT(*) FROM publicacao) || ' titulos, ' || (SELECT COUNT(*) FROM exemplar) || ' exemplares, ' || (SELECT COUNT(*) FROM usuario) || ' usuarios'"
        $env:PGPASSWORD = $null
        if ($resumo) { Ok ("no banco agora: " + ($resumo -join "").Trim()) }
    } else {
        Write-Host "    Pulado. O notebook segue com os dados que ja tinha."
    }
} else {
    Aviso "nenhum backup de dados atuais encontrado em backups\; o banco ficou como estava"
}

# ---------------------------------------------------------------------- fim
Write-Host ""
Write-Host "  ===========================================================" -ForegroundColor Green
Write-Host "    ATUALIZADO" -ForegroundColor Green
Write-Host "  ===========================================================" -ForegroundColor Green
Write-Host ""
Write-Host "    Para subir o sistema:  iniciar.bat   (deixe a janela aberta)"
Write-Host "    Endereco:             http://localhost:3000"
Write-Host "    Gestao:               http://localhost:3000/admin.html"
Write-Host ""
Write-Host "    Se algo sair errado, esta tudo guardado na pasta do projeto:"
Write-Host "      .env.backup-$carimbo"
Write-Host "      backups\notebook_antes_da_atualizacao_$carimbo.sql"
Write-Host ""
Read-Host "    Pressione Enter para fechar"
