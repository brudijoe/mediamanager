# Backups

This guide explains how the Mediamanager data is backed up and how to get it
back if something goes wrong. You do not need to know PostgreSQL or Docker to
follow it. Copy the commands exactly as they are written.

## In short

- All Mediamanager data (videos, artists, members, albums, …) lives in one
  database on the Raspberry Pi.
- Every day, when you log on to your Windows PC, the PC downloads a copy of
  this database from the Pi. This copy is a single file, for example
  `mediamanager-2026-12-07.dump`.
- The files are stored in the backup folder on your PC (the folder set as
  `MEDIAMANAGER_BACKUP_ROOT` in `.env`). The newest 30 files are kept; older
  ones are deleted automatically.
- Member and channel pictures are files on the Pi, not part of the database.
  The same run adds new pictures to the `images` subfolder of the backup
  folder. This folder only grows; nothing in it is deleted.
- If the Pi breaks, you set up a new Pi and load the newest file back into it.
  See [The Pi is broken](#the-pi-is-broken).

```text
Raspberry Pi (database)  --- daily copy over SSH --->  Windows PC (backup folder)
```

### Words used in this guide

| Word | Meaning |
| --- | --- |
| Backup / dump | A `.dump` file that contains the whole database at one moment. |
| Restore | Loading a dump back into a database. This replaces the data in it. |
| Repository root | The `mediamanager` folder that contains this project. |
| PowerShell | The Windows terminal. Use PowerShell 7 (`pwsh`), not the old blue one. |
| WSL | The Linux terminal on Windows. The homelab commands run there. |

## One-time setup

You only do this once per PC. Open PowerShell 7 in the repository root.

1. **Create the settings file.** If `.env` does not exist yet, copy the
   example and open it:

   ```powershell
   Copy-Item .\.env.example .\.env
   notepad .\.env
   ```

   Fill in the values:

   | Setting | What to enter |
   | --- | --- |
   | `MEDIAMANAGER_SSH_TARGET` | User and address of the Pi: `pi@192.168.0.9` |
   | `MEDIAMANAGER_SSH_KEY_PATH` | Where the backup key is stored. Keep the example value. |
   | `MEDIAMANAGER_BACKUP_ROOT` | The folder for the backups, for example `D:\Backups\mediamanager`. Ideally on a different drive than Windows. |
   | `MEDIAMANAGER_BACKUP_NTFY_TOPIC` | Optional. An ntfy topic name. You get a phone notification if a backup fails. Leave it empty if you do not want this. |
   | `MEDIAMANAGER_URL` | Optional. The app on the Pi: `http://192.168.0.9:5174`. After each backup the PC reports it there, and the app's System › Backup page shows when the last backup was made; the status dot in the app's header turns amber after 2 days without a backup. |

2. **Create a backup key.** This is a separate SSH key that is used only for
   backups. Skip this step if the file
   `%USERPROFILE%\.ssh\mediamanager_backup_ed25519` already exists.

   ```powershell
   ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\mediamanager_backup_ed25519" -N ""
   ```

3. **Allow the key on the Pi.** You will be asked for the Pi password once.

   ```powershell
   pwsh -File .\scripts\backup\register-backup-key.ps1
   ```

   The Pi accepts this key **only** for downloading a database copy and the
   pictures. Even if someone steals the key, they cannot log in or change
   anything on the Pi. Mediamanager must already be deployed, because the
   deploy installs the command the key may run.
   The script ends with `Done. The backup key works …`.

4. **Run the first backup.**

   ```powershell
   pwsh -File .\scripts\backup\invoke-backup.ps1
   ```

   It ends with `Backup saved: …\mediamanager-<date>.dump`.

5. **Turn on the automatic backup.**

   ```powershell
   pwsh -File .\scripts\backup\register-backup-task.ps1
   ```

   From now on, Windows starts the backup 2 minutes after you log on, and
   again at 12:00 (noon) in case the PC only woke up from sleep. Only one
   backup is made per day; later runs on the same day do nothing.

## Everyday use

There is nothing to do. To check that backups are running:

- Open the backup folder. The newest `mediamanager-<date>.dump` should be
  from today (or from the last day the PC was on). The `images` subfolder
  holds the member and channel pictures.
- Each run writes a log file to the `logs` subfolder, one file per day.
- If you set an ntfy topic, you get a notification when a backup fails.

**Backup now (manually):**

```powershell
pwsh -File .\scripts\backup\invoke-backup.ps1
```

If today's backup already exists, nothing happens. To make an extra backup
anyway (for example before a big change), add `-Force`:

```powershell
pwsh -File .\scripts\backup\invoke-backup.ps1 -Force
```

## Test a backup

A backup is only useful if it can be restored. This test loads the newest
backup into a temporary database on your PC and counts the videos and artists.
**The Pi is not touched.** Docker Desktop must be running.

```powershell
pwsh -File .\scripts\backup\test-backup-restore.ps1
```

Expected result: `Restore test passed: videos: 222, artists: 40, albums: 1`
(with your numbers). To test a specific file, add `-DumpPath "D:\…\mediamanager-<date>.dump"`.

Doing this every few months is a good habit.

## Restore

> **Warning:** A restore **replaces all data** in the Mediamanager database
> on the Pi with the content of the backup file. Everything added after that
> backup is lost.

The restore runs from the **homelab** repository in **WSL**, because homelab
already knows how to reach and set up the Pi. In WSL, Windows drives are found
under `/mnt/`: `D:\Backups\mediamanager` becomes `/mnt/d/Backups/mediamanager`.

### The Pi is broken

1. **Set up a new Pi** with Raspberry Pi OS. Use the same user (`pi`), the
   same password, and the same address (`192.168.0.9`) as before. Then the
   homelab settings work without changes.

2. **Forget the old Pi's identity.** A new Pi has a new SSH "fingerprint",
   and SSH refuses to connect until the old one is removed. Run this in
   PowerShell **and** in WSL:

   ```powershell
   ssh-keygen -R 192.168.0.9
   ```

   Then connect once with `ssh pi@192.168.0.9`, answer `yes`, and close the
   connection with `exit`. Do this in both terminals as well.

3. **Install everything on the new Pi.** In WSL, in the homelab repository
   root. This installs Docker and Mediamanager with an empty database. It
   takes a while.

   ```bash
   ansible-galaxy collection install -r ansible-pi-docker/requirements.yml
   ansible-playbook ansible-pi-docker/site.yml --ask-become-pass
   ```

   `--ask-become-pass` asks for the Pi password (`BECOME password`), because
   the playbook needs administrator rights on the Pi.

4. **Load the newest backup.** Replace the file name with your newest backup:

   ```bash
   ansible-playbook ansible-pi-docker/restore-mediamanager.yml --ask-become-pass \
     --extra-vars dump_file=/mnt/d/Backups/mediamanager/mediamanager-2026-12-07.dump \
     --extra-vars images_dir=/mnt/d/Backups/mediamanager/images \
     --extra-vars confirm_mediamanager_restore=true
   ```

   `images_dir` brings back the member and channel pictures. At the end it
   shows how much was restored, for example
   `Restore finished: videos: 222, artists: 40, albums: 1`.

5. **Check the app.** Open <http://192.168.0.9:5174/> and look at a few
   videos and artists.

6. **Turn the automatic backup back on.** The new Pi does not know the backup
   key yet. In PowerShell, in the mediamanager repository root:

   ```powershell
   pwsh -File .\scripts\backup\register-backup-key.ps1
   pwsh -File .\scripts\backup\invoke-backup.ps1 -Force
   ```

### Go back to an older state

Use this if the Pi works but the data is wrong, for example after deleting
something by mistake.

1. **Make a backup of the current state first**, so you can undo the restore:

   ```powershell
   pwsh -File .\scripts\backup\invoke-backup.ps1 -Force
   ```

2. **Pick the backup** you want to go back to from the backup folder.

3. **Restore it** in WSL from the homelab repository root (step 4 above).

The app is unavailable for a few seconds while the data is replaced.

Backups from an older app version work too: the restore empties the
database first, and the backend brings the old data up to the current schema
when it starts again.

## Problems and solutions

| Problem | Solution |
| --- | --- |
| `Could not download a valid database dump from the Pi` | Is the Pi on? Open <http://192.168.0.9:5174/>. If the app works, run `register-backup-key.ps1` again. |
| `REMOTE HOST IDENTIFICATION HAS CHANGED` | The Pi was set up again. Do step 2 of [The Pi is broken](#the-pi-is-broken). |
| `The settings file is missing` | Do step 1 of the [one-time setup](#one-time-setup). |
| `Docker Desktop is not running` | Start Docker Desktop, wait until it shows "Engine running", and try again. |
| No new backup for several days | Open the newest file in the `logs` folder. Also check that the task exists: `Get-ScheduledTask -TaskName 'Mediamanager backup'`. |

To turn off the automatic backup:

```powershell
Unregister-ScheduledTask -TaskName 'Mediamanager backup' -Confirm:$false
```

## Why it works this way

- **A database dump instead of copying the Docker volume.** A dump is small
  (well under 1 MB), can be made while the app is running, and works on any
  PostgreSQL version from 16 upward and on any computer. A copy of the Docker
  volume would be at least 40 MB, needs the database to be stopped, and only
  works with exactly the same PostgreSQL version.
- **Plain files, no extra backup tool.** One file per day is all that is
  needed. Restoring needs no password and no special program.
- **Next step: Google Drive.** Later, the Pi itself can upload a nightly dump
  to Google Drive with `rclone`, because the Pi is always on. The dump files
  stay the same, so the restore steps above do not change.
