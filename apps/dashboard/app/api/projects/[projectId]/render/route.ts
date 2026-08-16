import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(_request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database, renderer } = dashboardContext();
    database.getProject(projectId);
    const snapshot = renderer.getRenderSnapshot(projectId) as ReturnType<typeof renderer.getRenderSnapshot> & { checkpoints?: unknown[]; report?: unknown };
    const job = database.getJobByIdempotencyKey(`render:${projectId}`);
    return Response.json({ ...snapshot, checkpoints: snapshot.checkpoints ?? [], report: snapshot.report ?? null, job: job ? { id: job.id, status: job.status, stage: job.stage, error: job.error } : null, failureReason: job?.status === "FAILED" ? job.error : null });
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
    const { database, renderer } = dashboardContext();
    database.getProject(projectId);
    const result = renderer.enqueueRender({ projectId, idempotencyKey: suppliedIdempotencyKey ?? `render:${projectId}` });
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage } }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
