# 0001: Home network only, no authentication

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

Mediamanager runs on a Raspberry Pi at home and has a single user. The
frontend is published on port 5174 of the Pi; the API has no login.

## Decision

The Pi will never be reachable from the internet. Mediamanager therefore has
no authentication, and hardening against attackers from outside (security
headers, CSP, `robots.txt`, error tracking services) is not a priority.

## Consequences

- No login, sessions or user management to build and maintain.
- Anyone in the home network can use and change the data. This is accepted.
- If the Pi ever becomes reachable from outside, this record must be replaced
  first: authentication (e.g. a reverse proxy with login) becomes mandatory.
- The rate limit on routes that call YouTube stays: it protects the YouTube
  quota, not against attackers.
