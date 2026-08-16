import { describe, expect, it } from "vitest";
import { SqliteDatabase } from "@factory/database";
import { StructuredLogger } from "@factory/observability";
import { Worker } from "./index.js";

describe("worker", () => {
  it("runs an idempotent job and persists its result", async () => { const database = new SqliteDatabase(); database.migrate(); const channel = database.createChannel({ name: "test" }); const project = database.createProject({ channelId: channel.id }); const job = database.createJob({ projectId: project.id, stage: "noop", idempotencyKey: "noop:1" }); const worker = new Worker(database, new StructuredLogger("error", {}, () => undefined), { workerId: "worker", leaseDurationMs: 1000 }); worker.register({ stage: "noop", execute: async () => ({ ok: true }) }); await worker.runOnce(); expect(database.getJob(job.id)).toMatchObject({ status: "SUCCEEDED", result: { ok: true } }); database.close(); });
});
