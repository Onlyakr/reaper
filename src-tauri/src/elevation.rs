//! Elevation: one Kill of one Foreign Process through macOS's own admin dialog (ADR 0002).
//! The privileged script is built only from integers parsed here (PID, uid, poll count), never
//! from text.

use std::process::Command;
use std::time::Duration;

use crate::kill_policy::PROTECTED_NAMES;

pub const OSASCRIPT: &str = "/usr/bin/osascript";
/// Printed by the privileged script so Rust can tell which signal ended the Process.
pub const ENDED_MARKER: &str = "reaper:ended";
pub const SIGKILL_MARKER: &str = "reaper:sigkill";
/// Printed when the PID no longer has the expected owner, or now names a Protected Process.
pub const CHANGED_MARKER: &str = "reaper:changed";
pub const CHANGED_REASON: &str = "the Process changed while waiting for your password";

#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
#[error("{0} is not a valid PID")]
pub struct InvalidPid(pub u32);

/// What osascript reported, kept apart from `std::process::Output` so tests can build one.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScriptOutput {
    pub success: bool,
    pub stdout: String,
    pub stderr: String,
}

/// Runs the Elevation argv, behind a trait so tests never open the real admin dialog.
pub trait Elevator {
    fn run(&self, argv: &[String]) -> std::io::Result<ScriptOutput>;
}

pub struct OsascriptElevator;

impl Elevator for OsascriptElevator {
    fn run(&self, argv: &[String]) -> std::io::Result<ScriptOutput> {
        let (program, args) = argv
            .split_first()
            .ok_or_else(|| std::io::Error::other("empty argv"))?;
        // Plain argv, no `sh -c`: the only shell is the one macOS starts after the password.
        let output = Command::new(program).args(args).output()?;
        Ok(ScriptOutput {
            success: output.status.success(),
            stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
            stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
        })
    }
}

/// The exact argv that Kills `pid` as admin: SIGTERM, then SIGKILL if it outlives `grace`,
/// all inside one privileged shell so the user sees one dialog per Kill. Before each signal
/// the shell checks that `pid` still belongs to `uid` and is not a Protected name, because
/// the PID may have been reused while the dialog waited for the password.
pub fn elevation_argv(pid: u32, uid: u32, grace: Duration) -> Result<Vec<String>, InvalidPid> {
    if pid <= 1 || i32::try_from(pid).is_err() {
        return Err(InvalidPid(pid));
    }
    let polls = grace.as_millis() / 100;
    let protected = PROTECTED_NAMES.join("|");
    // No double quotes or backslashes, so the shell text sits safely inside the AppleScript
    // string. `set -f` keeps a command name like `*` from expanding; a gone PID gives no
    // words and lets `kill` report it.
    let shell = format!(
        "set -f; check() {{ set -- $(/bin/ps -o uid= -o ucomm= -p {pid}); \
         [ $# -eq 0 ] && return 0; \
         if [ $1 != {uid} ]; then echo {CHANGED_MARKER}; exit 0; fi; \
         case $2 in {protected}) echo {CHANGED_MARKER}; exit 0;; esac; }}; \
         check; kill -TERM {pid} || exit 1; i=0; \
         while kill -0 {pid} 2>/dev/null; do \
         if [ $i -ge {polls} ]; then check; kill -KILL {pid} 2>/dev/null; echo {SIGKILL_MARKER}; exit 0; fi; \
         sleep 0.1; i=$((i+1)); \
         done; echo {ENDED_MARKER}"
    );
    let script = format!(
        "do shell script \"{shell}\" with prompt \"Reaper wants to end process PID {pid}.\" \
         with administrator privileges"
    );
    Ok(vec![OSASCRIPT.into(), "-e".into(), script])
}

/// How the privileged run ended, before Rust checks that the Process is really gone.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ElevatedRun {
    Ended,
    EndedAfterSigkill,
    Cancelled,
    AlreadyEnded,
    Changed,
    Failed(String),
}

pub fn read_output(output: &ScriptOutput) -> ElevatedRun {
    if !output.success {
        let stderr = output.stderr.trim();
        // osascript reports a dismissed dialog as error -128, "User canceled."
        if stderr.contains("(-128)") || stderr.contains("User canceled") {
            return ElevatedRun::Cancelled;
        }
        if stderr.contains("No such process") {
            return ElevatedRun::AlreadyEnded;
        }
        return ElevatedRun::Failed(if stderr.is_empty() {
            "the admin dialog failed".into()
        } else {
            stderr.into()
        });
    }
    match output.stdout.trim() {
        SIGKILL_MARKER => ElevatedRun::EndedAfterSigkill,
        ENDED_MARKER => ElevatedRun::Ended,
        CHANGED_MARKER => ElevatedRun::Changed,
        other => ElevatedRun::Failed(format!("unexpected admin script output: {other}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GRACE: Duration = Duration::from_secs(3);
    const ROOT: u32 = 0;

    fn script_of(pid: u32, uid: u32) -> String {
        elevation_argv(pid, uid, GRACE).unwrap().remove(2)
    }

    #[test]
    fn builds_the_exact_argv() {
        assert_eq!(
            elevation_argv(4821, 777, GRACE).unwrap(),
            vec![
                "/usr/bin/osascript".to_string(),
                "-e".into(),
                "do shell script \"set -f; check() { set -- $(/bin/ps -o uid= -o ucomm= -p 4821); \
                 [ $# -eq 0 ] && return 0; \
                 if [ $1 != 777 ]; then echo reaper:changed; exit 0; fi; \
                 case $2 in launchd|kernel_task|WindowServer|loginwindow) echo reaper:changed; exit 0;; esac; }; \
                 check; kill -TERM 4821 || exit 1; i=0; \
                 while kill -0 4821 2>/dev/null; do \
                 if [ $i -ge 30 ]; then check; kill -KILL 4821 2>/dev/null; echo reaper:sigkill; exit 0; fi; \
                 sleep 0.1; i=$((i+1)); \
                 done; echo reaper:ended\" \
                 with prompt \"Reaper wants to end process PID 4821.\" with administrator privileges"
                    .into(),
            ]
        );
    }

    #[test]
    fn grace_period_sets_the_poll_count() {
        let argv = elevation_argv(4821, ROOT, Duration::from_millis(500)).unwrap();
        assert!(argv[2].contains("[ $i -ge 5 ]"));
    }

    #[test]
    fn rejects_pids_that_must_never_reach_the_script() {
        for pid in [0, 1, i32::MAX as u32 + 1, u32::MAX] {
            assert_eq!(elevation_argv(pid, ROOT, GRACE), Err(InvalidPid(pid)));
        }
        assert!(elevation_argv(i32::MAX as u32, ROOT, GRACE).is_ok());
    }

    #[test]
    fn only_the_pid_and_uid_digits_vary_in_the_script() {
        let template = script_of(4821, 777)
            .replace("4821", "<pid>")
            .replace("777", "<uid>");
        assert_eq!(template.matches("<uid>").count(), 1);
        for pid in [2, 88, 65_535, i32::MAX as u32] {
            for uid in [0, 1, 501, 65_534, u32::MAX] {
                assert_eq!(
                    script_of(pid, uid),
                    template
                        .replace("<pid>", &pid.to_string())
                        .replace("<uid>", &uid.to_string())
                );
            }
        }
        // Fixed text plus the PID only, so nothing can close an AppleScript string early.
        let (shell, prompt) = template
            .strip_prefix("do shell script \"")
            .and_then(|rest| rest.strip_suffix("\" with administrator privileges"))
            .and_then(|rest| rest.split_once("\" with prompt \""))
            .unwrap();
        assert_eq!(prompt, "Reaper wants to end process PID <pid>.");
        assert!(!shell.contains('"') && !shell.contains('\\'));
    }

    fn output(success: bool, stdout: &str, stderr: &str) -> ScriptOutput {
        ScriptOutput {
            success,
            stdout: stdout.into(),
            stderr: stderr.into(),
        }
    }

    #[test]
    fn reads_a_cancelled_dialog() {
        assert_eq!(
            read_output(&output(
                false,
                "",
                "0:110: execution error: User canceled. (-128)\n"
            )),
            ElevatedRun::Cancelled
        );
    }

    #[test]
    fn reads_the_changed_marker() {
        assert_eq!(
            read_output(&output(true, "reaper:changed\n", "")),
            ElevatedRun::Changed
        );
    }

    #[test]
    fn reads_the_markers() {
        assert_eq!(
            read_output(&output(true, "reaper:ended\n", "")),
            ElevatedRun::Ended
        );
        assert_eq!(
            read_output(&output(true, "reaper:sigkill\n", "")),
            ElevatedRun::EndedAfterSigkill
        );
        assert!(matches!(
            read_output(&output(true, "", "")),
            ElevatedRun::Failed(_)
        ));
    }

    #[test]
    fn reads_failures() {
        assert_eq!(
            read_output(&output(
                false,
                "",
                "0:96: execution error: sh: line 0: kill: (4821) - No such process (1)\n"
            )),
            ElevatedRun::AlreadyEnded
        );
        assert_eq!(
            read_output(&output(false, "", "execution error: boom (1)\n")),
            ElevatedRun::Failed("execution error: boom (1)".into())
        );
        assert_eq!(
            read_output(&output(false, "", "")),
            ElevatedRun::Failed("the admin dialog failed".into())
        );
    }

    /// The text `do shell script` hands to /bin/sh, pulled back out of the AppleScript.
    fn shell_of(pid: u32, uid: u32, grace: Duration) -> String {
        elevation_argv(pid, uid, grace).unwrap()[2]
            .strip_prefix("do shell script \"")
            .and_then(|rest| rest.split_once("\" with prompt"))
            .unwrap()
            .0
            .to_string()
    }

    fn my_uid() -> u32 {
        // SAFETY: getuid(2) cannot fail.
        unsafe { libc::getuid() }
    }

    fn run_shell(shell: &str) -> String {
        let output = Command::new("/bin/sh")
            .args(["-c", shell])
            .output()
            .unwrap();
        String::from_utf8_lossy(&output.stdout).trim().to_string()
    }

    // Run the shell text without privileges against throwaway children this test starts.
    #[test]
    fn shell_text_ends_a_real_child_with_sigterm() {
        let mut child = Command::new("/bin/sleep").arg("60").spawn().unwrap();
        let shell = shell_of(child.id(), my_uid(), GRACE);
        let waiter = std::thread::spawn(move || child.wait());
        let stdout = run_shell(&shell);
        let _ = waiter.join();
        assert_eq!(stdout, ENDED_MARKER);
    }

    #[test]
    fn shell_text_leaves_a_process_with_another_owner_alone() {
        let mut child = Command::new("/bin/sleep").arg("60").spawn().unwrap();
        let shell = shell_of(child.id(), my_uid() + 1, GRACE);
        let stdout = run_shell(&shell);
        let still_running = child.try_wait().unwrap().is_none();
        let _ = child.kill();
        let _ = child.wait();
        assert_eq!(stdout, CHANGED_MARKER);
        assert!(still_running);
    }

    #[test]
    fn shell_text_leaves_a_protected_name_alone() {
        // A throwaway copy of sleep whose command name is a Protected name.
        let dir = std::env::temp_dir().join(format!("reaper-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let binary = dir.join("loginwindow");
        std::fs::copy("/bin/sleep", &binary).unwrap();
        // A copied system binary keeps Apple's signature and is killed on launch; sign it ad hoc.
        let signed = Command::new("/usr/bin/codesign")
            .args(["--force", "--sign", "-"])
            .arg(&binary)
            .output()
            .unwrap();
        assert!(signed.status.success());
        let mut child = Command::new(&binary).arg("60").spawn().unwrap();
        std::thread::sleep(Duration::from_millis(100));
        let stdout = run_shell(&shell_of(child.id(), my_uid(), GRACE));
        // On CI macOS may kill the re-signed copy on its own (SIGKILL), so only check the
        // script never sent its SIGTERM.
        let _ = child.kill();
        let status = child.wait().unwrap();
        let _ = std::fs::remove_dir_all(&dir);
        assert_eq!(stdout, CHANGED_MARKER);
        assert_ne!(
            std::os::unix::process::ExitStatusExt::signal(&status),
            Some(libc::SIGTERM)
        );
    }

    #[test]
    fn shell_text_reports_a_pid_that_is_already_gone() {
        let mut child = Command::new("/usr/bin/true").spawn().unwrap();
        let pid = child.id();
        child.wait().unwrap();
        let output = Command::new("/bin/sh")
            .args(["-c", &shell_of(pid, my_uid(), GRACE)])
            .output()
            .unwrap();
        assert!(!output.status.success());
        assert!(String::from_utf8_lossy(&output.stderr).contains("No such process"));
    }

    #[test]
    fn shell_text_escalates_to_sigkill_after_the_grace_period() {
        let mut child = Command::new("/bin/sh")
            .args(["-c", "trap '' TERM; exec /bin/sleep 60"])
            .spawn()
            .unwrap();
        std::thread::sleep(Duration::from_millis(200));
        let shell = shell_of(child.id(), my_uid(), Duration::from_millis(300));
        let waiter = std::thread::spawn(move || child.wait());
        let stdout = run_shell(&shell);
        let _ = waiter.join();
        assert_eq!(stdout, SIGKILL_MARKER);
    }
}
