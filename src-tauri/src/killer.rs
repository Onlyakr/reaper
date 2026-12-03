use std::ffi::{c_char, c_int, c_void};
use std::mem;
use std::time::Duration;

use crate::elevation::{self, ElevatedRun, Elevator, OsascriptElevator};
use crate::kill_policy::{self, Decision, KillTarget};
use crate::outcome::EndOutcome;

pub const GRACE_PERIOD: Duration = Duration::from_secs(3);
const POLL_INTERVAL: Duration = Duration::from_millis(100);
/// SIGKILL cannot be caught, but a Process stuck in the kernel can take a moment to go.
const AFTER_SIGKILL_WAIT: Duration = Duration::from_secs(1);
const NEEDS_ELEVATION: &str = "it belongs to another user. Use Kill as admin";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Signal {
    Term,
    Kill,
}

#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
pub enum KillError {
    #[error("the Process already ended")]
    AlreadyEnded,
    #[error("permission denied")]
    PermissionDenied,
    #[error("{0} is not a valid PID")]
    InvalidPid(u32),
    #[error("it is still running after SIGKILL")]
    StillRunning,
    #[error("system error {0}")]
    Os(i32),
}

/// The system calls the escalation needs, behind a trait so its timing is testable
/// without real Processes or real waiting.
pub trait Signals {
    fn send(&self, pid: i32, signal: Signal) -> Result<(), KillError>;
    fn is_alive(&self, pid: i32) -> bool;
    fn sleep(&self, duration: Duration);
}

pub struct SystemSignals;

impl Signals for SystemSignals {
    fn send(&self, pid: i32, signal: Signal) -> Result<(), KillError> {
        let signal = match signal {
            Signal::Term => libc::SIGTERM,
            Signal::Kill => libc::SIGKILL,
        };
        // SAFETY: kill(2) takes plain integers; callers only pass a positive PID.
        if unsafe { libc::kill(pid, signal) } == 0 {
            return Ok(());
        }
        Err(match last_errno() {
            libc::ESRCH => KillError::AlreadyEnded,
            libc::EPERM => KillError::PermissionDenied,
            errno => KillError::Os(errno),
        })
    }

    fn is_alive(&self, pid: i32) -> bool {
        // A zombie has already ended; it only waits for its parent to read its status.
        match short_info(pid) {
            Ok(info) => info.pbsi_status != libc::SZOMB,
            Err(libc::ESRCH) => false,
            Err(_) => {
                // SAFETY: signal 0 only checks that the PID exists and sends nothing.
                let exists = unsafe { libc::kill(pid, 0) } == 0;
                exists || last_errno() == libc::EPERM
            }
        }
    }

    fn sleep(&self, duration: Duration) {
        std::thread::sleep(duration);
    }
}

/// Looks up a Process and ends it if the Kill policy allows. A Foreign Process is ended only
/// with `elevate`, through the macOS admin dialog. Blocks for up to the Grace Period plus a
/// second (plus however long the dialog stays open), so call it off the main thread.
pub fn kill_process(pid: u32, grace: Duration, elevate: bool) -> EndOutcome {
    let Ok(raw_pid) = i32::try_from(pid) else {
        return failed(KillError::InvalidPid(pid));
    };
    // SAFETY: getuid(2) cannot fail.
    let current_uid = unsafe { libc::getuid() };
    let own_pid = std::process::id();
    let decision = match target_of(pid) {
        Some(target) => kill_policy::decide(&target, current_uid, own_pid),
        None => {
            let unknown = KillTarget {
                pid,
                name: String::new(),
                uid: None,
            };
            match kill_policy::decide(&unknown, current_uid, own_pid) {
                refuse @ Decision::Refuse { .. } => refuse,
                _ => return failed(KillError::AlreadyEnded),
            }
        }
    };
    let elevator = elevate.then_some(&OsascriptElevator as &dyn Elevator);
    carry_out(decision, raw_pid, grace, &SystemSignals, elevator)
}

/// `elevator` is `None` unless the user chose Kill as admin, so a plain Kill never opens a dialog.
pub fn carry_out(
    decision: Decision,
    pid: i32,
    grace: Duration,
    signals: &impl Signals,
    elevator: Option<&dyn Elevator>,
) -> EndOutcome {
    match decision {
        Decision::Refuse { reason } => EndOutcome::Refused { reason },
        Decision::NeedsElevation => match elevator {
            Some(elevator) => end_with_elevation(pid, grace, signals, elevator),
            None => EndOutcome::Refused {
                reason: NEEDS_ELEVATION.into(),
            },
        },
        Decision::KillDirectly if pid <= 1 => failed(KillError::InvalidPid(pid.unsigned_abs())),
        Decision::KillDirectly => end_directly(pid, grace, signals),
    }
}

fn end_directly(pid: i32, grace: Duration, signals: &impl Signals) -> EndOutcome {
    if let Err(error) = signals.send(pid, Signal::Term) {
        return failed(error);
    }
    if wait_for_exit(pid, grace, signals) {
        return EndOutcome::Ended;
    }
    match signals.send(pid, Signal::Kill) {
        Ok(()) => {}
        Err(KillError::AlreadyEnded) => return EndOutcome::Ended,
        Err(error) => return failed(error),
    }
    if wait_for_exit(pid, AFTER_SIGKILL_WAIT, signals) {
        EndOutcome::EndedAfterSigkill
    } else {
        failed(KillError::StillRunning)
    }
}

fn end_with_elevation(
    pid: i32,
    grace: Duration,
    signals: &impl Signals,
    elevator: &dyn Elevator,
) -> EndOutcome {
    let argv = match u32::try_from(pid)
        .map_err(|_| elevation::InvalidPid(pid.unsigned_abs()))
        .and_then(|pid| elevation::elevation_argv(pid, grace))
    {
        Ok(argv) => argv,
        Err(error) => {
            return EndOutcome::Failed {
                reason: error.to_string(),
            };
        }
    };
    let output = match elevator.run(&argv) {
        Ok(output) => output,
        Err(error) => {
            return EndOutcome::Failed {
                reason: format!("could not open the admin dialog: {error}"),
            };
        }
    };
    let ended = match elevation::read_output(&output) {
        ElevatedRun::Ended => EndOutcome::Ended,
        ElevatedRun::EndedAfterSigkill => EndOutcome::EndedAfterSigkill,
        ElevatedRun::Cancelled => return EndOutcome::Cancelled,
        ElevatedRun::AlreadyEnded => return failed(KillError::AlreadyEnded),
        ElevatedRun::Failed(reason) => return EndOutcome::Failed { reason },
    };
    // Trust the kernel, not the script: confirm the Process is gone, as the direct path does.
    if wait_for_exit(pid, AFTER_SIGKILL_WAIT, signals) {
        ended
    } else {
        failed(KillError::StillRunning)
    }
}

/// Polls every 100 ms; true once the Process is gone, false if it outlives `limit`.
fn wait_for_exit(pid: i32, limit: Duration, signals: &impl Signals) -> bool {
    let mut waited = Duration::ZERO;
    loop {
        if !signals.is_alive(pid) {
            return true;
        }
        if waited >= limit {
            return false;
        }
        signals.sleep(POLL_INTERVAL);
        waited += POLL_INTERVAL;
    }
}

fn failed(error: KillError) -> EndOutcome {
    EndOutcome::Failed {
        reason: error.to_string(),
    }
}

/// Name and owner of a running Process, read from the kernel. `None` when it does not exist
/// or has already ended.
pub fn target_of(pid: u32) -> Option<KillTarget> {
    let raw_pid = i32::try_from(pid).ok()?;
    match short_info(raw_pid) {
        Ok(info) if info.pbsi_status == libc::SZOMB => None,
        // proc_name fails for other users' Processes, so fall back to the 16-byte command name.
        Ok(info) => Some(KillTarget {
            pid,
            name: process_name(raw_pid)
                .or_else(|| c_chars_to_string(&info.pbsi_comm))
                .unwrap_or_default(),
            uid: Some(info.pbsi_uid),
        }),
        Err(libc::ESRCH) => None,
        Err(_) => Some(KillTarget {
            pid,
            name: process_name(raw_pid).unwrap_or_default(),
            uid: None,
        }),
    }
}

/// The short BSD info works for every user's Process, unlike `PROC_PIDTBSDINFO`. Returns errno
/// on failure; `ESRCH` means the Process is gone or a zombie.
fn short_info(pid: i32) -> Result<libc::proc_bsdshortinfo, i32> {
    // SAFETY: proc_bsdshortinfo is plain old data, so all-zero is a valid value.
    let mut info: libc::proc_bsdshortinfo = unsafe { mem::zeroed() };
    let size = mem::size_of::<libc::proc_bsdshortinfo>() as c_int;
    // SAFETY: the buffer is a proc_bsdshortinfo of exactly `size` bytes.
    let written = unsafe {
        libc::proc_pidinfo(
            pid,
            libc::PROC_PIDT_SHORTBSDINFO,
            0,
            (&raw mut info).cast::<c_void>(),
            size,
        )
    };
    if written == size {
        Ok(info)
    } else {
        Err(last_errno())
    }
}

fn process_name(pid: i32) -> Option<String> {
    let mut buffer = [0 as c_char; 256];
    // SAFETY: proc_name writes at most `buffersize` bytes into the buffer.
    let length = unsafe {
        libc::proc_name(
            pid,
            buffer.as_mut_ptr().cast::<c_void>(),
            buffer.len() as u32,
        )
    };
    if length <= 0 {
        return None;
    }
    c_chars_to_string(&buffer)
}

fn c_chars_to_string(chars: &[c_char]) -> Option<String> {
    let bytes: Vec<u8> = chars
        .iter()
        .take_while(|&&c| c != 0)
        .map(|&c| c as u8)
        .collect();
    let text = String::from_utf8_lossy(&bytes).into_owned();
    (!text.is_empty()).then_some(text)
}

fn last_errno() -> i32 {
    std::io::Error::last_os_error().raw_os_error().unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use std::cell::{Cell, RefCell};
    use std::process::Command;

    use super::*;

    const PID: i32 = 4821;

    /// A pretend Process that exits a set number of polls after SIGTERM or SIGKILL.
    struct FakeProcess {
        polls_until_exit_after_term: Option<u32>,
        polls_until_exit_after_kill: Option<u32>,
        term_error: Option<KillError>,
        kill_error: Option<KillError>,
        sent: RefCell<Vec<Signal>>,
        polls_since_signal: Cell<u32>,
        slept: Cell<Duration>,
    }

    impl FakeProcess {
        fn new() -> Self {
            Self {
                polls_until_exit_after_term: Some(0),
                polls_until_exit_after_kill: Some(0),
                term_error: None,
                kill_error: None,
                sent: RefCell::new(Vec::new()),
                polls_since_signal: Cell::new(0),
                slept: Cell::new(Duration::ZERO),
            }
        }
    }

    impl Signals for FakeProcess {
        fn send(&self, _pid: i32, signal: Signal) -> Result<(), KillError> {
            let error = match signal {
                Signal::Term => self.term_error.clone(),
                Signal::Kill => self.kill_error.clone(),
            };
            if let Some(error) = error {
                return Err(error);
            }
            self.sent.borrow_mut().push(signal);
            self.polls_since_signal.set(0);
            Ok(())
        }

        fn is_alive(&self, _pid: i32) -> bool {
            let polls = self.polls_since_signal.get();
            self.polls_since_signal.set(polls + 1);
            let limit = match self.sent.borrow().last() {
                None => return true,
                Some(Signal::Term) => self.polls_until_exit_after_term,
                Some(Signal::Kill) => self.polls_until_exit_after_kill,
            };
            limit.is_none_or(|limit| polls < limit)
        }

        fn sleep(&self, duration: Duration) {
            self.slept.set(self.slept.get() + duration);
        }
    }

    fn kill(fake: &FakeProcess) -> EndOutcome {
        carry_out(Decision::KillDirectly, PID, GRACE_PERIOD, fake, None)
    }

    #[test]
    fn ends_with_sigterm_when_the_process_exits_in_time() {
        let fake = FakeProcess {
            polls_until_exit_after_term: Some(5),
            ..FakeProcess::new()
        };
        assert_eq!(kill(&fake), EndOutcome::Ended);
        assert_eq!(*fake.sent.borrow(), vec![Signal::Term]);
        assert_eq!(fake.slept.get(), Duration::from_millis(500));
    }

    #[test]
    fn escalates_to_sigkill_after_the_grace_period() {
        let fake = FakeProcess {
            polls_until_exit_after_term: None,
            ..FakeProcess::new()
        };
        assert_eq!(kill(&fake), EndOutcome::EndedAfterSigkill);
        assert_eq!(*fake.sent.borrow(), vec![Signal::Term, Signal::Kill]);
        assert_eq!(fake.slept.get(), GRACE_PERIOD);
    }

    #[test]
    fn grace_period_is_a_parameter() {
        let fake = FakeProcess {
            polls_until_exit_after_term: None,
            ..FakeProcess::new()
        };
        let grace = Duration::from_millis(300);
        assert_eq!(
            carry_out(Decision::KillDirectly, PID, grace, &fake, None),
            EndOutcome::EndedAfterSigkill
        );
        assert_eq!(fake.slept.get(), grace);
    }

    #[test]
    fn reports_a_process_that_survives_sigkill() {
        let fake = FakeProcess {
            polls_until_exit_after_term: None,
            polls_until_exit_after_kill: None,
            ..FakeProcess::new()
        };
        assert_eq!(
            kill(&fake),
            EndOutcome::Failed {
                reason: "it is still running after SIGKILL".into()
            }
        );
    }

    #[test]
    fn process_ending_just_before_sigkill_counts_as_ended() {
        let fake = FakeProcess {
            polls_until_exit_after_term: None,
            kill_error: Some(KillError::AlreadyEnded),
            ..FakeProcess::new()
        };
        assert_eq!(kill(&fake), EndOutcome::Ended);
    }

    #[test]
    fn reports_a_process_that_already_ended() {
        let fake = FakeProcess {
            term_error: Some(KillError::AlreadyEnded),
            ..FakeProcess::new()
        };
        assert_eq!(
            kill(&fake),
            EndOutcome::Failed {
                reason: "the Process already ended".into()
            }
        );
    }

    #[test]
    fn reports_permission_denied() {
        let fake = FakeProcess {
            term_error: Some(KillError::PermissionDenied),
            ..FakeProcess::new()
        };
        assert_eq!(
            kill(&fake),
            EndOutcome::Failed {
                reason: "permission denied".into()
            }
        );
    }

    #[test]
    fn refuse_and_needs_elevation_send_no_signal() {
        let fake = FakeProcess::new();
        assert_eq!(
            carry_out(
                Decision::Refuse {
                    reason: "Protected".into()
                },
                PID,
                GRACE_PERIOD,
                &fake,
                None
            ),
            EndOutcome::Refused {
                reason: "Protected".into()
            }
        );
        assert_eq!(
            carry_out(Decision::NeedsElevation, PID, GRACE_PERIOD, &fake, None),
            EndOutcome::Refused {
                reason: NEEDS_ELEVATION.into()
            }
        );
        assert!(fake.sent.borrow().is_empty());
    }

    #[test]
    fn never_signals_a_process_group_or_pid_1() {
        let fake = FakeProcess::new();
        for pid in [-1, 0, 1] {
            assert!(matches!(
                carry_out(Decision::KillDirectly, pid, GRACE_PERIOD, &fake, None),
                EndOutcome::Failed { .. }
            ));
        }
        assert!(fake.sent.borrow().is_empty());
    }

    /// Records every argv it is asked to run and answers with a canned osascript result.
    struct FakeElevator {
        output: std::io::Result<elevation::ScriptOutput>,
        runs: RefCell<Vec<Vec<String>>>,
    }

    impl FakeElevator {
        fn answering(success: bool, stdout: &str, stderr: &str) -> Self {
            Self {
                output: Ok(elevation::ScriptOutput {
                    success,
                    stdout: stdout.into(),
                    stderr: stderr.into(),
                }),
                runs: RefCell::new(Vec::new()),
            }
        }
    }

    impl Elevator for FakeElevator {
        fn run(&self, argv: &[String]) -> std::io::Result<elevation::ScriptOutput> {
            self.runs.borrow_mut().push(argv.to_vec());
            match &self.output {
                Ok(output) => Ok(output.clone()),
                Err(error) => Err(std::io::Error::new(error.kind(), error.to_string())),
            }
        }
    }

    /// A Process the admin script already ended.
    fn gone() -> FakeProcess {
        FakeProcess {
            sent: RefCell::new(vec![Signal::Term]),
            ..FakeProcess::new()
        }
    }

    fn elevate(fake: &FakeProcess, elevator: &FakeElevator) -> EndOutcome {
        carry_out(
            Decision::NeedsElevation,
            PID,
            GRACE_PERIOD,
            fake,
            Some(elevator),
        )
    }

    #[test]
    fn elevation_runs_the_built_argv_once() {
        let elevator = FakeElevator::answering(true, "reaper:ended\n", "");
        assert_eq!(elevate(&gone(), &elevator), EndOutcome::Ended);
        assert_eq!(
            *elevator.runs.borrow(),
            vec![elevation::elevation_argv(PID as u32, GRACE_PERIOD).unwrap()]
        );
    }

    #[test]
    fn elevation_reports_sigkill_from_the_script() {
        let elevator = FakeElevator::answering(true, "reaper:sigkill\n", "");
        assert_eq!(elevate(&gone(), &elevator), EndOutcome::EndedAfterSigkill);
    }

    #[test]
    fn cancelling_the_admin_dialog_reports_cancelled() {
        let elevator =
            FakeElevator::answering(false, "", "0:110: execution error: User canceled. (-128)");
        let fake = FakeProcess::new();
        assert_eq!(elevate(&fake, &elevator), EndOutcome::Cancelled);
        assert!(fake.sent.borrow().is_empty());
    }

    #[test]
    fn elevation_failures_report_failed() {
        let elevator = FakeElevator::answering(false, "", "execution error: boom (1)");
        assert_eq!(
            elevate(&gone(), &elevator),
            EndOutcome::Failed {
                reason: "execution error: boom (1)".into()
            }
        );
        let missing = FakeElevator {
            output: Err(std::io::Error::from(std::io::ErrorKind::NotFound)),
            runs: RefCell::new(Vec::new()),
        };
        assert!(matches!(
            elevate(&gone(), &missing),
            EndOutcome::Failed { reason } if reason.starts_with("could not open the admin dialog")
        ));
    }

    #[test]
    fn elevation_checks_the_process_is_really_gone() {
        let elevator = FakeElevator::answering(true, "reaper:ended\n", "");
        let still_there = FakeProcess::new();
        assert_eq!(
            elevate(&still_there, &elevator),
            EndOutcome::Failed {
                reason: "it is still running after SIGKILL".into()
            }
        );
    }

    #[test]
    fn protected_process_never_reaches_elevation() {
        let elevator = FakeElevator::answering(true, "reaper:ended\n", "");
        let fake = FakeProcess::new();
        let me = 501;
        for target in [
            KillTarget {
                pid: 1,
                name: "launchd".into(),
                uid: Some(0),
            },
            KillTarget {
                pid: 300,
                name: "WindowServer".into(),
                uid: Some(88),
            },
            KillTarget {
                pid: 400,
                name: "loginwindow".into(),
                uid: None,
            },
        ] {
            let decision = kill_policy::decide(&target, me, 4242);
            let outcome = carry_out(
                decision,
                target.pid as i32,
                GRACE_PERIOD,
                &fake,
                Some(&elevator),
            );
            assert!(matches!(outcome, EndOutcome::Refused { .. }));
        }
        assert!(elevator.runs.borrow().is_empty());
        assert!(fake.sent.borrow().is_empty());
    }

    #[test]
    fn foreign_process_without_elevate_opens_no_dialog() {
        let fake = FakeProcess::new();
        assert_eq!(
            carry_out(Decision::NeedsElevation, PID, GRACE_PERIOD, &fake, None),
            EndOutcome::Refused {
                reason: NEEDS_ELEVATION.into()
            }
        );
    }

    #[test]
    fn rejects_pids_that_do_not_fit_kill() {
        assert_eq!(
            kill_process(u32::MAX, GRACE_PERIOD, false),
            EndOutcome::Failed {
                reason: format!("{} is not a valid PID", u32::MAX)
            }
        );
    }

    #[test]
    fn refuses_pid_1_and_itself_for_real() {
        assert!(matches!(
            kill_process(1, GRACE_PERIOD, false),
            EndOutcome::Refused { .. }
        ));
        assert!(matches!(
            kill_process(std::process::id(), GRACE_PERIOD, false),
            EndOutcome::Refused { .. }
        ));
    }

    #[test]
    fn reads_the_owner_of_another_users_process() {
        let launchd = target_of(1).expect("launchd exists");
        assert_eq!(launchd.uid, Some(0));
        assert_eq!(launchd.name, "launchd");
    }

    #[test]
    fn looks_up_its_own_name_and_owner() {
        let target = target_of(std::process::id()).expect("own Process exists");
        // SAFETY: getuid(2) cannot fail.
        assert_eq!(target.uid, Some(unsafe { libc::getuid() }));
        assert!(!target.name.is_empty());
    }

    // These spawn their own throwaway children and end only those.
    #[test]
    fn kills_a_real_child_with_sigterm() {
        let mut child = Command::new("/bin/sleep").arg("60").spawn().unwrap();
        let outcome = kill_process(child.id(), GRACE_PERIOD, false);
        let _ = child.wait();
        assert_eq!(outcome, EndOutcome::Ended);
    }

    #[test]
    fn kills_a_real_child_that_ignores_sigterm_with_sigkill() {
        // An ignored signal stays ignored across exec, so this sleep shrugs off SIGTERM.
        let mut child = Command::new("/bin/sh")
            .args(["-c", "trap '' TERM; exec /bin/sleep 60"])
            .spawn()
            .unwrap();
        std::thread::sleep(Duration::from_millis(200));
        let outcome = kill_process(child.id(), Duration::from_millis(300), false);
        let _ = child.wait();
        assert_eq!(outcome, EndOutcome::EndedAfterSigkill);
    }
}
