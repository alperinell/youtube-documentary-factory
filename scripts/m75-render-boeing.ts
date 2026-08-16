import { access, copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { AssetFactory, WikimediaCommonsProvider } from "../packages/assets/src/index.ts";
import { SqliteDatabase } from "../packages/database/src/index.ts";
import { StructuredLogger } from "../packages/observability/src/index.ts";
import { Worker } from "../packages/pipeline/src/index.ts";
import { RendererFactory, RendererService, createRendererHandler } from "../packages/renderer/src/index.ts";

const source = resolve("data/milestone-6-boeing.db");
const target = resolve("data/milestone-7.5-boeing.db");
await mkdir(dirname(target), { recursive: true });
const existingTarget = await access(target).then(() => true).catch(() => false);
if (!existingTarget || process.env.M75_FRESH === "true") await copyFile(source, target);
const database = new SqliteDatabase({ filename: target });

try {
  database.migrate();
  const project = database.listProjects().find((item) => item.title === "Why the Boeing 737 MAX Was Grounded Worldwide");
  if (!project) throw new Error("Boeing M6 handoff project not found");
  const scriptBefore = database.getScript(project.id);
  const storyboard = database.getStoryboard(project.id);
  const voice = database.getVoiceoverTrack(project.id);
  if (!scriptBefore || !storyboard || !voice) throw new Error("M6 handoff is incomplete");
  const scenesBefore = database.listScenes(storyboard.id);
  if (scenesBefore.length !== 96) throw new Error(`Expected 96 scenes, received ${scenesBefore.length}`);
  const scriptHash = stableHash(scriptBefore.fullText);

  const assetFactory = new AssetFactory(database, [new WikimediaCommonsProvider()], { freeMode: true, minimumAssetScore: 60, cacheDirectory: resolve("data/assets") });
  const assetRefresh = project.status === "GENERATING_VOICE" || process.env.M75_REFRESH === "true" ? await assetFactory.refreshFallbacks(project.id) : { resumedRender: true };
  if (process.env.M75_ACQUIRE_ONLY === "true") {
    const checkpoints = database.listAssetSceneCheckpoints(project.id);
    const selectedAssets = checkpoints.flatMap((checkpoint) => thisOrSelected(database, checkpoint.sceneId, checkpoint.selectedAssetId));
    const realMedia = selectedAssets.filter((asset) => Boolean(asset.localPath && /^(image|video)\//.test(asset.mimeType ?? ""))).length;
    process.stdout.write(`${JSON.stringify({ projectId: project.id, assetRefresh, selectedAssetCount: selectedAssets.length, realMediaSceneCount: realMedia, externalCostUsd: 0 }, null, 2)}\n`);
    process.exitCode = realMedia >= 34 ? 0 : 2;
  } else {
  const renderer = new RendererFactory(database, { freeMode: true, cacheDirectory: resolve("data/render") });
  const service = new RendererService(database);
  const job = project.status === "GENERATING_VOICE" ? service.enqueueRender({ projectId: project.id, idempotencyKey: `m75-boeing-render:${project.id}:${voice.version}` }).job : null;
  const worker = new Worker(database, new StructuredLogger("error", { application: "m75-full-render" }), { workerId: "m75-full-render", leaseDurationMs: 3_600_000 });
  worker.register(createRendererHandler(renderer));
  const startedAt = Date.now();
  const result = job ? await worker.runOnce() : await renderer.renderProject(project.id).then(() => ({ status: "SUCCEEDED" }));
  const run = database.getRenderRun(project.id);
  const afterScript = database.getScript(project.id)!;
  const scenesAfter = database.listScenes(database.getStoryboard(project.id)!.id);
  const report = run?.reportPath ? JSON.parse(await readFile(run.reportPath, "utf8")) as unknown : null;
  process.stdout.write(`${JSON.stringify({ projectId: project.id, jobId: job?.id ?? null, jobStatus: result?.status, renderStatus: run?.status, renderWallClockMs: Date.now() - startedAt, assetRefresh, scriptUnchanged: scriptHash === stableHash(afterScript.fullText), sceneCountUnchanged: scenesBefore.length === scenesAfter.length, checkpointCount: run ? database.listRenderSceneCheckpoints(run.id).length : 0, finalVideoPath: run?.finalVideoPath, report }, null, 2)}\n`);
  if (result?.status !== "SUCCEEDED" || run?.status !== "READY") process.exitCode = 1;
  }
} finally {
  database.close();
}

function stableHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16);
}

function thisOrSelected(database: SqliteDatabase, sceneId: string, selectedAssetId: string | null) {
  return selectedAssetId ? database.listAssetsForScene(sceneId).filter((asset) => asset.id === selectedAssetId) : [];
}
