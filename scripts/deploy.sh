#!/usr/bin/env bash
# Deploys the app to the Pi with the Ansible playbook from the homelab repo.
# Runs inside WSL: `npm run deploy` starts it with `wsl -d Debian`.
set -euo pipefail

# The homelab repo sits next to this repo.
cd "$(dirname "$0")/../../homelab"

# Ansible is installed in ~/.local/bin, which is only on the PATH of an
# interactive shell, so call it by its full path.
# Only the mediamanager role runs: the Pi setup roles (e.g. installing Docker)
# are only needed for a new Pi and would cost extra time on every deploy.
"$HOME/.local/bin/ansible-playbook" ./ansible-pi-docker/site.yml --tags mediamanager
