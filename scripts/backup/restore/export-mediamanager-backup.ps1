#requires -Version 7.4
# Export a Restic snapshot's PostgreSQL dump without modifying a database.
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string] $OutputPath,
    [string] $Snapshot = 'latest'
)

$ErrorActionPreference = 'Stop'
$backupConfigDirectory = Join-Path $env:LOCALAPPDATA 'MediamanagerBackup'
$configPath = Join-Path $backupConfigDirectory 'config.json'
$passwordPath = Join-Path $backupConfigDirectory 'restic-password.dpapi'
$passwordPointer = [IntPtr]::Zero
$previousResticPassword = $env:RESTIC_PASSWORD
$previousResticRepository = $env:RESTIC_REPOSITORY
$outputMayExist = $false

if (-not (Test-Path -LiteralPath $configPath -PathType Leaf) -or
    -not (Test-Path -LiteralPath $passwordPath -PathType Leaf)) {
    throw 'Local backup setup is missing; initialize it before exporting a backup.'
}

$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
if (-not (Test-Path -LiteralPath $config.ResticPath -PathType Leaf)) {
    throw "Restic executable is missing: $($config.ResticPath)"
}

$outputPath = [IO.Path]::GetFullPath($OutputPath)
if (Test-Path -LiteralPath $outputPath) {
    throw "Refusing to overwrite an existing file: $outputPath"
}

$encryptedPassword = (Get-Content -LiteralPath $passwordPath -Raw).Trim()
$securePassword = ConvertTo-SecureString -String $encryptedPassword
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
$env:RESTIC_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
$env:RESTIC_REPOSITORY = $config.Repository

try {
    $stagingDirectory = [IO.Path]::GetFullPath($config.StagingDirectory).TrimEnd('\')
    $resticStagingPath = '/{0}/{1}' -f $stagingDirectory.Substring(0, 1),
        $stagingDirectory.Substring(3).Replace('\', '/')

    $listing = & $config.ResticPath ls --recursive --tag mediamanager $Snapshot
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
        throw "Snapshot '$Snapshot' does not contain a PostgreSQL dump."
    }

    $outputDirectory = Split-Path -Parent $outputPath
    New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
    $outputMayExist = $true
    & $config.ResticPath dump --tag mediamanager --target $outputPath $Snapshot $dumpPathInSnapshot
    if ($LASTEXITCODE -ne 0) {
        throw "Restic could not extract the PostgreSQL dump (exit code $LASTEXITCODE)."
    }
    # Check the PostgreSQL custom-format signature before reporting a usable export.
    $stream = [IO.File]::OpenRead($outputPath)
    try {
        $header = [byte[]]::new(5)
        $bytesRead = $stream.Read($header, 0, $header.Length)
    }
    finally {
        $stream.Dispose()
    }
    if ($bytesRead -ne 5 -or [Text.Encoding]::ASCII.GetString($header) -ne 'PGDMP') {
        throw 'The extracted file is not a valid PostgreSQL custom-format dump.'
    }

    Write-Output "Backup dump exported to $outputPath"
}
catch {
    if ($outputMayExist -and (Test-Path -LiteralPath $outputPath)) {
        Remove-Item -LiteralPath $outputPath -Force
    }
    throw
}
finally {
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
