# Suite de MedFull Offline: prepara las copias de la app, levanta el servidor local y corre las pruebas.
#
# Uso (PowerShell, en esta carpeta):
#   Llega una version nueva de la app:
#     powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Origen "C:\ruta\medfull-esachs-offline" -Iteracion IT-02
#   Repetir sin volver a preparar:
#     powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Iteracion IT-02
#   Repetir un solo hallazgo:
#     powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-016"
#
#   -Sincronizacion  incluye la etapa 2 (subidas al servidor)
#   -Lab             carpeta de trabajo (por defecto C:\dev\medfull-lab)
param([string]$Origen = "", [string]$Iteracion = "", [string]$Solo = "", [string]$Lab = "C:\dev\medfull-lab", [switch]$Sincronizacion)

Set-Location -Path $PSScriptRoot
$node = (node --version) 2>$null
if (-not $node -or [version]($node.TrimStart("v")) -lt [version]"22.13.0") {
    Write-Host "Se necesita Node 22.13 o superior (hay: $node)." -ForegroundColor Red; exit 1
}
if (-not (Test-Path "node_modules\selfsigned")) {
    Write-Host "== Instalando dependencias de la suite (solo la primera vez) ==" -ForegroundColor Cyan
    npm install; if ($LASTEXITCODE -ne 0) { exit 1 }
}
if ($Origen) {
    $extra = @(); if ($Sincronizacion) { $extra += "--sincronizacion" }
    node preparar_app.mjs --origen $Origen --destino $Lab @extra
    if ($LASTEXITCODE -ne 0) { exit 1 }
}
$env:LAB_DIR = $Lab
$env:NODE_NO_WARNINGS = "1"
if ($Sincronizacion) { $env:SINCRONIZACION = "1" } else { Remove-Item Env:SINCRONIZACION -ErrorAction SilentlyContinue }
if ($Iteracion) { $env:ITERACION = $Iteracion } else { Remove-Item Env:ITERACION -ErrorAction SilentlyContinue }
if ($Solo) { npx playwright test -g $Solo } else { npx playwright test }
$codigo = $LASTEXITCODE
Write-Host "Resultados: resultados\resultados.json   Reporte: npm run reporte" -ForegroundColor Cyan
exit $codigo
