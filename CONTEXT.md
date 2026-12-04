# Reaper: Domain Glossary

Use these words in code, issues, commits and UI copy. Add a new word here before using it.

| Term                  | Meaning                                                                                                                                                     | Avoid                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **App**               | A running macOS application that shows in the Dock (an `NSRunningApplication` with the regular activation policy). Every App is also a Process.             | program, window           |
| **Process**           | Any running OS process, identified by its PID.                                                                                                              | task, job                 |
| **Listening Port**    | A TCP port a Process is accepting connections on, with its address, PID and owner.                                                                          | open port, server         |
| **Target**            | What the user wants to end: an App, the Process behind a Listening Port, or a Process.                                                                      | item, entry               |
| **Quit**              | Ask an App to close itself. The App may ask to save first, or refuse. Only Apps can be Quit.                                                                | close, exit               |
| **Force Quit**        | End an App at once, without asking it.                                                                                                                      | hard quit                 |
| **Kill**              | End a Process by signal: `SIGTERM` first, then `SIGKILL` if it is still running after the Grace Period.                                                     | stop, terminate (in UI)   |
| **Grace Period**      | The wait between `SIGTERM` and `SIGKILL`. Default 3 seconds.                                                                                                | timeout                   |
| **Own Process**       | A Process run by the current user. Reaper ends it directly.                                                                                                 | user process              |
| **Foreign Process**   | A Process run by another user, usually root. Ending it needs Elevation.                                                                                     | system process, root proc |
| **Elevation**         | One-time admin authorization through macOS's own password dialog, for one Kill of one Foreign Process. Reaper never sees or stores the password (ADR 0002). | sudo mode, admin mode     |
| **Update**            | A newer Reaper version from the update feed, signed with Reaper's updater key. Reaper checks for one, then installs it and restarts (ADR 0005).             | upgrade, patch            |
| **Protected Process** | A Process Reaper refuses to end in every mode: core macOS Processes, and Reaper itself with its own helper Processes. The list is in docs/ARCHITECTURE.md.  | system process            |
