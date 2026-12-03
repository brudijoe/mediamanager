#requires -Version 7.4
# Create a PostgreSQL dump over SSH, then verify and prune local Restic snapshots.
[CmdletBinding()]
param(
    [switch] $Force
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$backupConfigDirectory = Join-Path $env:LOCALAPPDATA 'MediamanagerBackup'
$configPath = Join-Path $backupConfigDirectory 'config.json'
$passwordPath = Join-Path $backupConfigDirectory 'restic-password.dpapi'
$logDirectory = Join-Path $backupConfigDirectory 'logs'
$logPath = Join-Path $logDirectory ("backup-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$transcriptStarted = $false
$dumpPath = $null
$passwordPointer = [IntPtr]::Zero
$previousResticPassword = $env:RESTIC_PASSWORD
$previousResticRepository = $env:RESTIC_REPOSITORY

function Send-BackupNotification {
    param(
        [Parameter(Mandatory)]
        [string] $Title,
        [Parameter(Mandatory)]
        [string] $Message,
        [string] $Priority = 'default',
        [string] $Tags = 'floppy_disk'
    )

    $uri = '{0}/{1}' -f $config.NtfyServer.TrimEnd('/'), [uri]::EscapeDataString($config.NtfyTopic)
    Invoke-RestMethod -Method Post -Uri $uri -TimeoutSec 20 `
        -Headers @{ Title = $Title; Priority = $Priority; Tags = $Tags } `
        -ContentType 'text/plain; charset=utf-8' -Body $Message | Out-Null
}

function Invoke-Restic {
    param(
        [Parameter(Mandatory)]
        [string[]] $Arguments
    )

    & $resticPath @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Restic exited with code $LASTEXITCODE."
    }
}

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
Start-Transcript -Path $logPath -Append | Out-Null
$transcriptStarted = $true

try {
    if (-not (Test-Path -LiteralPath $configPath -PathType Leaf)) {
        throw "Backup configuration is missing: $configPath. Run scripts\backup\create\initialize-mediamanager-backup.ps1 first."
    }
    if (-not (Test-Path -LiteralPath $passwordPath -PathType Leaf)) {
        throw "Restic password is missing: $passwordPath. Run scripts\backup\create\initialize-mediamanager-backup.ps1 first."
    }

    $config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
    foreach ($requiredProperty in @(
        'SshTarget', 'SshKeyPath', 'ResticPath', 'Repository', 'StagingDirectory',
        'LastSuccessFile', 'NtfyServer', 'NtfyTopic', 'Retention'
    )) {
        if (-not (@($config.PSObject.Properties.Name) -contains $requiredProperty)) {
            throw "Required backup configuration value '$requiredProperty' is missing."
        }
    }
    if ([string]::IsNullOrWhiteSpace($config.NtfyTopic)) {
        throw 'NtfyTopic is empty in the backup configuration.'
    }
    if (-not (Test-Path -LiteralPath $config.SshKeyPath -PathType Leaf)) {
        throw "SSH private key is missing: $($config.SshKeyPath)"
    }

    $resticPath = $config.ResticPath
    if (-not (Test-Path -LiteralPath $resticPath -PathType Leaf)) {
        throw "Restic executable is missing: $resticPath"
    }
    $sshCommand = Get-Command ssh -ErrorAction Stop
    $today = Get-Date -Format 'yyyy-MM-dd'
    if (-not $Force -and
        (Test-Path -LiteralPath $config.LastSuccessFile -PathType Leaf) -and
        ((Get-Content -LiteralPath $config.LastSuccessFile -Raw).Trim() -eq $today)) {
        Write-Output "A successful Mediamanager backup already ran today ($today); skipping."
        return
    }
    if ($Force) {
        Write-Output "Force requested; running an additional backup regardless of today's success marker."
    }

    New-Item -ItemType Directory -Path $config.StagingDirectory -Force | Out-Null
    New-Item -ItemType Directory -Path $config.Repository -Force | Out-Null
    $dumpName = 'mediamanager-db-{0}.dump' -f (Get-Date -Format 'yyyyMMdd-HHmmss')
    $dumpPath = Join-Path $config.StagingDirectory $dumpName

    $encryptedPassword = (Get-Content -LiteralPath $passwordPath -Raw).Trim()
    $securePassword = ConvertTo-SecureString -String $encryptedPassword
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $env:RESTIC_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    $env:RESTIC_REPOSITORY = $config.Repository

    $sshArguments = @(
        '-i', $config.SshKeyPath,
        '-T',
        '-n',
        '-o', 'BatchMode=yes',
        '-o', 'ConnectTimeout=15',
        '-o', 'ServerAliveInterval=30',
        $config.SshTarget
    )

    # Retry the remote dump because temporary SSH failures should not fail the scheduled backup immediately.
    $dumpCreated = $false
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        Write-Output "Creating PostgreSQL dump on the Pi (attempt $attempt of 3)."
        & $sshCommand.Source @sshArguments > $dumpPath
        if ($LASTEXITCODE -eq 0) {
            $dumpCreated = $true
            break
        }

        Remove-Item -LiteralPath $dumpPath -Force -ErrorAction SilentlyContinue
        if ($attempt -lt 3) {
            Start-Sleep -Seconds 30
        }
    }
    if (-not $dumpCreated) {
        throw 'Could not create the PostgreSQL dump over SSH after three attempts.'
    }
    if ((Get-Item -LiteralPath $dumpPath).Length -eq 0) {
        throw 'The PostgreSQL dump is empty.'
    }

    # Verify the snapshot before pruning older snapshots according to the retention policy.
    Write-Output "Backing up the PostgreSQL dump to the local Restic repository."
    Invoke-Restic -Arguments @('backup', '--tag', 'mediamanager', '--host', 'mediamanager-pi', $dumpPath)
    Invoke-Restic -Arguments @('check')
    Invoke-Restic -Arguments @(
        'forget',
        '--group-by', 'host,tags',
        '--keep-daily', [string]$config.Retention.Daily,
        '--keep-weekly', [string]$config.Retention.Weekly,
        '--keep-monthly', [string]$config.Retention.Monthly,
        '--prune'
    )

    Set-Content -LiteralPath $config.LastSuccessFile -Value $today -NoNewline -Encoding utf8NoBOM
    try {
        Remove-Item -LiteralPath $dumpPath -Force
    }
    catch {
        Write-Warning "Backup succeeded, but the temporary dump could not be removed: $($_.Exception.Message)"
    }
    $dumpPath = $null

    $message = "Local Mediamanager backup succeeded at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')."
    try {
        Send-BackupNotification -Title 'Mediamanager backup succeeded' -Message $message -Tags 'white_check_mark'
    }
    catch {
        Write-Warning "Backup succeeded, but ntfy notification failed: $($_.Exception.Message)"
    }
    Write-Output $message
}
catch {
    $errorMessage = $_.Exception.Message
    Write-Error "Mediamanager backup failed: $errorMessage" -ErrorAction Continue
    try {
        Send-BackupNotification -Title 'Mediamanager backup failed' `
            -Message "Backup failed at $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz'). Check the local log for details." `
            -Priority 'high' -Tags 'warning'
    }
    catch {
        Write-Warning "Failure notification could not be sent: $($_.Exception.Message)"
    }
    exit 1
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
    if ($transcriptStarted) {
        Stop-Transcript | Out-Null
    }
}
