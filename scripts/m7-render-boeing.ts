import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { SqliteDatabase } from "../packages/database/src/index.ts";
import { StructuredLogger } from "../packages/observability/src/index.ts";
import { Worker } from "../packages/pipeline/src/index.ts";
import { RendererFactory, RendererService, createRendererHandler } from "../packages/renderer/src/index.ts";

const source = resolve("data/milestone-6-boeing.db");
const target = resolve("data/milestone-7-boeing.db");
await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);
const database = new SqliteDatabase({ filename: target });
try {
  database.migrate();
  const projects = database.listProjects();
  const project = projects.find((item) => item.title === "Why the Boeing 737 MAX Was Grounded Worldwide");
  if (!project) throw new Error("Boeing handoff project not found");
  const beforeScript = database.getScript(project.id);
  const beforeScenes = database.listScenes(database.getStoryboard(project.id)!.id);
  const voice = database.getVoiceoverTrack(project.id);
  if (!beforeScript || !voice) throw new Error("M6 handoff is incomplete");
  const scriptHash = BunlessHash(beforeScript.fullText);
  const service = new RendererService(database);
  const { job } = service.enqueueRender({ projectId: project.id, idempotencyKey: `m7-boeing-render:${project.id}:${voice.version}` });
  const worker = new Worker(database, new StructuredLogger("error", { application: "m7-full-render" }), { workerId: "m7-full-render", leaseDurationMs: 3_600_000 });
  worker.register(createRendererHandler(new RendererFactory(database, { freeMode: true, cacheDirectory: resolve("data/render") })));
  const startedAt = Date.now();
  const result = await worker.runOnce();
  const run = database.getRenderRun(project.id);
  const afterScript = database.getScript(project.id)!;
  const afterScenes = database.listScenes(database.getStoryboard(project.id)!.id);
  const report = run?.reportPath ? JSON.parse(await readFile(run.reportPath, "utf8")) as unknown : null;
  process.stdout.write(`${JSON.stringify({ projectId: project.id, jobId: job.id, jobStatus: result?.status, renderStatus: run?.status, renderWallClockMs: Date.now() - startedAt, scriptUnchanged: scriptHash === BunlessHash(afterScript.fullText), sceneCountUnchanged: beforeScenes.length === afterScenes.length, checkpointCount: run ? database.listRenderSceneCheckpoints(run.id).length : 0, finalVideoPath: run?.finalVideoPath, report }, null, 2)}\n`);
  if (result?.status !== "SUCCEEDED" || run?.status !== "READY") process.exitCode = 1;
} finally { database.close(); }

function BunlessHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16);
}
