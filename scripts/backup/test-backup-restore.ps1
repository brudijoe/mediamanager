#requires -Version 7.4
# Check that a backup can really be restored. The backup is loaded into a
# temporary database in Docker on this PC; the Pi is not touched.
[CmdletBinding()]
param(
    # The backup to test. Without it, the newest backup is used.
    [string] $DumpPath
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'backup-settings.ps1')

if ([string]::IsNullOrWhiteSpace($DumpPath)) {
    $settings = Get-BackupSettings
    $newestBackup = Get-BackupFiles -BackupFolder $settings.BackupFolder | Select-Object -First 1
    if (-not $newestBackup) {
        throw "No backups found in $($settings.BackupFolder). Run invoke-backup.ps1 first."
    }
    $DumpPath = $newestBackup.FullName
}
if (-not (Test-PostgresDump -Path $DumpPath)) {
    throw "This file is not a valid database backup: $DumpPath"
}

$dockerOsType = & docker info --format '{{.OSType}}' 2>$null
if ($LASTEXITCODE -ne 0 -or "$dockerOsType".Trim() -ne 'linux') {
    throw 'Docker Desktop is not running. Start it, wait until it is ready, and try again.'
}

Write-Output "Testing backup: $DumpPath"
$containerName = 'mediamanager-restore-test-{0}' -f [guid]::NewGuid().ToString('N').Substring(0, 8)
$containerStarted = $false
try {
    # Same PostgreSQL version as on the Pi. No network, so nothing can leave the container.
    & docker run --detach --rm --network none --name $containerName `
        --env 'POSTGRES_PASSWORD=restore-test' --env 'POSTGRES_DB=mediamanager' postgres:16 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not start the temporary PostgreSQL container.'
    }
    $containerStarted = $true

    $ready = $false
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        & docker exec $containerName pg_isready -U postgres -d mediamanager *> $null
        if ($LASTEXITCODE -eq 0) {
            $ready = $true
            break
        }
        Start-Sleep -Seconds 2
    }
    if (-not $ready) {
        throw 'The temporary PostgreSQL container did not start in time.'
    }

    & docker cp $DumpPath "${containerName}:/tmp/mediamanager.dump" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not copy the backup into the container.'
    }

    # These are the same pg_restore options the real restore on the Pi uses.
    & docker exec $containerName pg_restore --clean --if-exists --no-owner --no-acl `
        --exit-on-error -U postgres -d mediamanager /tmp/mediamanager.dump
    if ($LASTEXITCODE -ne 0) {
        throw 'The backup could not be restored.'
    }

    # Dumps from before December 2026 call the videos table "links"; the backend
    # renames it at startup, but this test never starts the backend.
    $videosTable = & docker exec $containerName psql -U postgres -d mediamanager -Atc "SELECT coalesce(to_regclass('public.videos'), to_regclass('public.links'))"
    $videosTable = "$videosTable".Trim()
    if ($LASTEXITCODE -ne 0 -or -not $videosTable) {
        throw 'The restored database is missing the videos table.'
    }

    # Same summary as the restore playbook on the Pi.
    $countQuery = "SELECT 'videos: ' || (SELECT COUNT(*) FROM $videosTable) || ', artists: ' || (SELECT COUNT(*) FROM artists) || ', albums: ' || (SELECT COUNT(*) FROM albums)"
    $summary = & docker exec $containerName psql -U postgres -d mediamanager -Atc $countQuery
    if ($LASTEXITCODE -ne 0) {
        throw 'The restored database is missing the videos, artists or albums table.'
    }

    Write-Output "Restore test passed: $("$summary".Trim())"
}
finally {
    if ($containerStarted) {
        & docker rm --force $containerName *> $null
    }
}
