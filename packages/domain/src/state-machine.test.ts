import { describe, expect, it } from "vitest";
import { assertProjectTransition, canTransitionProject } from "./index.js";

describe("project transition graph", () => {
  it("accepts an explicit valid edge", () => expect(canTransitionProject("IDEA", "RESEARCHING")).toBe(true));
  it("rejects skipped stages", () => expect(() => assertProjectTransition("IDEA", "SCRIPTING")).toThrow(/Cannot transition/));
  it("allows recovery from failure without implicit completion", () => expect(canTransitionProject("FAILED", "RENDERING")).toBe(true));
});
