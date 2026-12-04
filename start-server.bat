@echo off
title AnyQuiz server
cd /d "%~dp0"
where py >nul 2>nul && (py -3 server.py %*) || (python server.py %*)
echo.
pause
