# Ejecuta la suite de MedFull Offline.
# Uso (PowerShell, en esta carpeta):
#   powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Iteracion IT-01
#   -App   carpeta de la copia de trabajo de la app (por defecto C:\dev\medfull-offline)
#   -Solo  corre solo las pruebas cuyo título coincide
param([string]$Iteracion = "", [string]$App = "C:\dev\medfull-offline", [string]$Solo = "")

Set-Location -Path $PSScriptRoot
if (-not (Test-Path "node_modules\@playwright\test")) {
    Write-Host "== Instalando dependencias (solo la primera vez) ==" -ForegroundColor Cyan
    npm install
}
$env:APP_DIR = $App
if ($Iteracion) { $env:ITERACION = $Iteracion } else { Remove-Item Env:ITERACION -ErrorAction SilentlyContinue }
if ($Solo) { npx playwright test -g $Solo } else { npx playwright test }
$codigo = $LASTEXITCODE
Write-Host "Resultados: resultados\resultados.json   Reporte: npm run reporte" -ForegroundColor Cyan
exit $codigo
