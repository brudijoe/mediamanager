# Shared helpers for the backup scripts. Settings come from the .env file in
# the repository root, so every script uses the same values.

function Get-BackupSettings {
    $envPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\.env'))
    if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
        throw "The settings file is missing: $envPath. Copy .env.example to .env and fill it in."
    }

    $values = @{}
    foreach ($line in Get-Content -LiteralPath $envPath) {
        # Only lines like NAME=value count; comments and empty lines are skipped.
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
            $value = $Matches[2].Trim('"').Trim("'")
            $values[$Matches[1]] = [Environment]::ExpandEnvironmentVariables($value)
        }
    }

    $sshTarget = $values['MEDIAMANAGER_SSH_TARGET']
    $sshKeyPath = $values['MEDIAMANAGER_SSH_KEY_PATH']
    $backupFolder = $values['MEDIAMANAGER_BACKUP_ROOT']

    if ([string]::IsNullOrWhiteSpace($sshTarget)) {
        throw 'Set MEDIAMANAGER_SSH_TARGET in .env, for example pi@192.168.0.9.'
    }
    if ([string]::IsNullOrWhiteSpace($sshKeyPath)) {
        throw 'Set MEDIAMANAGER_SSH_KEY_PATH in .env to the backup SSH key.'
    }
    if ([string]::IsNullOrWhiteSpace($backupFolder) -or -not [IO.Path]::IsPathRooted($backupFolder)) {
        throw 'Set MEDIAMANAGER_BACKUP_ROOT in .env to a full folder path, for example D:\Backups\mediamanager.'
    }

    # A relative key path is meant relative to the Windows user folder.
    if (-not [IO.Path]::IsPathRooted($sshKeyPath)) {
        $sshKeyPath = Join-Path $env:USERPROFILE $sshKeyPath
    }

    return [pscustomobject]@{
        SshTarget    = $sshTarget
        SshKeyPath   = [IO.Path]::GetFullPath($sshKeyPath)
        BackupFolder = [IO.Path]::GetFullPath($backupFolder)
        NtfyTopic    = $values['MEDIAMANAGER_BACKUP_NTFY_TOPIC']
        AppUrl       = $values['MEDIAMANAGER_URL']
    }
}

# Every PostgreSQL dump in "custom format" starts with the letters PGDMP.
# Checking them catches empty files and SSH error messages saved as a dump.
function Test-PostgresDump {
    param(
        [Parameter(Mandatory)]
        [string] $Path
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        return $false
    }

    $stream = [IO.File]::OpenRead($Path)
    try {
        $header = [byte[]]::new(5)
        $bytesRead = $stream.Read($header, 0, 5)
    }
    finally {
        $stream.Dispose()
    }

    return $bytesRead -eq 5 -and [Text.Encoding]::ASCII.GetString($header) -eq 'PGDMP'
}

# Lists all backups, newest first.
function Get-BackupFiles {
    param(
        [Parameter(Mandatory)]
        [string] $BackupFolder
    )

    if (-not (Test-Path -LiteralPath $BackupFolder -PathType Container)) {
        return @()
    }

    return @(
        Get-ChildItem -LiteralPath $BackupFolder -Filter 'mediamanager-*.dump' -File |
            Sort-Object LastWriteTime -Descending
    )
}
