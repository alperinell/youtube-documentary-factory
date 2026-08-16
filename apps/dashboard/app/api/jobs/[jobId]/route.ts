import { dashboardContext, errorResponse } from "../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ jobId: string }> };

export async function GET(_request: Request, route: RouteContext) {
  try {
    const { jobId } = await route.params;
    const job = dashboardContext().database.getJob(jobId);
    return Response.json({ id: job.id, status: job.status, stage: job.stage, error: job.error, result: job.result, attempt: job.attempt, maxAttempts: job.maxAttempts });
  } catch (error) {
    return errorResponse(error);
  }
}
