@echo off
rem Runs start-local.ps1 (Windows blocks .ps1 files by default). Can be double-clicked.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-local.ps1" %*
pause
