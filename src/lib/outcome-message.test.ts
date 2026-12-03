import { describe, expect, test } from "vite-plus/test";
import { outcomeMessage } from "./outcome-message";

describe("outcomeMessage", () => {
  test("reports a plain end", () => {
    expect(outcomeMessage("Kill", "node", 4821, { kind: "ended" })).toEqual({
      tone: "success",
      text: "Killed node (PID 4821)",
    });
  });

  test("says when SIGKILL was needed", () => {
    expect(outcomeMessage("Kill", "node", 1, { kind: "endedAfterSigkill" }).text).toContain(
      "SIGKILL",
    );
  });

  test("reports a failure with its reason", () => {
    expect(
      outcomeMessage("Kill", "node", 4821, { kind: "failed", reason: "permission denied" }),
    ).toEqual({ tone: "error", text: "Could not kill node (PID 4821): permission denied" });
  });

  test("reports a refusal as an error", () => {
    expect(
      outcomeMessage("Quit", "Notes", 7, { kind: "refused", reason: "the App refused" }).tone,
    ).toBe("error");
  });

  test("reports a cancel as info", () => {
    expect(outcomeMessage("Kill", "sshd", 9, { kind: "cancelled" }).tone).toBe("info");
  });
});
