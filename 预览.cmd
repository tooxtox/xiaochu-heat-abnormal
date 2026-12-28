@echo off
cd /d "%~dp0"
node tools\preview_gpu.mjs --port=4173
pause
