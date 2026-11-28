<#
Starts the local Más Bosque Manu server on this laptop:
  1. checks Node.js, the installed dependencies and the configuration,
  2. checks MariaDB, the database and its migrations (npm run preflight),
  3. starts the API in its own window, unless it is already running,
  4. waits until /api/v1/health answers with the database working,
  5. starts the admin panel in its own window, unless it is already running,
  6. runs the full diagnosis and prints the address for the phones.

It never installs packages, runs migrations, resets data or changes Windows settings, and
it does not start MySQL: that is the Start button of XAMPP.

  powershell -ExecutionPolicy Bypass -File scripts\start-local.ps1
  scripts\start-local.cmd                  (same thing; can be double-clicked)
  -NoPanel     start only the API
  -NoBrowser   do not open the panel in the browser
#>
param([switch]$NoPanel, [switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$apiDir = Join-Path $repo 'apps\api'
$adminDir = Join-Path $repo 'apps\admin'
$panelPort = 5173

function Write-Step([string]$text) {
  Write-Host ''
  Write-Host "== $text" -ForegroundColor Cyan
}

function Stop-Here([string]$text) {
  Write-Host ''
  Write-Host "NO SE PUDO CONTINUAR: $text" -ForegroundColor Red
  exit 1
}

function Test-Port([string]$hostName, [int]$port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $task = $client.ConnectAsync($hostName, $port)
    return ($task.Wait(1500) -and $client.Connected)
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

function Get-Health([int]$port) {
  try {
    return Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/v1/health" -TimeoutSec 3 -UseBasicParsing
  } catch {
    return $null
  }
}

function Test-Panel([int]$port) {
  try {
    $page = Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -TimeoutSec 3 -UseBasicParsing
    return $page.Content -match 'id="root"'
  } catch {
    return $false
  }
}

# Opens a new PowerShell window that stays open, so its log is visible and Ctrl+C stops it.
function Start-Window([string]$title, [string]$directory, [string]$command) {
  $quoted = $directory.Replace("'", "''")
  $script = "`$Host.UI.RawUI.WindowTitle = '$title'; Set-Location -LiteralPath '$quoted'; $command"
  $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($script))
  Start-Process -FilePath 'powershell.exe' -ArgumentList "-NoExit -EncodedCommand $encoded" | Out-Null
}

# Reads values through the API's own config module, so .env is parsed exactly as the API does.
function Invoke-ApiNode([string]$code) {
  # Node's error messages go straight to the console; only stdout is captured.
  $ErrorActionPreference = 'Continue'
  Push-Location -LiteralPath $apiDir
  try {
    $output = & node --input-type=module -e $code
    if ($LASTEXITCODE -ne 0) { Stop-Here 'la configuración de apps\api no se pudo leer (el error está arriba).' }
    return ($output -join "`n")
  } finally {
    Pop-Location
  }
}

Write-Host 'Más Bosque Manu · arranque del servidor local' -ForegroundColor Green

Write-Step 'Node.js y dependencias'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Stop-Here 'no se encontró Node.js. Instala Node.js 24 LTS (nodejs.org) y abre una terminal nueva.'
}
Write-Host "Node.js $(& node -v)"
if (-not (Test-Path -LiteralPath (Join-Path $apiDir 'node_modules\express'))) {
  Stop-Here 'faltan las dependencias de la API. Con internet: cd apps\api; npm install'
}
if (-not $NoPanel -and -not (Test-Path -LiteralPath (Join-Path $adminDir 'node_modules\vite'))) {
  Stop-Here 'faltan las dependencias del panel. Con internet: cd apps\admin; npm install'
}
Write-Host 'Dependencias instaladas.'

$settings = Invoke-ApiNode "const { config } = await import('./src/config.ts'); console.log(JSON.stringify({ port: config.port, dbHost: config.db.host, dbPort: config.db.port }));" | ConvertFrom-Json
$apiPort = [int]$settings.port

Write-Step "MariaDB ($($settings.dbHost):$($settings.dbPort))"
if (-not (Test-Port $settings.dbHost ([int]$settings.dbPort))) {
  Stop-Here "MariaDB no responde en $($settings.dbHost):$($settings.dbPort). Abre el Panel de control de XAMPP, pulsa Start en MySQL y vuelve a ejecutar este script. Si MySQL ya está en verde, revisa DB_PORT en apps\api\.env."
}
Write-Host 'MariaDB responde.'

Write-Step 'Configuración, base de datos y migraciones'
Push-Location -LiteralPath $apiDir
try {
  & node scripts/preflight.ts --skip-api --skip-network
  $localCheck = $LASTEXITCODE
} finally {
  Pop-Location
}
if ($localCheck -ne 0) {
  Stop-Here 'corrige las líneas FALLA de arriba (cada una dice cómo) y vuelve a ejecutar este script.'
}

Write-Step "API (puerto $apiPort)"
$health = Get-Health $apiPort
if ($health -and $health.service -eq 'mas-bosque-manu-api') {
  Write-Host 'La API ya está en ejecución: no se abre otra.'
} elseif (Test-Port '127.0.0.1' $apiPort) {
  Stop-Here "otro programa usa el puerto $apiPort. Ciérralo o cambia API_PORT en apps\api\.env."
} else {
  Start-Window 'Más Bosque Manu · API' $apiDir 'npm start'
  Write-Host 'Abriendo la API en una ventana nueva...'
}

$health = $null
for ($i = 0; $i -lt 30; $i++) {
  $health = Get-Health $apiPort
  if ($health -and $health.ready) { break }
  Start-Sleep -Seconds 1
}
if (-not $health) {
  Stop-Here 'la API no respondió en 30 segundos. Revisa el mensaje en su ventana.'
}
if (-not $health.ready) {
  Stop-Here "la API responde, pero no puede usar la base de datos: $($health.error)"
}
Write-Host "API lista: base de datos OK, esquema $($health.schemaVersion)."

if (-not $NoPanel) {
  Write-Step "Panel de administración (puerto $panelPort)"
  if (Test-Panel $panelPort) {
    Write-Host 'El panel ya está abierto: no se abre otro.'
  } elseif (Test-Port '127.0.0.1' $panelPort) {
    Write-Host "Otro programa usa el puerto $panelPort; el panel no se abrió." -ForegroundColor Yellow
  } else {
    Start-Window 'Más Bosque Manu · Panel' $adminDir 'npm run dev'
    Write-Host 'Abriendo el panel en una ventana nueva...'
    for ($i = 0; $i -lt 40; $i++) {
      if (Test-Panel $panelPort) { break }
      Start-Sleep -Seconds 1
    }
  }
  if (Test-Panel $panelPort) {
    Write-Host "Panel listo: http://localhost:$panelPort"
    if (-not $NoBrowser) { Start-Process "http://localhost:$panelPort" }
  } else {
    Write-Host 'El panel no respondió; revisa su ventana.' -ForegroundColor Yellow
  }
}

Write-Step 'Diagnóstico completo'
Push-Location -LiteralPath $apiDir
try {
  & node scripts/preflight.ts
} finally {
  Pop-Location
}

$phoneAddress = Invoke-ApiNode "const { lanAddresses } = await import('./src/lib/network.ts'); const [first] = lanAddresses(); console.log(first ? first.address : '');"
Write-Host ''
Write-Host 'Servidor en marcha. Deja abiertas las ventanas "API" y "Panel".' -ForegroundColor Green
if ($phoneAddress) {
  Write-Host "  En los teléfonos (Servidor del parque): http://$($phoneAddress):$apiPort"
  Write-Host "  Panel desde otro equipo:                 http://$($phoneAddress):$panelPort"
} else {
  Write-Host '  La laptop no está conectada a ninguna red: conéctala al Wi-Fi del router.' -ForegroundColor Yellow
}
Write-Host '  Para apagar: npm run db:backup en apps\api, Ctrl+C en cada ventana y Stop en MySQL (XAMPP).'
