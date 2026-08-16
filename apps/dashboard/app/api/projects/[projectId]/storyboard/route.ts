import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

const workflowStatus = (status: "DRAFT" | "COMPLETE" | "NEEDS_REVIEW", projectStatus: string, jobStatus: string | undefined): "DRAFTING" | "REVIEWING" | "COMPLETE" | "FAILED" => {
  if (jobStatus === "FAILED") return "FAILED";
  if (status === "COMPLETE") return "COMPLETE";
  if (status === "NEEDS_REVIEW") return "REVIEWING";
  if (projectStatus === "STORYBOARDING") return "DRAFTING";
  return "REVIEWING";
};

export async function GET(_request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database } = dashboardContext();
    const project = database.getProject(projectId);
    const script = database.getScript(projectId);
    const job = script ? database.getJobByIdempotencyKey(`storyboard:${projectId}:${script.id}:${script.version}`) : null;
    const persistedStoryboard = database.getStoryboard(projectId);
    const warnings = persistedStoryboard ? database.listStoryboardQcWarnings(persistedStoryboard.id) : [];
    const scenes = persistedStoryboard ? database.listScenes(persistedStoryboard.id).map((scene) => ({
      id: scene.id,
      sceneNumber: scene.sceneNumber,
      startSeconds: scene.startTimeEstimate,
      endSeconds: scene.endTimeEstimate,
      durationSeconds: scene.durationEstimate,
      narration: scene.narrationText,
      visualIntent: scene.visualIntent,
      visualType: scene.visualType,
      visualDescription: scene.visualDescription,
      searchQueries: scene.searchQueries,
      onScreenText: scene.onScreenText,
      fallbackVisualType: scene.fallbackVisualType,
      warnings: warnings.filter((warning) => warning.sceneId === scene.id).map((warning) => warning.message)
    })) : [];
    const storyboard = persistedStoryboard ? {
      id: persistedStoryboard.id,
      status: workflowStatus(persistedStoryboard.status, project.status, job?.status),
      totalDurationSeconds: persistedStoryboard.totalDurationEstimate,
      averageSceneDurationSeconds: persistedStoryboard.averageSceneDuration,
      sceneCount: persistedStoryboard.sceneCount,
      overallScore: persistedStoryboard.quality.overallScore,
      visualDistribution: persistedStoryboard.visualTypeDistribution,
      failureReason: job?.status === "FAILED" ? job.error : null
    } : null;
    return Response.json({
      project: { id: project.id, status: project.status },
      script: script ? { id: script.id, title: script.title } : null,
      job: job ? { id: job.id, status: job.status, stage: job.stage, error: job.error } : null,
      storyboard,
      scenes,
      warnings: warnings.map((warning) => ({ code: warning.kind, message: warning.message, severity: warning.severity, sceneId: warning.sceneId }))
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
    const { database, storyboard } = dashboardContext();
    const script = database.getScript(projectId);
    if (!script) throw new FactoryError("STORYBOARD_REQUIRES_SCRIPT", "Generate and review a script before creating a storyboard.");
    const result = storyboard.enqueueStoryboard({
      projectId,
      scriptId: script.id,
      idempotencyKey: suppliedIdempotencyKey ?? `storyboard:${projectId}:${script.id}:${script.version}`
    });
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage } }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
