# =============================================================================
#  Acervo+ : liga o sistema e abre um link publico para outras pessoas usarem
#
#  Uso: dois cliques em compartilhar.bat. Deixe a janela ABERTA enquanto o
#  link estiver sendo usado; fechar a janela desliga o link e o servidor.
#
#  O link vem de um tunel gratuito. Primeiro tenta a Cloudflare, que e mais
#  rapida; se ela nao responder, usa o localhost.run pelo SSH do Windows.
#  Nenhum dos dois tem endereco fixo: o link muda a cada vez que abre, e o
#  do localhost.run pode mudar sozinho. Por isso este script fica vigiando e
#  mostra o link novo quando isso acontece.
# =============================================================================

$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot
$Host.UI.RawUI.WindowTitle = "Acervo+ : link publico"

# Fechar a janela no X mata este PowerShell sem passar pelo "finally", e o
# tunel ficaria aberto sem dono. Os processos abertos aqui entram num grupo
# do Windows (job object) que encerra todos quando este script termina, de
# qualquer jeito que termine.
Add-Type -Namespace Acervo -Name Grupo -MemberDefinition @'
[DllImport("kernel32.dll")] static extern IntPtr CreateJobObject(IntPtr a, string nome);
[DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int classe, IntPtr info, uint tamanho);
[DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr processo);
static IntPtr job = IntPtr.Zero;
public static bool Incluir(IntPtr processo) {
  if (job == IntPtr.Zero) {
    job = CreateJobObject(IntPtr.Zero, null);
    // JOBOBJECT_EXTENDED_LIMIT_INFORMATION: 144 bytes em 64 bits; LimitFlags fica no deslocamento 16
    int tamanho = IntPtr.Size == 8 ? 144 : 112;
    IntPtr info = Marshal.AllocHGlobal(tamanho);
    for (int i = 0; i < tamanho; i++) Marshal.WriteByte(info, i, 0);
    Marshal.WriteInt32(info, 16, 0x2000); // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    SetInformationJobObject(job, 9, info, (uint)tamanho); // 9 = ExtendedLimitInformation
    Marshal.FreeHGlobal(info);
  }
  return AssignProcessToJobObject(job, processo);
}
'@

$PORTA = 3000
$LOCAL = "http://localhost:$PORTA"
$LOGS = Join-Path $env:TEMP "acervo-mais"
New-Item -ItemType Directory -Force -Path $LOGS | Out-Null

function Escrever($texto, $cor = "Gray") { Write-Host "  $texto" -ForegroundColor $cor }

function Parar($mensagem) {
  Escrever "[ERRO] $mensagem" Red
  Write-Host ""
  Read-Host "  Pressione Enter para fechar" | Out-Null
  exit 1
}

function ServidorNoAr {
  try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "$LOCAL/").StatusCode -eq 200 } catch { $false }
}

function BancoNoAr {
  try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "$LOCAL/api/saude").StatusCode -eq 200 } catch { $false }
}

# cada processo grava a saida em dois arquivos, porque o Start-Process nao
# aceita o mesmo arquivo para a saida normal e para a de erro
function Iniciar($programa, $argumentos, $nome) {
  $saida = Join-Path $LOGS "$nome.out.log"
  $erro = Join-Path $LOGS "$nome.err.log"
  Remove-Item $saida, $erro -ErrorAction SilentlyContinue
  $p = Start-Process -FilePath $programa -ArgumentList $argumentos -NoNewWindow -PassThru `
    -RedirectStandardOutput $saida -RedirectStandardError $erro
  [void][Acervo.Grupo]::Incluir($p.Handle)
  return @{ processo = $p; logs = @($saida, $erro) }
}

# o processo continua escrevendo no log enquanto ele e lido: so abre com
# FileShare.ReadWrite, senao a leitura falha e o link nunca e encontrado
function LerLogs($t) {
  $texto = ""
  foreach ($arquivo in $t.logs) {
    try {
      $leitor = New-Object System.IO.StreamReader(
        [System.IO.File]::Open($arquivo, "Open", "Read", "ReadWrite"))
      $texto += $leitor.ReadToEnd()
      $leitor.Close()
    } catch { }
  }
  return $texto
}

# o ultimo link que aparece no log; o localhost.run escreve um novo quando troca
function UltimoLink($t) {
  $achados = [regex]::Matches((LerLogs $t), $t.padrao)
  if ($achados.Count -eq 0) { return $null }
  return $achados[$achados.Count - 1].Value
}

function EsperarLink($t, $segundos) {
  for ($i = 0; $i -lt $segundos; $i++) {
    $link = UltimoLink $t
    if ($link) { return $link }
    if ($t.processo.HasExited) { return $null }
    if ($t.falha -and (LerLogs $t) -match $t.falha) { return $null }
    Start-Sleep -Seconds 1
  }
  return $null
}

function Encerrar($t) {
  if ($t -and -not $t.processo.HasExited) { Stop-Process -Id $t.processo.Id -Force -ErrorAction SilentlyContinue }
}

function AcharCloudflared {
  $comando = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($comando) { return $comando.Source }
  foreach ($c in @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe")) {
    if (Test-Path $c) { return $c }
  }
  return $null
}

function AbrirTunel {
  $cloudflared = AcharCloudflared
  if ($cloudflared) {
    Escrever "Pedindo o link a Cloudflare..."
    $t = Iniciar $cloudflared @("tunnel", "--no-autoupdate", "--url", $LOCAL) "cloudflared"
    # o hifen exige um subdominio sorteado e evita casar com api.trycloudflare.com
    $t.padrao = "https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com"
    $t.falha = "failed to request quick Tunnel"
    # o servico gratuito chega a levar quase um minuto para devolver o link
    $t.link = EsperarLink $t 90
    if ($t.link) { return $t }
    Encerrar $t
    Escrever "A Cloudflare nao respondeu agora. Tentando o localhost.run..." Yellow
  }

  if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
    Escrever "O SSH do Windows nao esta instalado, e a Cloudflare tambem falhou." Yellow
    return $null
  }
  Escrever "Pedindo o link ao localhost.run..."
  $t = Iniciar "ssh" @("-T", "-o", "StrictHostKeyChecking=accept-new", "-o", "ServerAliveInterval=30",
    "-o", "ExitOnForwardFailure=yes", "-R", "80:localhost:$PORTA", "nokey@localhost.run") "localhostrun"
  $t.padrao = "https://[a-z0-9]+\.lhr\.life"
  $t.falha = $null
  $t.link = EsperarLink $t 45
  if ($t.link) { return $t }
  Encerrar $t
  return $null
}

function MostrarLink($link, $aviso) {
  Clear-Host
  Write-Host ""
  Write-Host "  ===================================================" -ForegroundColor Cyan
  Write-Host "    ACERVO+  -  link para compartilhar" -ForegroundColor Cyan
  Write-Host "  ===================================================" -ForegroundColor Cyan
  Write-Host ""
  if ($aviso) { Escrever $aviso Yellow; Write-Host "" }
  Write-Host "    Catalogo:   $link" -ForegroundColor Green
  Write-Host "    Avaliacao:  $link/avaliar.html" -ForegroundColor Green
  Write-Host ""
  # a mensagem leva os dois links: quem testa ja recebe onde avaliar
  $mensagem = "Teste o Acervo+, catalogo da biblioteca do CIESA (projeto de extensao): $link" +
    "`r`nDepois de procurar um livro, avalie em 2 minutos, sem se identificar: $link/avaliar.html"
  try {
    Set-Clipboard -Value $mensagem
    Escrever "A mensagem com os dois links ja esta copiada: e so colar no WhatsApp (Ctrl+V)."
  } catch {
    Escrever "Copie os links acima e mande no WhatsApp."
  }
  Escrever "Ou aponte a camera do celular para o QR code abaixo."
  & node -e "require('qrcode').toString(process.argv[1],{type:'terminal',small:true},(e,s)=>console.log(e?'':s))" $link
  Escrever "Mantenha esta janela ABERTA. Fechar a janela desliga o link." Yellow
  Escrever "Se o link mudar, o novo aparece aqui e ja vai para a area de copiar." Yellow
  Write-Host ""
}

# ------------------------------------------------------------- conferencias
Write-Host ""
Escrever "Preparando o Acervo+ para acesso de fora..." Cyan
Write-Host ""

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Parar "O Node.js nao foi encontrado nesta maquina. Instale em https://nodejs.org." }
if (-not (Test-Path ".env")) { Parar "O arquivo .env nao existe. Rode o preparar-computador.ps1 primeiro." }
if (-not (Test-Path "node_modules")) {
  Escrever "Primeira execucao: instalando as dependencias (so desta vez)..."
  & npm install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { Parar "A instalacao das dependencias falhou. Leia a mensagem acima." }
}

# o notebook nao dorme enquanto esta janela estiver aberta; com a tampa
# fechada vale a configuracao de energia do Windows
Add-Type -Namespace Acervo -Name Energia -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
[void][Acervo.Energia]::SetThreadExecutionState([uint32]2147483649)  # ES_CONTINUOUS | ES_SYSTEM_REQUIRED

$servidor = $null
$tunel = $null
try {
  # ---------------------------------------------------------------- servidor
  if (ServidorNoAr) {
    Escrever "O servidor ja estava ligado." Green
  } else {
    Escrever "Ligando o servidor..."
    $servidor = Iniciar "node" @("src/server.js") "servidor"
    for ($i = 0; $i -lt 60 -and -not (ServidorNoAr); $i++) {
      if ($servidor.processo.HasExited) { Parar "O servidor nao subiu. Veja o erro em $LOGS\servidor.err.log" }
      Start-Sleep -Seconds 1
    }
    if (-not (ServidorNoAr)) { Parar "O servidor nao respondeu em 60 segundos." }
    Escrever "Servidor ligado." Green
  }
  if (-not (BancoNoAr)) {
    Escrever "[AVISO] O banco PostgreSQL nao respondeu: o site abre, mas sem livros." Yellow
  }

  # ------------------------------------------------------------------- tunel
  while ($true) {
    $tunel = AbrirTunel
    if (-not $tunel) {
      Escrever "Nao foi possivel abrir o link agora. Nova tentativa em 30 segundos..." Yellow
      Escrever "Se continuar assim, confira a internet ou troque de rede (roteador do celular)." Yellow
      Start-Sleep -Seconds 30
      continue
    }
    MostrarLink $tunel.link
    $atual = $tunel.link
    # o navegador deste computador abre pelo link publico, e nao por localhost:
    # o QR Code de cada area aponta para o endereco por onde a pagina foi
    # aberta, e so o link publico abre no celular de quem estiver olhando
    Start-Process $tunel.link

    while (-not $tunel.processo.HasExited) {
      Start-Sleep -Seconds 5
      $novo = UltimoLink $tunel
      if ($novo -and $novo -ne $atual) {
        $atual = $novo
        MostrarLink $atual "O LINK MUDOU. Mande este novo link para quem estiver testando."
      }
      if ($servidor -and $servidor.processo.HasExited) {
        Escrever "O servidor parou. Ligando de novo..." Yellow
        $servidor = Iniciar "node" @("src/server.js") "servidor"
      }
    }
    Escrever "O link caiu. Abrindo outro..." Yellow
  }
} finally {
  Encerrar $tunel
  Encerrar $servidor
  [void][Acervo.Energia]::SetThreadExecutionState([uint32]2147483648)  # ES_CONTINUOUS: volta ao normal
}
