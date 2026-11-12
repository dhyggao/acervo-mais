@echo off
chcp 65001 >nul
title Acervo+ : instalacao
rem Dois cliques aqui num computador novo. Abre o preparar-computador.ps1 como
rem administrador e sem o bloqueio de scripts do PowerShell, que sao as duas
rem falhas mais comuns de quem roda o .ps1 direto.
echo.
echo   Acervo+ : abrindo o instalador como administrador...
echo   Se o Windows perguntar "Deseja permitir que este aplicativo faca
echo   alteracoes", clique em SIM.
echo.
powershell -NoProfile -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File \"%~dp0preparar-computador.ps1\"'"
if errorlevel 1 (
  echo   [ERRO] O instalador nao abriu. Clique com o botao direito em
  echo   preparar-computador.ps1 e escolha "Executar com o PowerShell".
  pause
)
