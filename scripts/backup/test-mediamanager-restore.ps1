#requires -Version 7.4
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$backupConfigDirectory = Join-Path $env:LOCALAPPDATA 'MediamanagerBackup'
$configPath = Join-Path $backupConfigDirectory 'config.json'
$passwordPath = Join-Path $backupConfigDirectory 'restic-password.dpapi'
$restoreDirectory = Join-Path $env:TEMP ('mediamanager-restore-{0}' -f [guid]::NewGuid().ToString('N'))
$containerName = 'mediamanager-restore-{0}' -f [guid]::NewGuid().ToString('N').Substring(0, 12)
$passwordPointer = [IntPtr]::Zero
$containerStarted = $false
$previousResticPassword = $env:RESTIC_PASSWORD
$previousResticRepository = $env:RESTIC_REPOSITORY

if (-not (Test-Path -LiteralPath $configPath -PathType Leaf) -or
    -not (Test-Path -LiteralPath $passwordPath -PathType Leaf)) {
    throw 'Local backup setup is missing; initialize it before running a restore test.'
}

$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
$resticPath = $config.ResticPath
if (-not (Test-Path -LiteralPath $resticPath -PathType Leaf)) {
    throw "Restic executable is missing: $resticPath"
}
$dockerCommand = Get-Command docker -ErrorAction Stop
$encryptedPassword = (Get-Content -LiteralPath $passwordPath -Raw).Trim()
$securePassword = ConvertTo-SecureString -String $encryptedPassword
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
$env:RESTIC_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
$env:RESTIC_REPOSITORY = $config.Repository

try {
    $stagingDirectory = [IO.Path]::GetFullPath($config.StagingDirectory).TrimEnd('\')
    $resticStagingPath = '/{0}/{1}' -f $stagingDirectory.Substring(0, 1),
        $stagingDirectory.Substring(3).Replace('\', '/')
    $listing = & $resticPath ls --recursive --tag mediamanager latest
    if ($LASTEXITCODE -ne 0) {
        throw "Restic snapshot listing failed with code $LASTEXITCODE."
    }
    $dumpPathInSnapshot = $listing |
        ForEach-Object { "$_".Trim() } |
        Where-Object {
            $_.StartsWith("$resticStagingPath/mediamanager-db-", [StringComparison]::OrdinalIgnoreCase) -and
            $_.EndsWith('.dump', [StringComparison]::OrdinalIgnoreCase)
        } |
        Select-Object -Last 1
    if (-not $dumpPathInSnapshot) {
        throw 'The restored snapshot does not contain a PostgreSQL dump.'
    }

    New-Item -ItemType Directory -Path $restoreDirectory -Force | Out-Null
    $restoredDumpPath = Join-Path $restoreDirectory 'mediamanager.dump'
    & $resticPath dump --tag mediamanager --target $restoredDumpPath latest $dumpPathInSnapshot
    if ($LASTEXITCODE -ne 0) {
        throw "Restic could not extract the PostgreSQL dump (exit code $LASTEXITCODE)."
    }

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
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    if ($null -eq $previousResticPassword) {
        Remove-Item Env:\RESTIC_PASSWORD -ErrorAction SilentlyContinue
    }
    else {
        $env:RESTIC_PASSWORD = $previousResticPassword
    }
    if ($null -eq $previousResticRepository) {
        Remove-Item Env:\RESTIC_REPOSITORY -ErrorAction SilentlyContinue
    }
    else {
        $env:RESTIC_REPOSITORY = $previousResticRepository
    }
}
