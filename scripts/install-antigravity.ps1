param(
  [string]$ConfigDir = ''
)

$ErrorActionPreference = 'Stop'

$scriptPath = Join-Path $PSScriptRoot 'install-antigravity.js'
if ($ConfigDir) {
  & node $scriptPath --config-dir $ConfigDir
} else {
  & node $scriptPath
}
exit $LASTEXITCODE
