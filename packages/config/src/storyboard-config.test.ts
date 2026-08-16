import { describe, expect, it } from "vitest";
import { loadConfig } from "./index.js";

describe("storyboard configuration", () => {
  it("loads storyboard pacing and quality defaults", () => {
    const config = loadConfig({});
    expect(config.storyboardMinSceneSeconds).toBe(3);
    expect(config.storyboardMaxSceneSeconds).toBe(10);
    expect(config.storyboardTimelineTolerancePercent).toBe(3);
    expect(config.storyboardQualityThreshold).toBe(75);
    expect(config.storyboardQualityWeights.claimGrounding).toBe(18);
  });

  it("accepts bounded storyboard overrides and rejects invalid ranges", () => {
    const config = loadConfig({ STORYBOARD_MIN_SCENE_SECONDS: "4", STORYBOARD_MAX_SCENE_SECONDS: "12", STORYBOARD_TIMELINE_TOLERANCE_PERCENT: "5", STORYBOARD_QUALITY_THRESHOLD: "80" });
    expect(config.storyboardMinSceneSeconds).toBe(4);
    expect(config.storyboardMaxSceneSeconds).toBe(12);
    expect(config.storyboardTimelineTolerancePercent).toBe(5);
    expect(config.storyboardQualityThreshold).toBe(80);
    expect(() => loadConfig({ STORYBOARD_MIN_SCENE_SECONDS: "12", STORYBOARD_MAX_SCENE_SECONDS: "4" })).toThrow(/at least STORYBOARD_MIN_SCENE_SECONDS/);
    expect(() => loadConfig({ STORYBOARD_TIMELINE_TOLERANCE_PERCENT: "11" })).toThrow(/between 0 and 10/);
    expect(() => loadConfig({ STORYBOARD_QUALITY_THRESHOLD: "101" })).toThrow(/between 0 and 100/);
  });
});
