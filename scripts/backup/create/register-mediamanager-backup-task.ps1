#requires -Version 7.4
# Schedule the backup at 03:00 and again at user logon if the PC was off.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$taskName = 'Mediamanager local backup'
$backupScript = Join-Path $PSScriptRoot 'invoke-mediamanager-backup.ps1'
$powerShell = (Get-Command pwsh -ErrorAction Stop).Source
$userId = '{0}\{1}' -f $env:USERDOMAIN, $env:USERNAME

if (-not (Test-Path -LiteralPath $backupScript -PathType Leaf)) {
    throw "Backup script is missing: $backupScript"
}

$action = New-ScheduledTaskAction -Execute $powerShell `
    -Argument "-NoLogo -NoProfile -File `"$backupScript`""
$triggers = @(
    (New-ScheduledTaskTrigger -Daily -At '3:00AM'),
    (New-ScheduledTaskTrigger -AtLogOn -User $userId)
)
$settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Hours 2) `
    -MultipleInstances IgnoreNew `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 15)
$principal = New-ScheduledTaskPrincipal -UserId $userId -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $triggers `
    -Settings $settings -Principal $principal `
    -Description 'Back up the Mediamanager PostgreSQL dump to the local Restic repository.' `
    -Force | Out-Null

Write-Output "Registered '$taskName' for 03:00 and at user logon."
Write-Output 'The task runs as the current Windows user and will retry failures up to three times.'
