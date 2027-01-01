# Shared database settings for backup.ps1 and restore.ps1.
# Reads the same DATABASE_URL the server uses, so no password lives in a script:
#   1. the DATABASE_URL environment variable, if set
#   2. otherwise the DATABASE_URL line in server\.env
# If the URL has no password, pg_dump / psql ask for it (or use PGPASSWORD).

$DatabaseUrl = $env:DATABASE_URL
$EnvFile = Join-Path $PSScriptRoot "server\.env"
if (-not $DatabaseUrl -and (Test-Path $EnvFile)) {
  $line = Get-Content $EnvFile | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
  if ($line) { $DatabaseUrl = ($line -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"', "'") }
}
if (-not $DatabaseUrl) {
  Write-Host "No DATABASE_URL found. Copy server\.env.example to server\.env and fill it in." -ForegroundColor Red
  exit 1
}

$uri = [uri]$DatabaseUrl
$login = $uri.UserInfo -split ':', 2
$DbHost = $uri.Host
$DbPort = if ($uri.Port -gt 0) { $uri.Port } else { 5432 }
$DbName = [uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/'))
$DbUser = [uri]::UnescapeDataString($login[0])
$DbPassword = if ($login.Count -gt 1) { [uri]::UnescapeDataString($login[1]) } else { "" }

# newest installed PostgreSQL; the scripts fall back to PATH if none is found
$PgBin = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin" -Directory -ErrorAction SilentlyContinue |
  Sort-Object { [int]($_.Parent.Name -replace '\D', '') } -Descending |
  Select-Object -First 1 -ExpandProperty FullName
