use std::cmp::Ordering;
use std::collections::HashMap;
use std::ffi::{CStr, c_char};
use std::sync::{Arc, Mutex, PoisonError};
use std::{mem, ptr, thread};

use serde::{Deserialize, Serialize};
use sysinfo::{
    MINIMUM_CPU_UPDATE_INTERVAL, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind,
};

use crate::kill_policy::{self, Access, KillTarget};
use crate::killer;

/// The most rows one call returns, whatever the UI asks for.
pub const MAX_LIMIT: usize = 1000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SortKey {
    Cpu,
    Memory,
    Name,
}

/// One Process as sampled, before the Kill policy classifies it.
#[derive(Debug, Clone, PartialEq)]
pub struct ProcessSample {
    pub pid: u32,
    pub name: String,
    pub uid: Option<u32>,
    /// Percent of one core, so a busy multi-threaded Process can pass 100.
    pub cpu: f32,
    /// Resident memory in bytes.
    pub memory: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessInfo {
    pub pid: u32,
    pub name: String,
    pub user: Option<String>,
    pub uid: Option<u32>,
    pub cpu: f32,
    pub memory: u64,
    pub access: Access,
    pub protected_reason: Option<String>,
}

/// Kept in managed state so each refresh reuses what sysinfo already read about a Process.
#[derive(Clone)]
pub struct ProcessSampler(Arc<Mutex<System>>);

impl Default for ProcessSampler {
    fn default() -> Self {
        Self(Arc::new(Mutex::new(System::new())))
    }
}

impl ProcessSampler {
    /// Blocks for about `MINIMUM_CPU_UPDATE_INTERVAL`: CPU use is the change between two refreshes.
    pub fn list(&self, sort: SortKey, limit: usize) -> Vec<ProcessInfo> {
        let mut samples = self.sample();
        sort_and_limit(&mut samples, sort, limit);
        // SAFETY: getuid(2) cannot fail.
        let current_uid = unsafe { libc::getuid() };
        let own_pid = std::process::id();
        let mut users = HashMap::new();
        samples
            .into_iter()
            .map(|sample| {
                // The kernel's answer wins; sysinfo's fields cover a Process that ended in between.
                let target = killer::target_of(sample.pid).unwrap_or_else(|| KillTarget {
                    pid: sample.pid,
                    name: sample.name.clone(),
                    uid: sample.uid,
                });
                let user = target
                    .uid
                    .and_then(|uid| users.entry(uid).or_insert_with(|| user_name(uid)).clone());
                classify(sample, &target, user, current_uid, own_pid)
            })
            .collect()
    }

    fn sample(&self) -> Vec<ProcessSample> {
        let refresh = ProcessRefreshKind::nothing()
            .with_cpu()
            .with_memory()
            .with_user(UpdateKind::OnlyIfNotSet);
        // A panic while sampling leaves the System readable, so a poisoned lock is still usable.
        let mut system = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        system.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh);
        thread::sleep(MINIMUM_CPU_UPDATE_INTERVAL);
        system.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh);
        system
            .processes()
            .values()
            .map(|process| ProcessSample {
                pid: process.pid().as_u32(),
                name: process.name().to_string_lossy().into_owned(),
                uid: process.user_id().map(|uid| **uid),
                cpu: process.cpu_usage(),
                memory: process.memory(),
            })
            .collect()
    }
}

pub fn classify(
    sample: ProcessSample,
    target: &KillTarget,
    user: Option<String>,
    current_uid: u32,
    own_pid: u32,
) -> ProcessInfo {
    let decision = kill_policy::decide(target, current_uid, own_pid);
    ProcessInfo {
        pid: sample.pid,
        name: sample.name,
        user,
        uid: target.uid,
        cpu: sample.cpu,
        memory: sample.memory,
        access: decision.access(),
        protected_reason: decision.refuse_reason().map(str::to_string),
    }
}

/// Sorts busiest first for CPU and memory, A to Z for name, ties by PID, then keeps the first
/// `limit` (at most `MAX_LIMIT`).
pub fn sort_and_limit(samples: &mut Vec<ProcessSample>, sort: SortKey, limit: usize) {
    samples.sort_by(|a, b| {
        let by_key = match sort {
            SortKey::Cpu => b.cpu.total_cmp(&a.cpu),
            SortKey::Memory => b.memory.cmp(&a.memory),
            SortKey::Name => compare_names(&a.name, &b.name),
        };
        by_key.then(a.pid.cmp(&b.pid))
    });
    samples.truncate(limit.min(MAX_LIMIT));
}

fn compare_names(a: &str, b: &str) -> Ordering {
    a.to_lowercase()
        .cmp(&b.to_lowercase())
        .then_with(|| a.cmp(b))
}

/// The login name for `uid`, or `None` when the user database has no entry.
fn user_name(uid: u32) -> Option<String> {
    // SAFETY: passwd is plain old data, so all-zero is a valid value.
    let mut entry: libc::passwd = unsafe { mem::zeroed() };
    let mut result: *mut libc::passwd = ptr::null_mut();
    let mut buffer = vec![0 as c_char; 4096];
    // SAFETY: entry, buffer and result outlive the call, and buffer's length is passed with it.
    let status = unsafe {
        libc::getpwuid_r(
            uid,
            &raw mut entry,
            buffer.as_mut_ptr(),
            buffer.len(),
            &raw mut result,
        )
    };
    if status != 0 || result.is_null() || entry.pw_name.is_null() {
        return None;
    }
    // SAFETY: on success pw_name points to a NUL-terminated string inside `buffer`.
    let name = unsafe { CStr::from_ptr(entry.pw_name) };
    Some(name.to_string_lossy().into_owned()).filter(|name| !name.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(pid: u32, name: &str, cpu: f32, memory: u64) -> ProcessSample {
        ProcessSample {
            pid,
            name: name.into(),
            uid: Some(501),
            cpu,
            memory,
        }
    }

    fn pids(samples: &[ProcessSample]) -> Vec<u32> {
        samples.iter().map(|s| s.pid).collect()
    }

    fn fixture() -> Vec<ProcessSample> {
        vec![
            sample(30, "node", 12.5, 300),
            sample(10, "Safari", 80.0, 900),
            sample(20, "bash", 0.0, 100),
            sample(40, "zsh", 12.5, 900),
        ]
    }

    #[test]
    fn sorts_by_cpu_busiest_first_ties_by_pid() {
        let mut samples = fixture();
        sort_and_limit(&mut samples, SortKey::Cpu, 10);
        assert_eq!(pids(&samples), vec![10, 30, 40, 20]);
    }

    #[test]
    fn sorts_by_memory_largest_first_ties_by_pid() {
        let mut samples = fixture();
        sort_and_limit(&mut samples, SortKey::Memory, 10);
        assert_eq!(pids(&samples), vec![10, 40, 30, 20]);
    }

    #[test]
    fn sorts_by_name_ignoring_case_ties_by_pid() {
        let mut samples = fixture();
        samples.push(sample(5, "node", 0.0, 0));
        sort_and_limit(&mut samples, SortKey::Name, 10);
        assert_eq!(pids(&samples), vec![20, 5, 30, 10, 40]);
    }

    #[test]
    fn keeps_only_the_top_rows() {
        let mut samples = fixture();
        sort_and_limit(&mut samples, SortKey::Cpu, 2);
        assert_eq!(pids(&samples), vec![10, 30]);
    }

    #[test]
    fn caps_the_limit() {
        let mut samples: Vec<_> = (0..MAX_LIMIT as u32 + 5)
            .map(|pid| sample(pid, "x", 0.0, 0))
            .collect();
        sort_and_limit(&mut samples, SortKey::Name, usize::MAX);
        assert_eq!(samples.len(), MAX_LIMIT);
    }

    #[test]
    fn classifies_with_the_kill_policy() {
        let own = classify(
            sample(4821, "node", 1.0, 1),
            &KillTarget {
                pid: 4821,
                name: "node".into(),
                uid: Some(501),
            },
            Some("me".into()),
            501,
            4242,
        );
        assert_eq!(own.access, Access::Own);
        assert_eq!(own.protected_reason, None);

        let launchd = classify(
            sample(1, "launchd", 0.0, 1),
            &KillTarget {
                pid: 1,
                name: "launchd".into(),
                uid: Some(0),
            },
            Some("root".into()),
            501,
            4242,
        );
        assert_eq!(launchd.access, Access::Protected);
        assert!(launchd.protected_reason.is_some());
    }

    #[test]
    fn samples_this_process() {
        let samples = ProcessSampler::default().sample();
        let me = samples
            .iter()
            .find(|s| s.pid == std::process::id())
            .expect("own pid sampled");
        // SAFETY: getuid(2) cannot fail.
        assert_eq!(me.uid, Some(unsafe { libc::getuid() }));
        assert!(me.memory > 0);
    }

    #[test]
    fn resolves_root_login_name() {
        assert_eq!(user_name(0).as_deref(), Some("root"));
    }

    #[test]
    fn serializes_sort_key_in_camel_case() {
        let key: SortKey = serde_json::from_str("\"memory\"").unwrap();
        assert_eq!(key, SortKey::Memory);
    }
}
