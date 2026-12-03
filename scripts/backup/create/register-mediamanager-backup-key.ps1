#requires -Version 7.4
# Install an SSH key restricted to creating the PostgreSQL dump.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'read-mediamanager-backup-env.ps1')
$backupEnvironment = Read-MediamanagerBackupEnv -Path (
    [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..\.env'))
)
$sshTarget = $backupEnvironment['MEDIAMANAGER_SSH_TARGET']
if ([string]::IsNullOrWhiteSpace($sshTarget) -or
    $sshTarget -notmatch '^[^@\s]+@[^@\s]+$' -or $sshTarget.Contains('<')) {
    throw 'Set MEDIAMANAGER_SSH_TARGET in .env to a value such as pi@raspberry-pi.local.'
}
$sshKeyPath = $backupEnvironment['MEDIAMANAGER_SSH_KEY_PATH']
if ([string]::IsNullOrWhiteSpace($sshKeyPath)) {
    throw 'Set MEDIAMANAGER_SSH_KEY_PATH in .env to the dedicated private key path.'
}
if (-not [IO.Path]::IsPathRooted($sshKeyPath)) {
    $sshKeyPath = Join-Path $env:USERPROFILE $sshKeyPath
}
$sshKeyPath = [IO.Path]::GetFullPath($sshKeyPath)
$publicKeyPath = "$sshKeyPath.pub"
$sshCommand = Get-Command ssh -ErrorAction Stop

if (-not (Test-Path -LiteralPath $sshKeyPath -PathType Leaf) -or
    -not (Test-Path -LiteralPath $publicKeyPath -PathType Leaf)) {
    throw "Dedicated backup key or public key is missing under $env:USERPROFILE\.ssh."
}

$publicKeyParts = (Get-Content -LiteralPath $publicKeyPath -Raw).Trim().Split(' ', 3)
if ($publicKeyParts.Count -lt 2 -or $publicKeyParts[0] -ne 'ssh-ed25519') {
    throw 'The backup public key is not a valid Ed25519 key.'
}

# The Pi accepts this key only to run the database dump command.
$forcedCommand = 'docker exec mediamanager-db sh -c ''PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -w -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc'''
$authorizedKey = 'command="{0}",restrict {1} {2} mediamanager-backup' -f `
    $forcedCommand.Replace('"', '\"'), $publicKeyParts[0], $publicKeyParts[1]
$encodedKey = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($authorizedKey))
$remoteSetup = 'umask 077; mkdir -p ~/.ssh; (grep -F -v -- ''{0}'' ~/.ssh/authorized_keys 2>/dev/null || true) > ~/.ssh/authorized_keys.tmp; printf ''%s'' ''{1}'' | base64 -d >> ~/.ssh/authorized_keys.tmp; mv ~/.ssh/authorized_keys.tmp ~/.ssh/authorized_keys; chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys' -f `
    $publicKeyParts[1], $encodedKey

Write-Output 'Updating the Pi authorized_keys entry. Enter the Pi password when prompted.'
& $sshCommand.Source -o 'PubkeyAuthentication=no' -o 'PreferredAuthentications=password,keyboard-interactive' `
    $sshTarget $remoteSetup
if ($LASTEXITCODE -ne 0) {
    throw "Could not install the restricted backup key on the Pi (ssh exited with code $LASTEXITCODE)."
}

$dumpPath = Join-Path $env:TEMP ('mediamanager-ssh-test-{0}.dump' -f [guid]::NewGuid().ToString('N'))
try {
    Write-Output 'Testing the restricted key by requesting a PostgreSQL dump.'
    & $sshCommand.Source -i $sshKeyPath -T -n -o 'BatchMode=yes' -o 'ConnectTimeout=15' `
        -o 'ServerAliveInterval=30' $sshTarget > $dumpPath
    if ($LASTEXITCODE -ne 0) {
        throw "The restricted SSH dump command failed with code $LASTEXITCODE."
    }

    $stream = [IO.File]::OpenRead($dumpPath)
    try {
        $header = [byte[]]::new(5)
        $bytesRead = $stream.Read($header, 0, $header.Length)
    }
    finally {
        $stream.Dispose()
    }
    if ($bytesRead -ne 5 -or [Text.Encoding]::ASCII.GetString($header) -ne 'PGDMP') {
        throw 'The SSH key did not return a valid PostgreSQL custom-format dump.'
    }
}
finally {
    if (Test-Path -LiteralPath $dumpPath) {
        Remove-Item -LiteralPath $dumpPath -Force
    }
}

Write-Output 'The backup key is restricted to the PostgreSQL dump command and the dump test passed.'
