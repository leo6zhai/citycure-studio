@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting CityCure Studio at http://localhost:3080 ...
start "" http://localhost:3080
npm.cmd run dev
