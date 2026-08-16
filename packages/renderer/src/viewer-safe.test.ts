import { describe, expect, it } from "vitest";
import type { Asset, Scene } from "@factory/domain";
import { buildViewerScenePlan, evaluateViewerPlan, isBannedViewerText, layoutText } from "./viewer-safe.js";

const scene = (overrides: Partial<Scene> = {}) => ({ id: "scene-1", sceneNumber: 1, visualType: "B_ROLL", visualIntent: "Support the hidden bet without adding new factual claims.", visualDescription: "Boeing aircraft control system", searchQueries: ["Boeing 737 MAX aircraft"], onScreenText: [], chartSpec: null, mapSpec: null, documentSpec: null, ...overrides } as Scene);
const jsonAsset = { localPath: "data/assets/scene.json", mimeType: "application/json", sourceUrl: null } as Asset;

describe("viewer-safe renderer contract", () => {
  it("never promotes internal instructions or type labels into viewer-facing text", () => {
    const plan = buildViewerScenePlan(scene({ onScreenText: ["Support the hidden bet without adding new factual claims.", "B ROLL"] }), jsonAsset);
    expect(plan.text).toEqual([]);
    expect(plan.renderVisualType).toBe("INFOGRAPHIC");
    expect(evaluateViewerPlan(plan).passed).toBe(true);
  });

  it("rejects placeholder charts and redirects them to a meaningful fallback family", () => {
    const plan = buildViewerScenePlan(scene({ visualType: "CHART", chartSpec: { chartType: "BAR", title: "The hidden bet", values: [737, 346], labels: ["Fact 1", "Fact 2"], unit: null, sourceClaimIds: ["claim-1"], animationIntent: "internal" } }), jsonAsset);
    expect(plan.chartValid).toBe(false);
    expect(plan.renderVisualType).toBe("INFOGRAPHIC");
  });

  it("enforces safe-area text wrapping and refuses overlong three-line copy", () => {
    expect(layoutText("737 MAX", "TITLE")).toEqual(["737 MAX"]);
    expect(() => layoutText("This deliberately long viewer-facing line has enough carefully separated words to require three separate visible lines in the final frame", "TITLE")).toThrow(/safe layout/i);
  });

  it("detects banned debug and placeholder variants case-insensitively", () => {
    expect(isBannedViewerText("renderer instruction: use a card")).toBe(true);
    expect(isBannedViewerText("FACT 2")).toBe(true);
    expect(isBannedViewerText("346 PEOPLE")).toBe(false);
  });

  it("classifies fallback stock image as meaningful programmatic visual", () => {
    const imageScene = scene({ visualType: "STOCK_IMAGE", visualIntent: "Renton factory assembly line", visualDescription: "Boeing factory floor" });
    const plan = buildViewerScenePlan(imageScene, jsonAsset);
    expect(plan.renderVisualType).toBe("INFOGRAPHIC");
    const quality = evaluateViewerPlan(plan);
    expect(quality.classification).toBe("MEANINGFUL_PROGRAMMATIC");
    expect(quality.genericFallback).toBe(false);
  });
});
