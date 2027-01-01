# Matchday - database backup
# Dumps the whole matchday Postgres database to a timestamped file and keeps
# the most recent N backups (older ones are deleted automatically).
#
# Run it by double-clicking, from a scheduled task, or manually:
#   powershell -ExecutionPolicy Bypass -File .\backup.ps1
#
# Restore a backup later with restore.ps1 (or the psql command it prints).

# ---- settings -------------------------------------------------------------
. (Join-Path $PSScriptRoot "db-settings.ps1")     # database login, from server\.env
$BackupDir = Join-Path $PSScriptRoot "backups"   # ...\matchday\backups
$Keep     = 30                                    # how many backups to retain
# ---------------------------------------------------------------------------

$ErrorActionPreference = "Stop"

$pgDump = if ($PgBin) { Join-Path $PgBin "pg_dump.exe" } else { "pg_dump" }

# make sure the backup folder exists
if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir | Out-Null }

$stamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$outFile = Join-Path $BackupDir "matchday_$stamp.sql"

if ($DbPassword) { $env:PGPASSWORD = $DbPassword }

Write-Host "Backing up '$DbName' -> $outFile" -ForegroundColor Cyan

# --clean --if-exists makes the dump safe to restore over an existing DB.
& $pgDump -h $DbHost -p $DbPort -U $DbUser -d $DbName --clean --if-exists --no-owner --file $outFile

if ($LASTEXITCODE -ne 0) {
  Write-Host "Backup FAILED (pg_dump exit code $LASTEXITCODE)." -ForegroundColor Red
  if ($DbPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
  exit 1
}

$sizeKb = [math]::Round((Get-Item $outFile).Length / 1KB, 1)
Write-Host "Done - $sizeKb KB." -ForegroundColor Green

# ---- rotate: keep only the most recent $Keep backups ----------------------
$all = Get-ChildItem $BackupDir -Filter "matchday_*.sql" | Sort-Object LastWriteTime -Descending
if ($all.Count -gt $Keep) {
  $all | Select-Object -Skip $Keep | ForEach-Object {
    Write-Host "Removing old backup: $($_.Name)" -ForegroundColor DarkGray
    Remove-Item $_.FullName
  }
}

Write-Host "$($all.Count) backups retained in $BackupDir" -ForegroundColor Cyan
if ($DbPassword) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
