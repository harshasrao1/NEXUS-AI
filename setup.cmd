@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe python -m venv .venv || goto fail
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto fail
call npm.cmd install || goto fail
call npm.cmd run build || goto fail
where ollama >nul 2>&1
if errorlevel 1 (
 echo Install Ollama from https://ollama.com/download/windows then run ollama pull qwen2.5:1.5b
) else (
 ollama pull qwen2.5:1.5b
)
pause
exit /b
:fail
echo Setup failed. Review the error above.
pause
exit /b 1
