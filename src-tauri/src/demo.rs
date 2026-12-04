//! Demo mode: fixed sample Apps, Listening Ports and Processes for screenshots, so no real data
//! from anyone's Mac is published. Turned on only by `REAPER_DEMO=1` at launch. End actions only
//! pretend: no signal, no admin dialog and no AppKit call is ever made.

use std::collections::HashSet;
use std::ffi::OsStr;
use std::sync::{Mutex, PoisonError};
use std::thread;
use std::time::Duration;

use crate::apps::RunningApp;
use crate::kill_policy::{self, KillTarget};
use crate::outcome::EndOutcome;
use crate::ports::{self, ClassifiedPort, ListeningPort};
use crate::processes::{self, ProcessInfo, ProcessSample, SortKey};

pub const ENV_VAR: &str = "REAPER_DEMO";
/// Long enough for the row's progress to show, short enough to keep screenshots quick.
const END_DELAY: Duration = Duration::from_millis(400);
/// The sample user every Own row belongs to, so the Kill policy gives the same answers on any Mac.
const DEMO_UID: u32 = 501;
const DEMO_USER: &str = "demo";
/// No sample row is Reaper itself.
const NO_OWN_PID: u32 = u32::MAX;

/// Read once at startup and kept in managed state; nothing in the UI or settings can change it.
pub struct DemoMode(Option<Demo>);

impl DemoMode {
    pub fn from_env() -> Self {
        Self::new(is_on(std::env::var_os(ENV_VAR).as_deref()))
    }

    pub fn new(on: bool) -> Self {
        Self(on.then(|| Demo::new(END_DELAY)))
    }

    pub fn demo(&self) -> Option<&Demo> {
        self.0.as_ref()
    }

    /// The one gate in front of every end action: in demo mode `live` is never called.
    pub fn end_or(&self, pid: u32, live: impl FnOnce() -> EndOutcome) -> EndOutcome {
        match &self.0 {
            Some(demo) => demo.end(pid),
            None => live(),
        }
    }
}

fn is_on(value: Option<&OsStr>) -> bool {
    value == Some(OsStr::new("1"))
}

/// The sample data plus the rows ended this session, which stay out of later lists.
pub struct Demo {
    ended: Mutex<HashSet<u32>>,
    delay: Duration,
}

/// A sample App and where its real bundle would be, to borrow its icon when this Mac has it.
pub struct DemoApp {
    pub app: RunningApp,
    pub path: &'static str,
}

impl Demo {
    fn new(delay: Duration) -> Self {
        Self {
            ended: Mutex::new(HashSet::new()),
            delay,
        }
    }

    fn is_ended(&self, pid: u32) -> bool {
        self.ended
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .contains(&pid)
    }

    /// Pretends to end `pid`: waits briefly, then reports it ended and drops it from every list.
    /// Blocks for the delay, so call it off the main thread.
    pub fn end(&self, pid: u32) -> EndOutcome {
        thread::sleep(self.delay);
        let Some(row) = PROCESSES.iter().find(|row| row.pid == pid) else {
            return EndOutcome::Refused {
                reason: "it is not in the demo data".into(),
            };
        };
        let decision = kill_policy::decide(&row.target(), DEMO_UID, NO_OWN_PID);
        if let Some(reason) = decision.refuse_reason() {
            return EndOutcome::Refused {
                reason: reason.to_string(),
            };
        }
        let newly = self
            .ended
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .insert(pid);
        if newly {
            EndOutcome::Ended
        } else {
            EndOutcome::Failed {
                reason: "the Process already ended".into(),
            }
        }
    }

    /// Sorted by name like the live list; icons are filled in by the Apps module.
    pub fn apps(&self) -> Vec<DemoApp> {
        APPS.iter()
            .filter(|app| !self.is_ended(app.pid))
            .map(|app| DemoApp {
                app: RunningApp {
                    pid: app.pid as i32,
                    name: app.name.into(),
                    bundle_id: Some(app.bundle_id.into()),
                    icon: None,
                    active: app.active,
                    hidden: app.hidden,
                },
                path: app.path,
            })
            .collect()
    }

    pub fn listening_ports(&self) -> Vec<ClassifiedPort> {
        PORTS
            .iter()
            .filter(|port| !self.is_ended(port.pid))
            .filter_map(|port| {
                let row = PROCESSES.iter().find(|row| row.pid == port.pid)?;
                let listener = ListeningPort {
                    port: port.port,
                    address: port.address.into(),
                    pid: port.pid,
                    process_name: row.name.into(),
                    user: user_name(row.uid),
                    uid: Some(row.uid),
                };
                Some(ports::classify(
                    listener,
                    &row.target(),
                    DEMO_UID,
                    NO_OWN_PID,
                ))
            })
            .collect()
    }

    pub fn processes(&self, sort: SortKey, limit: usize) -> Vec<ProcessInfo> {
        let mut samples: Vec<ProcessSample> = PROCESSES
            .iter()
            .filter(|row| !self.is_ended(row.pid))
            .map(|row| ProcessSample {
                pid: row.pid,
                name: row.name.into(),
                uid: Some(row.uid),
                cpu: row.cpu,
                memory: row.memory_mb * 1024 * 1024,
            })
            .collect();
        processes::sort_and_limit(&mut samples, sort, limit);
        samples
            .into_iter()
            .map(|sample| {
                let target = KillTarget::new(sample.pid, sample.name.clone(), sample.uid);
                let user = sample.uid.and_then(user_name);
                processes::classify(sample, &target, user, DEMO_UID, NO_OWN_PID)
            })
            .collect()
    }
}

fn user_name(uid: u32) -> Option<String> {
    let name = match uid {
        0 => "root",
        88 => "_windowserver",
        DEMO_UID => DEMO_USER,
        _ => return None,
    };
    Some(name.into())
}

struct AppRow {
    pid: u32,
    name: &'static str,
    bundle_id: &'static str,
    path: &'static str,
    active: bool,
    hidden: bool,
}

struct PortRow {
    port: u16,
    address: &'static str,
    pid: u32,
}

struct ProcessRow {
    pid: u32,
    name: &'static str,
    uid: u32,
    cpu: f32,
    memory_mb: u64,
}

impl ProcessRow {
    fn target(&self) -> KillTarget {
        KillTarget::new(self.pid, self.name, Some(self.uid))
    }
}

const APPS: [AppRow; 6] = [
    app(
        1450,
        "Figma",
        "com.figma.Desktop",
        "/Applications/Figma.app",
        false,
        false,
    ),
    app(
        1088,
        "Music",
        "com.apple.Music",
        "/System/Applications/Music.app",
        false,
        true,
    ),
    app(
        734,
        "Notes",
        "com.apple.Notes",
        "/System/Applications/Notes.app",
        false,
        false,
    ),
    app(
        612,
        "Safari",
        "com.apple.Safari",
        "/Applications/Safari.app",
        false,
        false,
    ),
    app(
        1377,
        "Slack",
        "com.tinyspeck.slackmacgap",
        "/Applications/Slack.app",
        false,
        true,
    ),
    app(
        1203,
        "Xcode",
        "com.apple.dt.Xcode",
        "/Applications/Xcode.app",
        true,
        false,
    ),
];

const fn app(
    pid: u32,
    name: &'static str,
    bundle_id: &'static str,
    path: &'static str,
    active: bool,
    hidden: bool,
) -> AppRow {
    AppRow {
        pid,
        name,
        bundle_id,
        path,
        active,
        hidden,
    }
}

const PORTS: [PortRow; 5] = [
    PortRow {
        port: 22,
        address: "*",
        pid: 1,
    },
    PortRow {
        port: 3000,
        address: "127.0.0.1",
        pid: 4821,
    },
    PortRow {
        port: 5173,
        address: "::1",
        pid: 4907,
    },
    PortRow {
        port: 5432,
        address: "127.0.0.1",
        pid: 902,
    },
    PortRow {
        port: 8021,
        address: "127.0.0.1",
        pid: 455,
    },
];

/// Every pid in `APPS` and `PORTS` is here too, so ending a row ends it on every tab.
const PROCESSES: [ProcessRow; 15] = [
    process(0, "kernel_task", 0, 4.1, 412),
    process(1, "launchd", 0, 0.0, 12),
    process(157, "WindowServer", 88, 9.8, 690),
    process(322, "mds_stores", 0, 1.6, 96),
    process(455, "ftp-proxy", 0, 0.0, 3),
    process(612, "Safari", DEMO_UID, 6.2, 820),
    process(734, "Notes", DEMO_UID, 0.3, 210),
    process(902, "postgres", DEMO_UID, 0.4, 48),
    process(1088, "Music", DEMO_UID, 0.8, 260),
    process(1203, "Xcode", DEMO_UID, 14.7, 2150),
    process(1377, "Slack", DEMO_UID, 3.1, 540),
    process(1450, "Figma", DEMO_UID, 22.4, 1320),
    process(4821, "node", DEMO_UID, 1.9, 180),
    process(4907, "node", DEMO_UID, 38.5, 410),
    process(5013, "zsh", DEMO_UID, 0.0, 4),
];

const fn process(pid: u32, name: &'static str, uid: u32, cpu: f32, memory_mb: u64) -> ProcessRow {
    ProcessRow {
        pid,
        name,
        uid,
        cpu,
        memory_mb,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::elevation::{Elevator, ScriptOutput};
    use crate::kill_policy::{Access, Decision};
    use crate::killer::{self, KillError, Signal, Signals};

    /// Any system call reached from a demo end action fails the test.
    struct PanickingSignals;

    impl Signals for PanickingSignals {
        fn send(&self, pid: i32, signal: Signal) -> Result<(), KillError> {
            panic!("demo mode sent {signal:?} to {pid}");
        }
        fn is_alive(&self, pid: i32) -> bool {
            panic!("demo mode checked {pid}");
        }
        fn started(&self, pid: i32) -> Option<u64> {
            panic!("demo mode read the start time of {pid}");
        }
        fn sleep(&self, _: Duration) {
            panic!("demo mode waited on the killer");
        }
    }

    struct PanickingElevator;

    impl Elevator for PanickingElevator {
        fn run(&self, argv: &[String]) -> std::io::Result<ScriptOutput> {
            panic!("demo mode opened the admin dialog: {argv:?}");
        }
    }

    fn demo_mode() -> DemoMode {
        DemoMode(Some(Demo::new(Duration::ZERO)))
    }

    fn live_kill(pid: u32, decision: Decision) -> EndOutcome {
        let target = KillTarget::new(pid, "node", Some(DEMO_UID));
        killer::carry_out(
            decision,
            &target,
            killer::GRACE_PERIOD,
            &PanickingSignals,
            Some(&PanickingElevator),
        )
    }

    #[test]
    fn only_reaper_demo_1_turns_it_on() {
        assert!(is_on(Some(OsStr::new("1"))));
        assert!(!is_on(None));
        assert!(!is_on(Some(OsStr::new("0"))));
        assert!(!is_on(Some(OsStr::new(""))));
        assert!(!is_on(Some(OsStr::new("true"))));
    }

    #[test]
    fn off_runs_the_live_action() {
        let mode = DemoMode::new(false);
        assert!(mode.demo().is_none());
        assert_eq!(
            mode.end_or(4821, || EndOutcome::Cancelled),
            EndOutcome::Cancelled
        );
    }

    #[test]
    fn kill_never_reaches_the_killer() {
        let mode = demo_mode();
        let outcome = mode.end_or(4821, || live_kill(4821, Decision::KillDirectly));
        assert_eq!(outcome, EndOutcome::Ended);
    }

    #[test]
    fn kill_as_admin_never_reaches_elevation() {
        let mode = demo_mode();
        let outcome = mode.end_or(455, || live_kill(455, Decision::NeedsElevation));
        assert_eq!(outcome, EndOutcome::Ended);
    }

    #[test]
    fn quit_never_reaches_appkit() {
        let mode = demo_mode();
        let outcome = mode.end_or(612, || panic!("demo mode asked AppKit to Quit"));
        assert_eq!(outcome, EndOutcome::Ended);
    }

    #[test]
    fn the_injected_fakes_do_panic() {
        // Guards the tests above: if the fakes stopped panicking they would prove nothing.
        let reached = std::panic::catch_unwind(|| live_kill(4821, Decision::KillDirectly));
        assert!(reached.is_err());
        let reached = std::panic::catch_unwind(|| live_kill(455, Decision::NeedsElevation));
        assert!(reached.is_err());
    }

    #[test]
    fn end_waits_before_answering() {
        let demo = Demo::new(Duration::from_millis(50));
        let started = std::time::Instant::now();
        assert_eq!(demo.end(4821), EndOutcome::Ended);
        assert!(started.elapsed() >= Duration::from_millis(50));
    }

    #[test]
    fn an_ended_row_leaves_every_list() {
        let demo = Demo::new(Duration::ZERO);
        assert_eq!(demo.end(4821), EndOutcome::Ended);
        assert_eq!(demo.end(1203), EndOutcome::Ended);
        assert!(demo.listening_ports().iter().all(|p| p.port.pid != 4821));
        assert!(demo.apps().iter().all(|a| a.app.pid != 1203));
        let pids: Vec<u32> = demo
            .processes(SortKey::Name, 100)
            .iter()
            .map(|p| p.pid)
            .collect();
        assert!(!pids.contains(&4821) && !pids.contains(&1203));
        assert!(matches!(demo.end(4821), EndOutcome::Failed { .. }));
    }

    #[test]
    fn refuses_protected_and_unknown_rows() {
        let demo = Demo::new(Duration::ZERO);
        for pid in [0, 1, 157] {
            assert!(matches!(demo.end(pid), EndOutcome::Refused { .. }), "{pid}");
        }
        assert!(matches!(demo.end(99_999), EndOutcome::Refused { .. }));
        assert_eq!(demo.processes(SortKey::Name, 100).len(), PROCESSES.len());
    }

    #[test]
    fn fixtures_are_stable() {
        let demo = Demo::new(Duration::ZERO);
        let names: Vec<String> = demo.apps().into_iter().map(|a| a.app.name).collect();
        assert_eq!(
            names,
            ["Figma", "Music", "Notes", "Safari", "Slack", "Xcode"]
        );
        assert_eq!(demo.listening_ports(), demo.listening_ports());
        assert_eq!(
            demo.processes(SortKey::Cpu, 100),
            demo.processes(SortKey::Cpu, 100)
        );
        let apps = demo.apps();
        assert_eq!(apps.iter().filter(|a| a.app.active).count(), 1);
        assert!(apps.iter().any(|a| a.app.hidden));
    }

    #[test]
    fn ports_cover_every_access_kind() {
        let ports = Demo::new(Duration::ZERO).listening_ports();
        let summary: Vec<(u16, &str, Access)> = ports
            .iter()
            .map(|p| (p.port.port, p.port.process_name.as_str(), p.access))
            .collect();
        assert_eq!(
            summary,
            [
                (22, "launchd", Access::Protected),
                (3000, "node", Access::Own),
                (5173, "node", Access::Own),
                (5432, "postgres", Access::Own),
                (8021, "ftp-proxy", Access::Foreign),
            ]
        );
    }

    #[test]
    fn processes_cover_every_access_kind_and_sort() {
        let demo = Demo::new(Duration::ZERO);
        let processes = demo.processes(SortKey::Cpu, 100);
        for access in [Access::Own, Access::Foreign, Access::Protected] {
            assert!(processes.iter().any(|p| p.access == access), "{access:?}");
        }
        assert_eq!(processes[0].pid, 4907);
        assert_eq!(demo.processes(SortKey::Memory, 1)[0].name, "Xcode");
        assert_eq!(demo.processes(SortKey::Name, 3).len(), 3);
    }

    #[test]
    fn every_listed_pid_is_a_process() {
        let pids: HashSet<u32> = PROCESSES.iter().map(|p| p.pid).collect();
        assert_eq!(pids.len(), PROCESSES.len());
        assert!(APPS.iter().all(|a| pids.contains(&a.pid)));
        assert!(PORTS.iter().all(|p| pids.contains(&p.pid)));
    }
}
