@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo ================================================================
echo   ARQUITETURA BJJ - ARSENAL 360 (Servidor Local)
echo ================================================================
echo   Abrindo http://localhost:8080 no navegador...
echo   (Deixe esta janela aberta enquanto usar o site.)
echo   Para encerrar, feche esta janela ou pressione Ctrl+C.
echo ================================================================
echo.
start "" "http://localhost:8080"
"C:\Users\usuario\AppData\Local\Python\pythoncore-3.15-64\python.exe" -m http.server 8080
pause
