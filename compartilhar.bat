@echo off
chcp 65001 >nul
title Acervo+ : link publico
rem Dois cliques aqui: liga o sistema e abre um link para outras pessoas
rem testarem pelo celular. O trabalho todo esta em compartilhar.ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0compartilhar.ps1"
