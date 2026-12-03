# Load only the backup settings from the repository .env file.
function Read-MediamanagerBackupEnv {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "Local backup settings are missing: $Path. Copy .env.example to .env and set its values."
    }

    $settings = @{}
    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match '^\s*(?:#|$)') {
            continue
        }
        if ($line -notmatch '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
            throw "Invalid .env entry in $Path."
        }

        $name = $Matches[1]
        $value = $Matches[2]
        if (($value.StartsWith('"') -and $value.EndsWith('"')) -or
            ($value.StartsWith("'") -and $value.EndsWith("'"))) {
            $value = $value.Substring(1, $value.Length - 2)
        }
        elseif ($value.StartsWith('"') -or $value.StartsWith("'") -or
            $value.EndsWith('"') -or $value.EndsWith("'")) {
            throw "Unmatched quotes in .env entry '$name'."
        }

        if ($name -in @(
            'MEDIAMANAGER_SSH_TARGET',
            'MEDIAMANAGER_SSH_KEY_PATH',
            'MEDIAMANAGER_BACKUP_ROOT'
        )) {
            $settings[$name] = [Environment]::ExpandEnvironmentVariables($value)
        }
    }

    return $settings
}
