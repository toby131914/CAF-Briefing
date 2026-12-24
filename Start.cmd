@echo off
cd /d "%~dp0"
python -c "import flask, PIL" 2>NUL
if errorlevel 1 (
 echo Python 3.10+ with Flask and Pillow required. See README.txt.
 pause
 exit /b 1
)
python app.py --open
pause