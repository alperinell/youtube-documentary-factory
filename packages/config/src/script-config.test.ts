import { describe, expect, it } from "vitest";
import { loadConfig } from "./index.js";

describe("script configuration", () => {
  it("supports bounded automatic revisions including zero", () => {
    expect(loadConfig({ SCRIPT_MAX_AUTOMATIC_REVISIONS: "0" }).scriptMaxAutomaticRevisions).toBe(0);
    expect(loadConfig({ SCRIPT_MAX_AUTOMATIC_REVISIONS: "5" }).scriptMaxAutomaticRevisions).toBe(5);
    expect(() => loadConfig({ SCRIPT_MAX_AUTOMATIC_REVISIONS: "6" })).toThrow(/between 0 and 5/);
  });
});
