# 0007: `npm run deploy` does not wait for CI

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

The Pi pulls the `:latest` images that the "Docker images" workflow builds
after CI has passed. Deploying before that run has finished rolls out the
previous images.

Letting `npm run deploy` wait for the run was built and tested (a Node script
that polled the GitHub API before `deploy.sh`), and `gh run watch
--exit-status` was considered as well. Both add code or a tool (`gh` with a
login) for something that is easy to see by hand.

## Decision

`npm run deploy` stays a plain Ansible run. Before deploying, the run is
watched by hand, e.g. in the GitHub Actions extension for VS Code or in the
Actions tab, and the deploy starts once it is green.

## Consequences

- No script to maintain whose path list must match `on.push.paths` in
  `docker-images.yml`.
- Deploying too early is possible; it rolls out the previous images and is
  fixed by deploying again once the run is green.
- The images are only built when CI is green, so a deploy can never roll out
  images from a commit with failing checks.
