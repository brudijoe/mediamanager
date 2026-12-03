#requires -Version 7.4
# Create or validate the local Restic repository and its Windows-user-bound password.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'read-mediamanager-backup-env.ps1')
$backupEnvironment = Read-MediamanagerBackupEnv -Path (
    [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..\.env'))
)
$sshTarget = $backupEnvironment['MEDIAMANAGER_SSH_TARGET']
$sshKeyPath = $backupEnvironment['MEDIAMANAGER_SSH_KEY_PATH']
$backupRoot = $backupEnvironment['MEDIAMANAGER_BACKUP_ROOT']
if ([string]::IsNullOrWhiteSpace($sshTarget) -or
    $sshTarget -notmatch '^[^@\s]+@[^@\s]+$' -or $sshTarget.Contains('<')) {
    throw 'Set MEDIAMANAGER_SSH_TARGET in .env to a value such as pi@raspberry-pi.local.'
}
if ([string]::IsNullOrWhiteSpace($sshKeyPath)) {
    throw 'Set MEDIAMANAGER_SSH_KEY_PATH in .env to the dedicated private key path.'
}
if (-not [IO.Path]::IsPathRooted($sshKeyPath)) {
    $sshKeyPath = Join-Path $env:USERPROFILE $sshKeyPath
}
$sshKeyPath = [IO.Path]::GetFullPath($sshKeyPath)
if ([string]::IsNullOrWhiteSpace($backupRoot) -or
    -not [IO.Path]::IsPathRooted($backupRoot)) {
    throw 'Set MEDIAMANAGER_BACKUP_ROOT in .env to an absolute local path.'
}
$backupRoot = [IO.Path]::GetFullPath($backupRoot)
$repository = Join-Path $backupRoot 'restic'
$stagingDirectory = Join-Path $backupRoot 'staging'
$backupConfigDirectory = Join-Path $env:LOCALAPPDATA 'MediamanagerBackup'
$configPath = Join-Path $backupConfigDirectory 'config.json'
$passwordPath = Join-Path $backupConfigDirectory 'restic-password.dpapi'
$resticCommand = Get-Command restic -ErrorAction SilentlyContinue
if ($resticCommand) {
    $resticPath = $resticCommand.Source
}
else {
    $resticPackageRoot = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
    $resticPackage = Get-ChildItem -LiteralPath $resticPackageRoot -Directory `
        -Filter 'restic.restic_*' -ErrorAction SilentlyContinue |
        ForEach-Object {
            Get-ChildItem -LiteralPath $_.FullName -File -Filter 'restic_*_windows_amd64.exe'
        } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1
    $resticPath = $resticPackage.FullName
}
if (-not $resticPath -or -not (Test-Path -LiteralPath $resticPath -PathType Leaf)) {
    throw 'Restic was not found. Install it with winget install --id restic.restic --exact.'
}
$previousResticPassword = $env:RESTIC_PASSWORD
$previousResticRepository = $env:RESTIC_REPOSITORY

if (-not (Test-Path -LiteralPath "$sshKeyPath")) {
    throw "Dedicated SSH key is missing: $sshKeyPath"
}
$configExists = Test-Path -LiteralPath $configPath -PathType Leaf
$passwordExists = Test-Path -LiteralPath $passwordPath -PathType Leaf
if ($configExists -xor $passwordExists) {
    throw "Backup setup under $backupConfigDirectory is incomplete; refusing to overwrite it."
}
if ($configExists -and $passwordExists) {
    # Reuse an existing repository only when its configured paths still match .env.
    $existingConfig = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
    if ([IO.Path]::GetFullPath($existingConfig.Repository) -ne $repository -or
        [IO.Path]::GetFullPath($existingConfig.StagingDirectory) -ne $stagingDirectory) {
        throw "The repository or staging path in .env differs from the initialized setup. Restore the original MEDIAMANAGER_BACKUP_ROOT or migrate the repository before changing it."
    }
    $existingConfig.SshTarget = $sshTarget
    $existingConfig.SshKeyPath = $sshKeyPath
    [IO.File]::WriteAllText(
        $configPath,
        ($existingConfig | ConvertTo-Json -Depth 4),
        [Text.UTF8Encoding]::new($false)
    )
    $repository = $existingConfig.Repository
    $resticPath = $existingConfig.ResticPath
    if (-not (Test-Path -LiteralPath $resticPath -PathType Leaf)) {
        throw "Restic executable is missing: $resticPath"
    }

    $previousResticPassword = $env:RESTIC_PASSWORD
    $previousResticRepository = $env:RESTIC_REPOSITORY
    $passwordPointer = [IntPtr]::Zero
    try {
        $encryptedPassword = (Get-Content -LiteralPath $passwordPath -Raw).Trim()
        $securePassword = ConvertTo-SecureString -String $encryptedPassword
        $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
        $env:RESTIC_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
        $env:RESTIC_REPOSITORY = $repository
        if (Test-Path -LiteralPath (Join-Path $repository 'config') -PathType Leaf) {
            & $resticPath snapshots
        }
        else {
            & $resticPath init
        }
        if ($LASTEXITCODE -ne 0) {
            throw "Restic setup validation failed with code $LASTEXITCODE."
        }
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
    Write-Output 'Existing local Restic setup is initialized and usable.'
    return
}
if ((Test-Path -LiteralPath $repository) -and
    (Get-ChildItem -LiteralPath $repository -Force | Select-Object -First 1)) {
    throw "The Restic repository directory is not empty: $repository"
}

New-Item -ItemType Directory -Path $backupRoot, $repository, $stagingDirectory, $backupConfigDirectory -Force |
    Out-Null

$randomTopicBytes = [byte[]]::new(20)
[Security.Cryptography.RandomNumberGenerator]::Fill($randomTopicBytes)
$ntfyTopic = 'mediamanager-backup-{0}' -f [Convert]::ToHexString($randomTopicBytes).ToLowerInvariant()

$config = [ordered]@{
    SshTarget        = $sshTarget
    SshKeyPath       = $sshKeyPath
    ResticPath       = $resticPath
    Repository       = $repository
    StagingDirectory = $stagingDirectory
    LastSuccessFile  = Join-Path $backupConfigDirectory 'last-success.txt'
    NtfyServer       = 'https://ntfy.sh'
    NtfyTopic        = $ntfyTopic
    Retention        = [ordered]@{
        Daily   = 7
        Weekly  = 4
        Monthly = 12
    }
}

$password = Read-Host 'Create a Restic password (at least 20 characters; save it in your password manager)' -AsSecureString
$passwordConfirmation = Read-Host 'Enter the Restic password again' -AsSecureString
if ($password.Length -lt 20) {
    throw 'The Restic password must be at least 20 characters long.'
}

$passwordPointer = [IntPtr]::Zero
$confirmationPointer = [IntPtr]::Zero
try {
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
    $confirmationPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($passwordConfirmation)
    $passwordPlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    $confirmationPlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($confirmationPointer)
    if ($passwordPlain -cne $confirmationPlain) {
        throw 'The entered Restic passwords do not match.'
    }

    # DPAPI protects the local copy for this Windows account.
    $encryptedPassword = ConvertFrom-SecureString -SecureString $password
    Set-Content -LiteralPath $passwordPath -Value $encryptedPassword -NoNewline -Encoding utf8NoBOM
    [IO.File]::WriteAllText(
        $configPath,
        ($config | ConvertTo-Json -Depth 4),
        [Text.UTF8Encoding]::new($false)
    )

    $env:RESTIC_PASSWORD = $passwordPlain
    $env:RESTIC_REPOSITORY = $repository
    & $resticPath init
    if ($LASTEXITCODE -ne 0) {
        throw "Restic repository initialization failed with code $LASTEXITCODE."
    }
}
catch {
    throw
}
finally {
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    if ($confirmationPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($confirmationPointer)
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

Write-Output "Local Restic repository initialized at $repository."
Write-Output "Configuration and the DPAPI-protected password are stored under $backupConfigDirectory."
Write-Output 'The generated ntfy topic is in config.json; subscribe to it in your ntfy app.'
Write-Warning 'Keep the Restic password in a separate password manager; DPAPI recovery is tied to this Windows account.'
