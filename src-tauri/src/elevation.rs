//! Elevation: one Kill of one Foreign Process through macOS's own admin dialog (ADR 0002).
//! The privileged script is built only from a PID parsed as an integer here, never from text.

use std::process::Command;
use std::time::Duration;

pub const OSASCRIPT: &str = "/usr/bin/osascript";
/// Printed by the privileged script so Rust can tell which signal ended the Process.
pub const ENDED_MARKER: &str = "reaper:ended";
pub const SIGKILL_MARKER: &str = "reaper:sigkill";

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
/// all inside one privileged shell so the user sees one dialog per Kill.
pub fn elevation_argv(pid: u32, grace: Duration) -> Result<Vec<String>, InvalidPid> {
    if pid <= 1 || i32::try_from(pid).is_err() {
        return Err(InvalidPid(pid));
    }
    let polls = grace.as_millis() / 100;
    // No double quotes or backslashes, so the shell text sits safely inside the AppleScript string.
    let shell = format!(
        "kill -TERM {pid} || exit 1; i=0; \
         while kill -0 {pid} 2>/dev/null; do \
         if [ $i -ge {polls} ]; then kill -KILL {pid} 2>/dev/null; echo {SIGKILL_MARKER}; exit 0; fi; \
         sleep 0.1; i=$((i+1)); \
         done; echo {ENDED_MARKER}"
    );
    let script = format!("do shell script \"{shell}\" with administrator privileges");
    Ok(vec![OSASCRIPT.into(), "-e".into(), script])
}

/// How the privileged run ended, before Rust checks that the Process is really gone.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ElevatedRun {
    Ended,
    EndedAfterSigkill,
    Cancelled,
    AlreadyEnded,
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
        other => ElevatedRun::Failed(format!("unexpected admin script output: {other}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const GRACE: Duration = Duration::from_secs(3);

    fn script_of(pid: u32) -> String {
        elevation_argv(pid, GRACE).unwrap().remove(2)
    }

    #[test]
    fn builds_the_exact_argv() {
        assert_eq!(
            elevation_argv(4821, GRACE).unwrap(),
            vec![
                "/usr/bin/osascript".to_string(),
                "-e".into(),
                "do shell script \"kill -TERM 4821 || exit 1; i=0; \
                 while kill -0 4821 2>/dev/null; do \
                 if [ $i -ge 30 ]; then kill -KILL 4821 2>/dev/null; echo reaper:sigkill; exit 0; fi; \
                 sleep 0.1; i=$((i+1)); \
                 done; echo reaper:ended\" with administrator privileges"
                    .into(),
            ]
        );
    }

    #[test]
    fn grace_period_sets_the_poll_count() {
        let argv = elevation_argv(4821, Duration::from_millis(500)).unwrap();
        assert!(argv[2].contains("[ $i -ge 5 ]"));
    }

    #[test]
    fn rejects_pids_that_must_never_reach_the_script() {
        for pid in [0, 1, i32::MAX as u32 + 1, u32::MAX] {
            assert_eq!(elevation_argv(pid, GRACE), Err(InvalidPid(pid)));
        }
        assert!(elevation_argv(i32::MAX as u32, GRACE).is_ok());
    }

    #[test]
    fn only_the_pid_digits_vary_in_the_script() {
        let template = script_of(4821).replace("4821", "<pid>");
        for pid in [2, 88, 65_535, i32::MAX as u32] {
            assert_eq!(script_of(pid), template.replace("<pid>", &pid.to_string()));
        }
        // The shell text holds nothing that could close the AppleScript string early.
        let shell = template
            .strip_prefix("do shell script \"")
            .and_then(|rest| rest.strip_suffix("\" with administrator privileges"))
            .unwrap();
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
    fn shell_of(pid: u32, grace: Duration) -> String {
        elevation_argv(pid, grace).unwrap()[2]
            .strip_prefix("do shell script \"")
            .and_then(|rest| rest.strip_suffix("\" with administrator privileges"))
            .unwrap()
            .to_string()
    }

    // Run the shell text without privileges against throwaway children this test starts.
    #[test]
    fn shell_text_ends_a_real_child_with_sigterm() {
        let mut child = Command::new("/bin/sleep").arg("60").spawn().unwrap();
        let shell = shell_of(child.id(), GRACE);
        let waiter = std::thread::spawn(move || child.wait());
        let output = Command::new("/bin/sh")
            .args(["-c", &shell])
            .output()
            .unwrap();
        let _ = waiter.join();
        assert_eq!(String::from_utf8_lossy(&output.stdout).trim(), ENDED_MARKER);
    }

    #[test]
    fn shell_text_escalates_to_sigkill_after_the_grace_period() {
        let mut child = Command::new("/bin/sh")
            .args(["-c", "trap '' TERM; exec /bin/sleep 60"])
            .spawn()
            .unwrap();
        std::thread::sleep(Duration::from_millis(200));
        let shell = shell_of(child.id(), Duration::from_millis(300));
        let waiter = std::thread::spawn(move || child.wait());
        let output = Command::new("/bin/sh")
            .args(["-c", &shell])
            .output()
            .unwrap();
        let _ = waiter.join();
        assert_eq!(
            String::from_utf8_lossy(&output.stdout).trim(),
            SIGKILL_MARKER
        );
    }
}
