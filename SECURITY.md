# Security

Reaper ends Processes, and with Elevation it runs `kill` as root through the macOS admin dialog ([ADR 0002](docs/adr/0002-elevation-through-macos-admin-dialog.md)). Please report security issues privately.

## Reporting

Use GitHub's private vulnerability reporting: the **Security** tab of this repository, then **Report a vulnerability**. Do not open a public issue for a security problem.

Include what you did, what happened, and the macOS and Reaper versions. You will get an answer within a week.

## Scope

- Anything that lets the UI, a file, or another program make Reaper end a Process it should refuse (a Protected Process, or a Foreign Process without the admin dialog).
- Anything that puts text other than a validated PID into the admin script.
- Reaper only connects to GitHub to check for updates, and you can turn that off. Report any other network access, or any data an update check sends beyond Reaper's version.
- Anything that makes Reaper install an update not signed with its updater key, or an older version ([ADR 0005](docs/adr/0005-update-feed.md)).
