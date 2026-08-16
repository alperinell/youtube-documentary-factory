import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

function asNumber(value: number, divisor: number) {
  return divisor === 0 ? 0 : Math.round((value / divisor) * 10) / 10;
}

export async function GET(_request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database } = dashboardContext();
    const project = database.getProject(projectId);
    const storyboard = database.getStoryboard(projectId);
    const assetJob = storyboard ? database.getJobByIdempotencyKey(`assets:${projectId}:${storyboard.id}:${storyboard.version}`) : null;
    const scenes = storyboard ? database.listScenes(storyboard.id) : [];
    const checkpoints = database.listAssetSceneCheckpoints(projectId);
    const checkpointByScene = new Map(checkpoints.map((checkpoint) => [checkpoint.sceneId, checkpoint]));
    const assetScenes = scenes.map((scene) => {
      const checkpoint = checkpointByScene.get(scene.id);
      const candidates = database.listAssetsForScene(scene.id);
      const selected = checkpoint?.selectedAssetId ? candidates.find((candidate) => candidate.id === checkpoint.selectedAssetId) ?? null : null;
      return {
        sceneId: scene.id,
        sceneNumber: scene.sceneNumber,
        visualType: scene.visualType,
        status: checkpoint?.status ?? "PENDING",
        selectedAsset: selected ? {
          id: selected.id,
          title: selected.creator || selected.searchQuery || `${selected.assetType} asset`,
          provider: selected.provider,
          sourceUrl: selected.sourceUrl,
          relevanceScore: selected.relevanceScore,
          qualityScore: selected.qualityScore,
          license: selected.licenseName ?? "License unavailable",
          localPreviewPath: selected.localPath
        } : null,
        fallbackUsed: selected?.isFallback ?? checkpoint?.status === "READY_WITH_FALLBACK"
      };
    });
    const readyScenes = assetScenes.filter((scene) => scene.status === "READY").length;
    const fallbackScenes = assetScenes.filter((scene) => scene.status === "READY_WITH_FALLBACK").length;
    const failedScenes = assetScenes.filter((scene) => scene.status === "FAILED").length;
    const selectedAssets = assetScenes.flatMap((scene) => scene.selectedAsset ? [scene.selectedAsset] : []);
    const complete = assetJob?.status === "SUCCEEDED" && failedScenes === 0 && assetScenes.length > 0;
    return Response.json({
      project: { id: project.id, status: project.status },
      job: assetJob ? { id: assetJob.id, status: assetJob.status, stage: assetJob.stage, error: assetJob.error } : null,
      status: assetJob?.status === "FAILED" ? "FAILED" : complete ? "COMPLETE" : assetJob ? "IN_PROGRESS" : null,
      summary: storyboard ? {
        sceneCount: scenes.length,
        readyScenes,
        fallbackScenes,
        failedScenes,
        coveragePercent: asNumber(readyScenes + fallbackScenes, scenes.length) * 100,
        averageRelevanceScore: selectedAssets.length ? asNumber(selectedAssets.reduce((sum, asset) => sum + asset.relevanceScore, 0), selectedAssets.length) : null,
        averageQualityScore: selectedAssets.length ? asNumber(selectedAssets.reduce((sum, asset) => sum + asset.qualityScore, 0), selectedAssets.length) : null,
        licensingCoveragePercent: selectedAssets.length ? asNumber(selectedAssets.filter((asset) => asset.license !== "License unavailable").length, scenes.length) * 100 : null,
        localFileCount: selectedAssets.filter((asset) => asset.localPreviewPath).length,
        diskUsageBytes: database.listAssetSceneCheckpoints(projectId).flatMap((checkpoint) => database.listAssetsForScene(checkpoint.sceneId)).reduce((sum, asset) => sum + (asset.fileSizeBytes ?? 0), 0),
        externalCost: 0
      } : null,
      scenes: assetScenes,
      failureReason: assetJob?.status === "FAILED" ? assetJob.error : null
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const body = (await request.json().catch(() => ({}))) as { idempotencyKey?: unknown };
    const suppliedIdempotencyKey = request.headers.get("idempotency-key") ?? body.idempotencyKey;
    if (suppliedIdempotencyKey !== undefined && (typeof suppliedIdempotencyKey !== "string" || suppliedIdempotencyKey.length > 200)) {
      throw new FactoryError("INVALID_IDEMPOTENCY_KEY", "Idempotency key must be a string of at most 200 characters.");
    }
    const { database, assets } = dashboardContext();
    const storyboard = database.getStoryboard(projectId);
    if (!storyboard) throw new FactoryError("ASSET_REQUIRES_STORYBOARD", "Complete a storyboard before acquiring assets.");
    const result = assets.enqueueAssetAcquisition({
      projectId,
      idempotencyKey: suppliedIdempotencyKey ?? `assets:${projectId}:${storyboard.id}:${storyboard.version}`
    });
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage } }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
