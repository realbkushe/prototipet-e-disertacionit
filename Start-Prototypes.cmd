@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\ganache\package.json (
  call npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 exit /b 1
)
if not exist AL-Delivery\node_modules\ethers\package.json goto setup
if not exist BeeTraceability\node_modules\qrcode\package.json goto setup
if not exist E-Prescription\node_modules\express\package.json goto setup
if not exist E-Prescription\chaincode\eprescription\node_modules\fabric-contract-api\package.json goto setup
goto start
:setup
call npm run setup
if errorlevel 1 exit /b 1
:start
call npm run local
pause
