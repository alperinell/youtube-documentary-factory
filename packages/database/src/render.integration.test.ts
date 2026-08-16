import { describe, expect, it } from "vitest";
import { SqliteDatabase } from "./index.js";

const setup = () => {
  const database = new SqliteDatabase();
  database.migrate();
  const channel = database.createChannel({ name: "Renderer fixture" });
  const project = database.createProject({ channelId: channel.id, title: "Renderer fixture" });
  const otherProject = database.createProject({ channelId: channel.id, title: "Other renderer fixture" });
  const now = new Date().toISOString();
  const voiceTrackId = "voice-track-fixture";
  const sceneId = "scene-fixture";
  database.raw.prepare("INSERT INTO voice_tracks(id,project_id,script_id,status,provider_id,voice_name,metadata_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)").run(voiceTrackId, project.id, null, "READY", "local-fixture", "Fixture Voice", "{}", now, now);
  database.raw.prepare("INSERT INTO scenes(id,project_id,status,created_at,updated_at) VALUES(?,?,?,?,?)").run(sceneId, project.id, "PENDING", now, now);
  const run = database.upsertRenderRun({ projectId: project.id, voiceoverTrackId: voiceTrackId, status: "PROCESSING", sceneCount: 1, completedScenes: 0, failedScenes: 0, metadata: { cacheHits: 0, externalCostUsd: 0 } });
  return { database, project, otherProject, voiceTrackId, sceneId, run };
};

describe("render persistence", () => {
  it("persists render cache key, frame range, output path, and retry attempts", () => {
    const { database, project, sceneId, run } = setup();
    const processing = database.upsertRenderSceneCheckpoint({ projectId: project.id, renderRunId: run.id, sceneId, status: "PROCESSING", startFrame: 0, endFrame: 30, cacheKey: "cache-v1", usedFallback: true, incrementAttempts: true });
    const ready = database.upsertRenderSceneCheckpoint({ projectId: project.id, renderRunId: run.id, sceneId, status: "READY", outputPath: "data/render-cache/scene.mp4", durationMs: 1_000, startFrame: 0, endFrame: 30, cacheKey: "cache-v1", usedFallback: true });

    expect(processing.attempts).toBe(1);
    expect(ready).toMatchObject({ id: processing.id, status: "READY", outputPath: "data/render-cache/scene.mp4", durationMs: 1_000, startFrame: 0, endFrame: 30, cacheKey: "cache-v1", usedFallback: true, attempts: 1 });
    expect(database.listRenderSceneCheckpoints(run.id)).toHaveLength(1);
    database.close();
  });

  it("rejects render checkpoints that cross project scope", () => {
    const { database, otherProject, sceneId, run } = setup();
    expect(() => database.upsertRenderSceneCheckpoint({ projectId: otherProject.id, renderRunId: run.id, sceneId, status: "PROCESSING", startFrame: 0, endFrame: 30, cacheKey: "cross-project" })).toThrow(/project/i);
    database.close();
  });
});
