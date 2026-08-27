@echo off
rem Teste local da demo GeoCampo (duplo clique). Requer Node instalado.
cd /d %~dp0
start "" http://localhost:8124/
node tools\serve.js web-demo 8124
