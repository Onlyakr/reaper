use std::collections::HashSet;
use std::process::Command;

use serde::Serialize;

use crate::kill_policy::{self, Access, KillTarget};
use crate::killer;

const LSOF: &str = "/usr/sbin/lsof";
const LSOF_ARGS: [&str; 5] = ["-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pcnLu"];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListeningPort {
    pub port: u16,
    pub address: String,
    pub pid: u32,
    pub process_name: String,
    pub user: Option<String>,
    pub uid: Option<u32>,
}

/// A Listening Port with how its Process may be ended, decided in Rust by the Kill policy.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassifiedPort {
    #[serde(flatten)]
    pub port: ListeningPort,
    pub access: Access,
    pub protected_reason: Option<String>,
}

#[derive(Debug, thiserror::Error)]
pub enum PortsError {
    #[error("could not run lsof: {0}")]
    Spawn(#[from] std::io::Error),
    #[error("lsof failed: {0}")]
    Lsof(String),
}

pub fn list_listening_ports() -> Result<Vec<ClassifiedPort>, PortsError> {
    let output = Command::new(LSOF).args(LSOF_ARGS).output()?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    // lsof exits 1 when nothing matches, so exit 1 with no output is an empty list, not an error.
    let nothing_matched = output.status.code() == Some(1) && stdout.trim().is_empty();
    if !output.status.success() && !nothing_matched {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(PortsError::Lsof(stderr));
    }
    let mut ports = parse_lsof(&stdout);
    ports.sort_by(|a, b| a.port.cmp(&b.port).then(a.pid.cmp(&b.pid)));
    // SAFETY: getuid(2) cannot fail.
    let current_uid = unsafe { libc::getuid() };
    let own_pid = std::process::id();
    Ok(ports
        .into_iter()
        .map(|port| {
            // The kernel's answer wins; lsof's fields cover a Process that ended in between.
            let target = killer::target_of(port.pid).unwrap_or_else(|| KillTarget {
                pid: port.pid,
                name: port.process_name.clone(),
                uid: port.uid,
            });
            classify(port, &target, current_uid, own_pid)
        })
        .collect())
}

pub fn classify(
    port: ListeningPort,
    target: &KillTarget,
    current_uid: u32,
    own_pid: u32,
) -> ClassifiedPort {
    let decision = kill_policy::decide(target, current_uid, own_pid);
    ClassifiedPort {
        port,
        access: decision.access(),
        protected_reason: decision.refuse_reason().map(str::to_string),
    }
}

#[derive(Default)]
struct ProcessFields {
    pid: u32,
    name: String,
    user: Option<String>,
    uid: Option<u32>,
}

/// Parses `lsof -F pcnLu` output: a `p` line starts a Process, `c`/`L`/`u` describe it,
/// and each `n` line is one listening socket. Lines that do not fit are skipped.
pub fn parse_lsof(output: &str) -> Vec<ListeningPort> {
    let mut ports = Vec::new();
    let mut seen = HashSet::new();
    let mut current: Option<ProcessFields> = None;

    for line in output.lines() {
        let mut chars = line.chars();
        let Some(tag) = chars.next() else { continue };
        let value = chars.as_str();
        match tag {
            'p' => {
                current = value.parse().ok().map(|pid| ProcessFields {
                    pid,
                    ..ProcessFields::default()
                });
            }
            'c' => {
                if let Some(process) = current.as_mut() {
                    process.name = value.to_string();
                }
            }
            'L' => {
                if let Some(process) = current.as_mut() {
                    process.user = Some(value.to_string()).filter(|user| !user.is_empty());
                }
            }
            'u' => {
                if let Some(process) = current.as_mut() {
                    process.uid = value.parse().ok();
                }
            }
            'n' => {
                let Some(process) = current.as_ref() else {
                    continue;
                };
                let Some((address, port)) = split_address(value) else {
                    continue;
                };
                if !seen.insert((process.pid, address.clone(), port)) {
                    continue;
                }
                ports.push(ListeningPort {
                    port,
                    address,
                    pid: process.pid,
                    process_name: process.name.clone(),
                    user: process.user.clone(),
                    uid: process.uid,
                });
            }
            _ => {}
        }
    }
    ports
}

fn split_address(name: &str) -> Option<(String, u16)> {
    let (host, port) = name.rsplit_once(':')?;
    let port = port.parse().ok()?;
    let host = host
        .strip_prefix('[')
        .and_then(|h| h.strip_suffix(']'))
        .unwrap_or(host);
    if host.is_empty() {
        return None;
    }
    Some((host.to_string(), port))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn port(port: u16, address: &str, pid: u32, name: &str) -> ListeningPort {
        ListeningPort {
            port,
            address: address.to_string(),
            pid,
            process_name: name.to_string(),
            user: Some("me".to_string()),
            uid: Some(501),
        }
    }

    #[test]
    fn parses_ipv4_listener() {
        let output = "p4821\ncnode\nu501\nLme\nf23\nn127.0.0.1:3000\n";
        assert_eq!(
            parse_lsof(output),
            vec![port(3000, "127.0.0.1", 4821, "node")]
        );
    }

    #[test]
    fn parses_ipv6_and_wildcard_listeners() {
        let output = "p77\ncvite\nu501\nLme\nf1\nn[::1]:5173\nf2\nn*:3000\n";
        assert_eq!(
            parse_lsof(output),
            vec![port(5173, "::1", 77, "vite"), port(3000, "*", 77, "vite")]
        );
    }

    #[test]
    fn parses_several_processes_with_several_ports() {
        let output =
            "p1\nca\nu501\nLme\nf1\nn*:80\nf2\nn*:443\np2\ncb\nu0\nLroot\nf3\nn127.0.0.1:22\n";
        let ports = parse_lsof(output);
        assert_eq!(ports.len(), 3);
        assert_eq!(ports[0], port(80, "*", 1, "a"));
        assert_eq!(ports[1], port(443, "*", 1, "a"));
        assert_eq!(
            ports[2],
            ListeningPort {
                port: 22,
                address: "127.0.0.1".to_string(),
                pid: 2,
                process_name: "b".to_string(),
                user: Some("root".to_string()),
                uid: Some(0),
            }
        );
    }

    #[test]
    fn dedupes_identical_listeners() {
        let output = "p9\ncrapportd\nu501\nLme\nf10\nn*:7000\nf11\nn*:7000\n";
        assert_eq!(parse_lsof(output), vec![port(7000, "*", 9, "rapportd")]);
    }

    #[test]
    fn empty_output_gives_no_ports() {
        assert!(parse_lsof("").is_empty());
    }

    #[test]
    fn skips_malformed_lines() {
        let output = "n*:1\npabc\ncghost\nn*:2\n\np5\ncok\nu501\nLme\nnnoport\nn*:notanumber\nn*:99999\nn:80\nzjunk\nn*:8080\n";
        assert_eq!(parse_lsof(output), vec![port(8080, "*", 5, "ok")]);
    }

    #[test]
    fn classified_port_serializes_flat_for_the_ui() {
        let listener = port(3000, "127.0.0.1", 4821, "node");
        let target = KillTarget {
            pid: 4821,
            name: "node".into(),
            uid: Some(501),
        };
        let json = serde_json::to_value(classify(listener, &target, 501, 1)).unwrap();
        assert_eq!(json["port"], 3000);
        assert_eq!(json["processName"], "node");
        assert_eq!(json["access"], "own");
        assert_eq!(json["protectedReason"], serde_json::Value::Null);
    }

    #[test]
    fn classifies_foreign_and_protected_ports() {
        let foreign = KillTarget {
            pid: 88,
            name: "postgres".into(),
            uid: Some(0),
        };
        let classified = classify(port(5432, "*", 88, "postgres"), &foreign, 501, 1);
        assert_eq!(classified.access, Access::Foreign);

        let protected = KillTarget {
            pid: 300,
            name: "launchd".into(),
            uid: Some(501),
        };
        let classified = classify(port(7000, "*", 300, "launchd"), &protected, 501, 1);
        assert_eq!(classified.access, Access::Protected);
        assert!(classified.protected_reason.is_some());
    }

    #[test]
    fn missing_user_fields_stay_empty() {
        let output = "p5\ncok\nn*:8080\n";
        let ports = parse_lsof(output);
        assert_eq!(ports[0].user, None);
        assert_eq!(ports[0].uid, None);
    }
}
