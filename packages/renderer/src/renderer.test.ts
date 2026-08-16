import { describe, expect, it } from "vitest";
import { SqliteDatabase } from "@factory/database";
import { FactoryError } from "@factory/shared";
import { RendererFactory, frameBoundaries } from "./index.js";

describe("renderer boundaries", () => {
  it("converts measured millisecond timings to contiguous frame boundaries", () => {
    expect(frameBoundaries(0, 1_000, 30)).toEqual({ startFrame: 0, endFrame: 30 });
    expect(frameBoundaries(1_000, 2_500, 30)).toEqual({ startFrame: 30, endFrame: 75 });
    expect(frameBoundaries(333, 667, 30)).toEqual({ startFrame: 10, endFrame: 20 });
  });

  it("requires FREE_MODE before constructing the production renderer", () => {
    const database = new SqliteDatabase();
    expect(() => new RendererFactory(database, { cacheDirectory: "data/test-render-cache", freeMode: false })).toThrowError(expect.objectContaining({ code: "FREE_MODE_REQUIRED" }));
    expect(() => new RendererFactory(database, { cacheDirectory: "data/test-render-cache", freeMode: true })).not.toThrow();
    database.close();
  });
});

describe("renderer fixture contract", () => {
  it("keeps the free-mode failure typed rather than invoking any external provider", () => {
    const database = new SqliteDatabase();
    try {
      expect(() => new RendererFactory(database, { cacheDirectory: "data/test-render-cache", freeMode: false })).toThrow(FactoryError);
    } finally {
      database.close();
    }
  });
});
