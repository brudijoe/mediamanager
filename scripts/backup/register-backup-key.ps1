#requires -Version 7.4
# One-time setup: allow the backup SSH key on the Pi and test it.
# The Pi accepts this key only for downloading a database dump and the member
# and channel pictures. Even if the key leaks, nobody can use it to log in or
# change anything on the Pi.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'backup-settings.ps1')

$settings = Get-BackupSettings
$publicKeyPath = "$($settings.SshKeyPath).pub"

if (-not (Test-Path -LiteralPath $settings.SshKeyPath -PathType Leaf) -or
    -not (Test-Path -LiteralPath $publicKeyPath -PathType Leaf)) {
    throw "The backup key is missing. Create it with: ssh-keygen -t ed25519 -f `"$($settings.SshKeyPath)`" -N `"`""
}

$publicKeyParts = (Get-Content -LiteralPath $publicKeyPath -Raw).Trim().Split(' ', 3)
if ($publicKeyParts.Count -lt 2 -or $publicKeyParts[0] -ne 'ssh-ed25519') {
    throw 'The backup public key is not a valid Ed25519 key.'
}

# This command is the only thing the key may run on the Pi. The homelab
# playbook installs it: "images" sends the pictures, anything else the dump.
$forcedCommand = '/usr/local/bin/mediamanager-backup'
$authorizedKey = 'command="{0}",restrict {1} {2} mediamanager-backup' -f `
    $forcedCommand.Replace('"', '\"'), $publicKeyParts[0], $publicKeyParts[1]

# Base64 avoids quoting problems when the line is sent through SSH.
# An older line for the same key is replaced instead of added twice.
$encodedKey = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($authorizedKey))
$remoteSetup = 'umask 077; mkdir -p ~/.ssh; (grep -F -v -- ''{0}'' ~/.ssh/authorized_keys 2>/dev/null || true) > ~/.ssh/authorized_keys.tmp; printf ''%s\n'' ''{1}'' | base64 -d >> ~/.ssh/authorized_keys.tmp; printf ''\n'' >> ~/.ssh/authorized_keys.tmp; mv ~/.ssh/authorized_keys.tmp ~/.ssh/authorized_keys; chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys' -f `
    $publicKeyParts[1], $encodedKey

Write-Output 'Allowing the backup key on the Pi. Enter the Pi password when asked.'
& ssh -o 'PubkeyAuthentication=no' -o 'PreferredAuthentications=password,keyboard-interactive' `
    $settings.SshTarget $remoteSetup
if ($LASTEXITCODE -ne 0) {
    throw "Could not add the backup key on the Pi (ssh exit code $LASTEXITCODE)."
}

$testPath = Join-Path $env:TEMP ('mediamanager-key-test-{0}.dump' -f [guid]::NewGuid().ToString('N'))
try {
    Write-Output 'Testing the key by downloading a database dump.'
    & ssh -i $settings.SshKeyPath -T -n -o 'BatchMode=yes' -o 'ConnectTimeout=15' `
        $settings.SshTarget > $testPath
    if ($LASTEXITCODE -ne 0 -or -not (Test-PostgresDump -Path $testPath)) {
        throw 'The key test did not return a valid database dump. Is Mediamanager deployed with the current homelab playbook (it installs /usr/local/bin/mediamanager-backup)?'
    }
}
finally {
    if (Test-Path -LiteralPath $testPath) {
        Remove-Item -LiteralPath $testPath
    }
}

Write-Output 'Done. The backup key works and can only download database dumps and pictures.'
