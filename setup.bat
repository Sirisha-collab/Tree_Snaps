@echo off
REM One-time setup for Windows
cd /d "%~dp0"
echo Setting up TreeSnap AI backend...
cd backend
python -m venv .venv || goto :error
.venv\Scripts\python.exe -m pip install --upgrade pip
.venv\Scripts\python.exe -m pip install -r requirements.txt || goto :error
if not exist .env copy .env.example .env
cd ..\frontend
echo Installing frontend packages...
call npm install || goto :error
echo.
echo Done. Put your free Groq key in backend\.env  (GROQ_API_KEY=...)
echo Then in VS Code: Terminal - Run Task - "Run TreeSnap AI"
goto :eof
:error
echo Setup failed. Check that Python 3.10+ and Node.js 20.19+ are installed and on PATH.
exit /b 1
