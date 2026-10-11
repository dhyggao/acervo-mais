@echo off
chcp 65001 >nul
title Acervo+ : servidor da biblioteca
cd /d "%~dp0"

echo.
echo   ===================================================
echo     ACERVO+  -  servidor do catalogo da biblioteca
echo   ===================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [ERRO] O Node.js nao foi encontrado nesta maquina.
  echo   Instale em https://nodejs.org e tente de novo.
  echo.
  pause
  exit /b 1
)

if not exist ".env" (
  echo   [ERRO] O arquivo .env nao existe.
  echo   Copie o .env.example para .env e preencha DB_USUARIO,
  echo   DB_SENHA e SESSAO_SEGREDO.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo   Primeira execucao: instalando as dependencias.
  echo   Isso leva alguns minutos e acontece so uma vez.
  echo.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo   [ERRO] A instalacao falhou. Leia a mensagem acima.
    pause
    exit /b 1
  )
)

rem "sc query" sem filtro lista so os servicos em execucao; o nome do servico
rem do PostgreSQL muda com a versao, por exemplo postgresql-x64-17
sc query | findstr /i "postgresql" >nul
if errorlevel 1 (
  echo   [AVISO] O servico do PostgreSQL nao parece estar rodando.
  echo   O catalogo vai abrir, mas sem dados.
  echo.
)

echo   Abrindo o catalogo no navegador em instantes...
echo.
echo   IMPORTANTE: deixe esta janela ABERTA enquanto usar o site.
echo   Fechar esta janela desliga o catalogo.
echo.
echo   Para encerrar, pressione Ctrl+C aqui.
echo.

start "" http://localhost:3000
npm start

echo.
echo   O servidor foi encerrado.
pause
