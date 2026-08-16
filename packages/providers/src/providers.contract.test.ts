import { describe, expect, it } from "vitest";
import { FakeProvider, ProviderPolicyGate } from "./index.js";

describe("provider policy contract", () => {
  it("blocks paid providers before invocation in free mode", async () => { const provider = new FakeProvider("paid-test", { text: "never" }, "PAID"); const gate = new ProviderPolicyGate(true); await expect(gate.invoke(provider, { projectId: "project", operation: "generate", input: {} })).rejects.toMatchObject({ code: "PAID_PROVIDER_BLOCKED" }); expect(provider.calls).toHaveLength(0); });
  it("records zero-cost free usage", async () => { const records: unknown[] = []; const gate = new ProviderPolicyGate(true, { record: (usage) => { records.push(usage); } }); const provider = new FakeProvider("fake", { text: "ok" }); await expect(gate.invoke(provider, { projectId: "project", operation: "generate", input: {} })).resolves.toEqual({ text: "ok" }); expect(records).toHaveLength(1); });
});
