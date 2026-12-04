use serde::Serialize;

/// Names Reaper never ends, from the Protected Process list in docs/ARCHITECTURE.md.
/// Changing this list needs an ADR.
pub const PROTECTED_NAMES: [&str; 4] = ["launchd", "kernel_task", "WindowServer", "loginwindow"];

/// The Process a Kill is aimed at, as looked up in Rust (never as reported by the UI).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct KillTarget {
    pub pid: u32,
    pub name: String,
    /// `None` when the owner could not be read; treated as Foreign.
    pub uid: Option<u32>,
    pub parent_pid: Option<u32>,
    /// The Process macOS holds responsible for it. XPC helpers such as Reaper's own WebKit
    /// Processes are started by launchd, so only this links them back to Reaper.
    pub responsible_pid: Option<u32>,
    /// Start time in microseconds since the epoch, to tell a reused PID apart. Only readable
    /// for Own Processes.
    pub started: Option<u64>,
}

impl KillTarget {
    /// A Target whose parent, responsible Process and start time are not known.
    pub fn new(pid: u32, name: impl Into<String>, uid: Option<u32>) -> Self {
        Self {
            pid,
            name: name.into(),
            uid,
            parent_pid: None,
            responsible_pid: None,
            started: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Decision {
    Refuse { reason: String },
    KillDirectly,
    NeedsElevation,
}

/// How a row may be ended, so the UI shows the right action without deciding itself.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Access {
    Own,
    Foreign,
    Protected,
}

impl Decision {
    pub fn access(&self) -> Access {
        match self {
            Decision::Refuse { .. } => Access::Protected,
            Decision::KillDirectly => Access::Own,
            Decision::NeedsElevation => Access::Foreign,
        }
    }

    pub fn refuse_reason(&self) -> Option<&str> {
        match self {
            Decision::Refuse { reason } => Some(reason),
            _ => None,
        }
    }
}

pub fn decide(target: &KillTarget, current_uid: u32, own_pid: u32) -> Decision {
    if let Some(reason) = protected_reason(target, own_pid) {
        return Decision::Refuse { reason };
    }
    match target.uid {
        Some(uid) if uid == current_uid => Decision::KillDirectly,
        _ => Decision::NeedsElevation,
    }
}

fn protected_reason(target: &KillTarget, own_pid: u32) -> Option<String> {
    match target.pid {
        0 => return Some("PID 0 is the kernel, a Protected Process".into()),
        1 => return Some("PID 1 is launchd, a Protected Process".into()),
        pid if pid == own_pid => return Some("Reaper does not end itself".into()),
        _ => {}
    }
    if target.parent_pid == Some(own_pid) || target.responsible_pid == Some(own_pid) {
        return Some("it is part of Reaper, which does not end itself".into());
    }
    PROTECTED_NAMES
        .contains(&target.name.as_str())
        .then(|| format!("{} is a Protected Process macOS needs to run", target.name))
}

#[cfg(test)]
mod tests {
    use super::*;

    const ME: u32 = 501;
    const REAPER: u32 = 4242;

    fn target(pid: u32, name: &str, uid: Option<u32>) -> KillTarget {
        KillTarget {
            parent_pid: Some(1),
            responsible_pid: Some(pid),
            ..KillTarget::new(pid, name, uid)
        }
    }

    fn is_refused(decision: &Decision) -> bool {
        matches!(decision, Decision::Refuse { .. })
    }

    #[test]
    fn refuses_pid_0_and_pid_1() {
        assert!(is_refused(&decide(
            &target(0, "kernel_task", Some(0)),
            ME,
            REAPER
        )));
        assert!(is_refused(&decide(
            &target(1, "launchd", Some(0)),
            ME,
            REAPER
        )));
        // Even if the name were unexpected, the PID alone protects them.
        assert!(is_refused(&decide(&target(0, "x", Some(ME)), ME, REAPER)));
        assert!(is_refused(&decide(&target(1, "x", Some(ME)), ME, REAPER)));
    }

    #[test]
    fn refuses_own_pid() {
        let decision = decide(&target(REAPER, "reaper", Some(ME)), ME, REAPER);
        assert_eq!(
            decision,
            Decision::Refuse {
                reason: "Reaper does not end itself".into()
            }
        );
    }

    #[test]
    fn refuses_reapers_own_helpers_and_children() {
        let webkit = KillTarget {
            responsible_pid: Some(REAPER),
            ..target(900, "com.apple.WebKit.WebContent", Some(ME))
        };
        let child = KillTarget {
            parent_pid: Some(REAPER),
            ..target(901, "sh", Some(ME))
        };
        for helper in [webkit, child] {
            assert_eq!(
                decide(&helper, ME, REAPER),
                Decision::Refuse {
                    reason: "it is part of Reaper, which does not end itself".into()
                }
            );
        }
        // Another App's WebKit helper is an ordinary Own Process.
        let other = KillTarget {
            responsible_pid: Some(828),
            ..target(902, "com.apple.WebKit.WebContent", Some(ME))
        };
        assert_eq!(decide(&other, ME, REAPER), Decision::KillDirectly);
    }

    #[test]
    fn refuses_every_protected_name_whoever_owns_it() {
        for name in ["launchd", "kernel_task", "WindowServer", "loginwindow"] {
            for uid in [Some(0), Some(ME), None] {
                let decision = decide(&target(300, name, uid), ME, REAPER);
                assert!(is_refused(&decision), "{name} with uid {uid:?}");
                assert!(decision.refuse_reason().is_some_and(|r| r.contains(name)));
            }
        }
    }

    #[test]
    fn protected_names_match_exactly() {
        assert_eq!(
            decide(&target(300, "launchd_helper", Some(ME)), ME, REAPER),
            Decision::KillDirectly
        );
        assert_eq!(
            decide(&target(300, "windowserver", Some(ME)), ME, REAPER),
            Decision::KillDirectly
        );
    }

    #[test]
    fn kills_own_process_directly() {
        assert_eq!(
            decide(&target(4821, "node", Some(ME)), ME, REAPER),
            Decision::KillDirectly
        );
    }

    #[test]
    fn foreign_process_needs_elevation() {
        assert_eq!(
            decide(&target(88, "postgres", Some(0)), ME, REAPER),
            Decision::NeedsElevation
        );
        assert_eq!(
            decide(&target(88, "postgres", Some(502)), ME, REAPER),
            Decision::NeedsElevation
        );
    }

    #[test]
    fn unknown_owner_is_foreign() {
        assert_eq!(
            decide(&target(88, "mystery", None), ME, REAPER),
            Decision::NeedsElevation
        );
    }

    #[test]
    fn access_follows_decision() {
        assert_eq!(Decision::KillDirectly.access(), Access::Own);
        assert_eq!(Decision::NeedsElevation.access(), Access::Foreign);
        assert_eq!(
            Decision::Refuse { reason: "r".into() }.access(),
            Access::Protected
        );
    }
}
