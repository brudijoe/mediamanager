#requires -Version 7.4
# Download a dump of the Mediamanager database from the Pi into the backup
# folder. It runs at most once per day, so Windows can start it at every logon.
[CmdletBinding()]
param(
    # Create another backup even if today's backup already exists.
    [switch] $Force
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'backup-settings.ps1')

# How many backups to keep. Older ones are deleted automatically.
$keepCount = 30

$settings = Get-BackupSettings
$logFolder = Join-Path $settings.BackupFolder 'logs'
New-Item -ItemType Directory -Path $logFolder -Force | Out-Null
$logPath = Join-Path $logFolder ('backup-{0}.log' -f (Get-Date -Format 'yyyy-MM-dd'))
Start-Transcript -Path $logPath -Append | Out-Null

function Send-FailureNotification {
    param(
        [Parameter(Mandatory)]
        [string] $Message
    )

    if ([string]::IsNullOrWhiteSpace($settings.NtfyTopic)) {
        return
    }

    try {
        Invoke-RestMethod -Method Post -Uri "https://ntfy.sh/$($settings.NtfyTopic)" -TimeoutSec 20 `
            -Headers @{ Title = 'Mediamanager backup failed'; Priority = 'high'; Tags = 'warning' } `
            -ContentType 'text/plain; charset=utf-8' -Body $Message | Out-Null
    }
    catch {
        Write-Output "Could not send the ntfy notification: $($_.Exception.Message)"
    }
}

$partialPath = $null
try {
    $today = Get-Date -Format 'yyyy-MM-dd'
    $backupPath = Join-Path $settings.BackupFolder "mediamanager-$today.dump"

    if (Test-Path -LiteralPath $backupPath) {
        if (-not $Force) {
            Write-Output "Today's backup already exists: $backupPath"
            return
        }
        # Keep the first backup of the day and add the time to the extra one.
        $backupPath = Join-Path $settings.BackupFolder (
            'mediamanager-{0}.dump' -f (Get-Date -Format 'yyyy-MM-dd-HHmmss')
        )
    }

    # Download into a temporary file first, so a broken download never looks
    # like a finished backup.
    $partialPath = "$backupPath.partial"

    # The key only allows pg_dump on the Pi, so no command is sent here.
    $sshArguments = @(
        '-i', $settings.SshKeyPath,
        '-T', '-n',
        '-o', 'BatchMode=yes',
        '-o', 'ConnectTimeout=15',
        $settings.SshTarget
    )

    $downloaded = $false
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        Write-Output "Downloading the database dump from the Pi (attempt $attempt of 3)."
        & ssh @sshArguments > $partialPath
        if ($LASTEXITCODE -eq 0 -and (Test-PostgresDump -Path $partialPath)) {
            $downloaded = $true
            break
        }

        # Right after logon the network is often not ready yet, so wait a bit.
        if ($attempt -lt 3) {
            Start-Sleep -Seconds 60
        }
    }
    if (-not $downloaded) {
        throw 'Could not download a valid database dump from the Pi. Is the Pi switched on and reachable?'
    }

    Move-Item -LiteralPath $partialPath -Destination $backupPath
    $partialPath = $null
    Write-Output "Backup saved: $backupPath"

    $oldBackups = Get-BackupFiles -BackupFolder $settings.BackupFolder | Select-Object -Skip $keepCount
    foreach ($oldBackup in $oldBackups) {
        Remove-Item -LiteralPath $oldBackup.FullName
        Write-Output "Deleted old backup: $($oldBackup.Name)"
    }

    $oldLogs = Get-ChildItem -LiteralPath $logFolder -Filter 'backup-*.log' -File |
        Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-90) }
    foreach ($oldLog in $oldLogs) {
        Remove-Item -LiteralPath $oldLog.FullName
    }
}
catch {
    $errorMessage = $_.Exception.Message
    Write-Output "Backup failed: $errorMessage"
    Send-FailureNotification -Message "$errorMessage See the log: $logPath"
    exit 1
}
finally {
    if ($partialPath -and (Test-Path -LiteralPath $partialPath)) {
        Remove-Item -LiteralPath $partialPath
    }
    Stop-Transcript | Out-Null
}
