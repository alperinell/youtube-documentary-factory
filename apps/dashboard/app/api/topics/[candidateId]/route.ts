import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ candidateId: string }> };

export async function POST(request: Request, route: RouteContext) {
  try {
    const { candidateId } = await route.params;
    const body = (await request.json().catch(() => ({}))) as { action?: unknown };
    if (body.action !== "approve" && body.action !== "reject" && body.action !== "regenerate") {
      throw new FactoryError("INVALID_TOPIC_ACTION", "Action must be approve, reject, or regenerate.");
    }
    const { topics } = dashboardContext();
    if (body.action === "approve") return Response.json({ candidate: topics.approveCandidate(candidateId) });
    if (body.action === "reject") return Response.json({ candidate: topics.rejectCandidate(candidateId) });
    const result = topics.regenerateCandidate(candidateId);
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage, batchId: result.batchId } }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
