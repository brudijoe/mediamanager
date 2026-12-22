#requires -Version 7.4
# Download a dump of the Mediamanager database from the Pi into the backup
# folder, and add new member and channel pictures to its "images" folder.
# It runs at most once per day, so Windows can start it at every logon.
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

# Tells the app that a backup arrived, so its System page can warn when one is
# overdue (ADR 0030). Only a note in the log when it fails: the backup is saved.
function Send-BackupReport {
    if ([string]::IsNullOrWhiteSpace($settings.AppUrl)) {
        Write-Output 'MEDIAMANAGER_URL is not set in .env, so the app does not learn about this backup.'
        return
    }

    try {
        $uri = '{0}/api/system/backups' -f $settings.AppUrl.TrimEnd('/')
        Invoke-RestMethod -Method Post -Uri $uri -TimeoutSec 20 | Out-Null
        Write-Output 'Reported the backup to the app.'
    }
    catch {
        Write-Output "Could not report the backup to the app: $($_.Exception.Message)"
    }
}

# The pictures are kept as one folder that only grows: a file name never gets
# new content, and nothing is deleted, so a picture removed by mistake on the
# Pi is still in the backup.
function Save-Pictures {
    param(
        [Parameter(Mandatory)]
        [string[]] $SshArguments
    )

    $imagesFolder = Join-Path $settings.BackupFolder 'images'
    $archivePath = Join-Path $settings.BackupFolder 'images.tar.partial'
    New-Item -ItemType Directory -Path $imagesFolder -Force | Out-Null

    try {
        Write-Output 'Downloading the member and channel pictures from the Pi.'
        & ssh @SshArguments 'images' > $archivePath
        if ($LASTEXITCODE -ne 0) {
            throw "Could not download the pictures from the Pi (ssh exit code $LASTEXITCODE)."
        }
        # An older backup key ignores "images" and sends the dump again.
        if (Test-PostgresDump -Path $archivePath) {
            throw 'The Pi sent a database dump instead of the pictures. Run register-backup-key.ps1 again.'
        }

        # Windows' own tar: Git's GNU tar (if it is on the PATH) reads "D:\…" as a remote host.
        & (Join-Path $env:SystemRoot 'System32\tar.exe') -xf $archivePath -C $imagesFolder
        if ($LASTEXITCODE -ne 0) {
            throw "Could not unpack the pictures (tar exit code $LASTEXITCODE)."
        }
        $count = (Get-ChildItem -LiteralPath $imagesFolder -File -Recurse).Count
        Write-Output "Pictures saved: $count in $imagesFolder"
    }
    finally {
        if (Test-Path -LiteralPath $archivePath) {
            Remove-Item -LiteralPath $archivePath
        }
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

    Save-Pictures -SshArguments $sshArguments
    Send-BackupReport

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
