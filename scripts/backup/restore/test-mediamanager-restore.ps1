#requires -Version 7.4
# Verify a Restic snapshot by restoring it into an isolated PostgreSQL container.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$restoreDirectory = Join-Path $env:TEMP ('mediamanager-restore-{0}' -f [guid]::NewGuid().ToString('N'))
$exportScript = Join-Path $PSScriptRoot 'export-mediamanager-backup.ps1'
$containerName = 'mediamanager-restore-{0}' -f [guid]::NewGuid().ToString('N').Substring(0, 12)
$containerStarted = $false
$dockerCommand = Get-Command docker -ErrorAction Stop

# Check the Docker engine before exporting the dump or attempting to start a container.
$dockerOsType = & $dockerCommand.Source info --format '{{.OSType}}' 2>&1
if ($LASTEXITCODE -ne 0 -or "$dockerOsType".Trim() -ne 'linux') {
    $dockerDetails = "$dockerOsType".Trim()
    if ([string]::IsNullOrWhiteSpace($dockerDetails)) {
        $dockerDetails = 'No engine details were returned.'
    }
    throw "Docker Desktop must be running with its Linux engine before testing a restore. Start Docker Desktop, wait for the engine, and retry. Docker reported: $dockerDetails"
}

try {
    New-Item -ItemType Directory -Path $restoreDirectory -Force | Out-Null
    $restoredDumpPath = Join-Path $restoreDirectory 'mediamanager.dump'
    & $exportScript -OutputPath $restoredDumpPath

    $testPassword = 'restore-test-' + [guid]::NewGuid().ToString('N')
    & $dockerCommand.Source run --detach --rm --network none --name $containerName `
        --env "POSTGRES_PASSWORD=$testPassword" --env 'POSTGRES_DB=mediamanager' postgres:16
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not start an isolated PostgreSQL 16 restore-test container.'
    }
    $containerStarted = $true

    $ready = $false
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        & $dockerCommand.Source exec $containerName pg_isready -U postgres -d mediamanager *> $null
        if ($LASTEXITCODE -eq 0) {
            $ready = $true
            break
        }
        Start-Sleep -Seconds 2
    }
    if (-not $ready) {
        throw 'The isolated PostgreSQL restore-test container did not become ready.'
    }

    & $dockerCommand.Source cp $restoredDumpPath "${containerName}:/tmp/mediamanager.dump"
    if ($LASTEXITCODE -ne 0) {
        throw 'Could not copy the restored dump into the isolated test container.'
    }
    & $dockerCommand.Source exec $containerName pg_restore --no-owner --no-acl `
        --exit-on-error -U postgres -d mediamanager /tmp/mediamanager.dump
    if ($LASTEXITCODE -ne 0) {
        throw 'PostgreSQL could not restore the dump into the isolated test database.'
    }

    $rowCount = & $dockerCommand.Source exec $containerName psql -U postgres -d mediamanager `
        -Atc 'SELECT COUNT(*) FROM links'
    if ($LASTEXITCODE -ne 0) {
        throw 'The restored database does not contain the expected links table.'
    }
    Write-Output "Restore test succeeded. Restored links table contains $($rowCount.Trim()) row(s)."
}
finally {
    if ($containerStarted) {
        & $dockerCommand.Source rm --force $containerName *> $null
        if ($LASTEXITCODE -ne 0) {
            Write-Warning "Could not remove temporary restore-test container $containerName."
        }
    }
    if (Test-Path -LiteralPath $restoreDirectory) {
        Remove-Item -LiteralPath $restoreDirectory -Recurse -Force
    }
}
