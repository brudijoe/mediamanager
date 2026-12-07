#requires -Version 7.4
# One-time setup: let Windows run the backup automatically.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$taskName = 'Mediamanager backup'
$backupScript = Join-Path $PSScriptRoot 'invoke-backup.ps1'
$powerShell = (Get-Command pwsh -ErrorAction Stop).Source
$userId = '{0}\{1}' -f $env:USERDOMAIN, $env:USERNAME

$action = New-ScheduledTaskAction -Execute $powerShell `
    -Argument "-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -File `"$backupScript`""

# Run shortly after logon, when the network is usually ready.
$logonTrigger = New-ScheduledTaskTrigger -AtLogOn -User $userId
$logonTrigger.Delay = 'PT2M'

# Also run at noon, for days when the PC only wakes up from sleep and nobody
# logs on. The script skips itself if today's backup already exists.
$noonTrigger = New-ScheduledTaskTrigger -Daily -At '12:00'

$taskSettings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 30) `
    -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $userId -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $taskName -Action $action `
    -Trigger @($logonTrigger, $noonTrigger) -Settings $taskSettings -Principal $principal `
    -Description 'Downloads a backup of the Mediamanager database from the Raspberry Pi.' `
    -Force | Out-Null

Write-Output "Done. Windows now runs '$taskName' after every logon and at noon (at most one backup per day)."
