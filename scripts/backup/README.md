# Local PostgreSQL backup and restore

These scripts run on Windows in PowerShell 7.4 or later. Run commands from the
repository root. The backup connects to the Pi over SSH, creates a PostgreSQL
custom-format dump, and stores it in the local Restic repository configured in
`.env`.

## Create and run backups

1. Copy `.env.example` to `.env` and set:
   - `MEDIAMANAGER_SSH_TARGET` to the Pi's SSH target.
   - `MEDIAMANAGER_SSH_KEY_PATH` to a dedicated private key. Relative paths
     are resolved from your Windows profile.
   - `MEDIAMANAGER_BACKUP_ROOT` to an absolute local path for the repository.
2. Install Restic with `winget install --id restic.restic --exact`.
3. Install and test the restricted SSH key:

   ```powershell
   pwsh -File .\scripts\backup\create\register-mediamanager-backup-key.ps1
   ```

4. Initialize the local repository and choose a Restic password of at least
   20 characters:

   ```powershell
   pwsh -File .\scripts\backup\create\initialize-mediamanager-backup.ps1
   ```

5. Run a backup manually:

   ```powershell
   pwsh -File .\scripts\backup\create\invoke-mediamanager-backup.ps1
   ```

   Backups run at most once per calendar day. Add `-Force` to create another
   snapshot that day. A successful backup is checked before old snapshots are
   pruned; retention keeps 7 daily, 4 weekly, and 12 monthly snapshots.

6. After the first successful backup, verify that it can be restored:

   ```powershell
   pwsh -File .\scripts\backup\restore\test-mediamanager-restore.ps1
   ```

7. To schedule a daily 03:00 run and a catch-up run at Windows logon:

   ```powershell
   pwsh -File .\scripts\backup\create\register-mediamanager-backup-task.ps1
   ```

The setup stores its configuration and a DPAPI-protected password under
`%LOCALAPPDATA%\MediamanagerBackup`. Keep the Restic password separately in a
password manager: the local encrypted copy is tied to the Windows account.
Initialization also creates an ntfy topic for backup notifications.

## Restore a backup

First export the latest PostgreSQL dump to a new local file. Choose an output
path that does not already exist:

```powershell
pwsh -File .\scripts\backup\restore\export-mediamanager-backup.ps1 `
  -OutputPath D:\Backups\mediamanager\recovered\mediamanager.dump
```

To export a specific snapshot, add `-Snapshot <snapshot-id>`. The export checks
the PostgreSQL dump signature and does not change any database.

Before using a dump for recovery, test it in an isolated PostgreSQL container:

```powershell
pwsh -File .\scripts\backup\restore\test-mediamanager-restore.ps1
```

This test requires Docker Desktop to be running with its Linux engine. Check
that `docker info --format '{{.OSType}}'` prints `linux`; the test will stop
with a setup error before exporting the dump if the engine is unavailable.
The standalone dump export does not require Docker.

This restores the latest snapshot to a temporary database with no network
access, verifies the `links` table, and removes the container and temporary
files when finished.

When the restore test succeeds, no further command is needed to verify the
backup. It has restored the dump into a temporary, isolated PostgreSQL
container; it has not changed the application's database.

## Actual recovery (incident only)

Do not run production restore commands as part of routine backup checks. This
guide does not contain a ready-to-run command for restoring to the Pi: the
backup SSH key is intentionally restricted to dump creation, and the Pi's
restore connection details are not configured here. The backend `.env.example`
is for local development and is not a production restore target.

During an actual recovery, first preserve the current database if it is still
available. Then use separately authorized access to restore the chosen dump
into a **new, empty database**. Validate that database and the application
before switching the application to it. Do not restore into the running
production database without a deliberate maintenance plan and a separate
backup of its current contents.
