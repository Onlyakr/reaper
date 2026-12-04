# Security

Reaper ends Processes, and with Elevation it runs `kill` as root through the macOS admin dialog (docs/adr/0002). Please report security issues privately.

## Reporting

Use GitHub's private vulnerability reporting: the **Security** tab of this repository, then **Report a vulnerability**. Do not open a public issue for a security problem.

Include what you did, what happened, and the macOS and Reaper versions. You will get an answer within a week.

## Scope

- Anything that lets the UI, a file, or another program make Reaper end a Process it should refuse (a Protected Process, or a Foreign Process without the admin dialog).
- Anything that puts text other than a validated PID into the admin script.
- Reaper never sends data over the network. Report any network access.
