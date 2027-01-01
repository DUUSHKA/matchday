# Matchday - restore the database from a backup file.
#
#   powershell -ExecutionPolicy Bypass -File .\restore.ps1
#
# With no argument it lists the available backups and restores the newest after
# you confirm. Pass a path to restore a specific one:
#   .\restore.ps1 -File .\backups\matchday_2026-06-29_141500.sql
#
# IMPORTANT: stop the Matchday server before restoring, then start it again after.

param([string]$File)

# ---- settings -------------------------------------------------------------
. (Join-Path $PSScriptRoot "db-settings.ps1")     # database login, from server\.env
$BackupDir  = Join-Path $PSScriptRoot "backups"
# ---------------------------------------------------------------------------

$ErrorActionPreference = "Stop"
$psql = if ($PgBin) { Join-Path $PgBin "psql.exe" } else { "psql" }

if (-not $File) {
  $latest = Get-ChildItem $BackupDir -Filter "matchday_*.sql" -ErrorAction SilentlyContinue |
            Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $latest) { Write-Host "No backups found in $BackupDir" -ForegroundColor Red; exit 1 }
  $File = $latest.FullName
  Write-Host "Most recent backup: $($latest.Name) ($(Get-Date $latest.LastWriteTime -Format 'g'))" -ForegroundColor Cyan
}

if (-not (Test-Path $File)) { Write-Host "File not found: $File" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "This will OVERWRITE the current '$DbName' database with:" -ForegroundColor Yellow
Write-Host "  $File" -ForegroundColor Yellow
$ok = Read-Host "Type RESTORE to continue"
if ($ok -ne "RESTORE") { Write-Host "Cancelled." ; exit 0 }

if ($DbPassword) { $env:PGPASSWORD = $DbPassword }
Write-Host "Restoring..." -ForegroundColor Cyan
& $psql -h $DbHost -p $DbPort -U $DbUser -d $DbName -f $File
$code = $LASTEXITCODE
if ($DbPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }

if ($code -ne 0) { Write-Host "Restore FAILED (exit $code)." -ForegroundColor Red; exit 1 }
Write-Host "Restore complete. Start the Matchday server again." -ForegroundColor Green
