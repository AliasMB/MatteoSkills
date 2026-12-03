param(
  [string]$ConfigPath = (Join-Path $env:USERPROFILE '.gemini\config\plugins.json')
)

$ErrorActionPreference = 'Stop'

# Le copie in <config>/plugins hanno la precedenza su plugins.json: avvisa, non cancella.
function Write-InstallNote {
  $old = @(Get-ChildItem -Path (Join-Path (Split-Path -Parent $ConfigPath) 'plugins') -Filter 'matteo-*' -Directory -ErrorAction SilentlyContinue)
  foreach ($d in $old) { Write-Output "ATTENZIONE: vecchia copia che nasconde il clone, spostala fuori dalla cartella plugins: $($d.FullName)" }
  Write-Output 'Riavvia Antigravity per caricare plugin e hook.'
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$pluginsDir = (Resolve-Path (Join-Path $repoRoot 'plugins')).Path

$configDir = Split-Path -Parent $ConfigPath
if ($configDir -and -not (Test-Path $configDir)) {
  New-Item -ItemType Directory -Path $configDir -Force | Out-Null
}

$cfg = [pscustomobject]@{}
if (Test-Path $ConfigPath) {
  $raw = Get-Content -LiteralPath $ConfigPath -Raw -Encoding UTF8
  if ($raw -and $raw.Trim()) {
    $cfg = $raw | ConvertFrom-Json
  }
}

$entries = @()
if ($null -ne $cfg.PSObject.Properties['entries'] -and $null -ne $cfg.entries) {
  $entries = @($cfg.entries | Where-Object { $null -ne $_ })
}

$normTarget = ($pluginsDir -replace '[\\/]+', '/').TrimEnd('/').ToLowerInvariant()
$already = $false
foreach ($e in $entries) {
  if ($null -ne $e.path) {
    $normExisting = ($e.path -replace '[\\/]+', '/').TrimEnd('/').ToLowerInvariant()
    if ($normExisting -eq $normTarget) {
      $already = $true
      break
    }
  }
}

if ($already) {
  Write-Output "Gia registrato in ${ConfigPath}: $pluginsDir"
  Write-InstallNote
  exit 0
}

$newEntries = @($entries) + @([pscustomobject]@{ path = $pluginsDir })
if ($null -ne $cfg.PSObject.Properties['entries']) {
  $cfg.entries = $newEntries
} else {
  $cfg | Add-Member -NotePropertyName 'entries' -NotePropertyValue $newEntries
}

$json = $cfg | ConvertTo-Json -Depth 10
[System.IO.File]::WriteAllText($ConfigPath, $json + "`n", [System.Text.UTF8Encoding]::new($false))
Write-Output "Registrato in ${ConfigPath}: $pluginsDir"
Write-InstallNote
