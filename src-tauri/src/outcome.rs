use serde::Serialize;

/// The result of every end action (Quit, Force Quit, Kill), mirrored by `EndOutcome` in
/// `src/lib/commands.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum EndOutcome {
    Ended,
    EndedAfterSigkill,
    Refused { reason: String },
    Cancelled,
    Failed { reason: String },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_as_tagged_union() {
        let json = serde_json::to_value(EndOutcome::Refused {
            reason: "Protected Process".into(),
        })
        .unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "kind": "refused", "reason": "Protected Process" })
        );
        assert_eq!(
            serde_json::to_value(EndOutcome::EndedAfterSigkill).unwrap(),
            serde_json::json!({ "kind": "endedAfterSigkill" })
        );
    }
}
