# make-organizer.ps1 — promote a Matchday account to organizer.
# Organizers can settle matches, start new seasons, and change the odds engine.
# Usage:  right-click > Run with PowerShell,  or:  .\make-organizer.ps1 yourname
param([string]$Username)

if (-not $Username) { $Username = Read-Host "Username to make organizer" }

# find psql (PATH first, then the usual install folder)
$psql = "psql"
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
  $hit = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($hit) { $psql = $hit.FullName } else { Write-Host "psql not found. Add PostgreSQL\bin to PATH." -ForegroundColor Red; exit 1 }
}

# case-insensitive match so capitalization doesn't matter
& $psql -U postgres -d matchday -c "UPDATE users SET is_organizer=true WHERE LOWER(username)=LOWER('$Username');"
Write-Host "`nCurrent organizers / users:" -ForegroundColor Cyan
& $psql -U postgres -d matchday -c "SELECT username, is_organizer FROM users ORDER BY is_organizer DESC, username;"
Write-Host "`nDone. '$Username' should now show 't' above. Refresh the app to see organizer controls." -ForegroundColor Green
