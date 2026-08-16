import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

const topicSummary = (candidate: ReturnType<ReturnType<typeof dashboardContext>["database"]["getTopicCandidate"]>) => ({
  id: candidate.id,
  status: candidate.status,
  title: candidate.title,
  alternateTitles: candidate.alternateTitles,
  contentPillar: candidate.contentPillar,
  angle: candidate.angle,
  hook: candidate.hook,
  evergreenScore: candidate.evergreenScore,
  viralPotential: candidate.viralPotential,
  curiosityScore: candidate.curiosityScore,
  visualPotential: candidate.visualPotential,
  overallScore: candidate.overallScore,
  duplicateSimilarity: candidate.duplicateSimilarity,
  duplicatePenalty: candidate.duplicatePenalty,
  createdAt: candidate.createdAt
});

export async function GET(_request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database } = dashboardContext();
    database.getProject(projectId);
    return Response.json(database.listTopicCandidates({ projectId }).map(topicSummary));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const body = (await request.json().catch(() => ({}))) as { count?: unknown; idempotencyKey?: unknown };
    const count = body.count;
    if (count !== undefined && (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > 50)) {
      throw new FactoryError("INVALID_TOPIC_COUNT", "Topic candidate count must be an integer between 1 and 50.");
    }
    const suppliedIdempotencyKey = request.headers.get("idempotency-key") ?? body.idempotencyKey;
    if (suppliedIdempotencyKey !== undefined && (typeof suppliedIdempotencyKey !== "string" || suppliedIdempotencyKey.length > 200)) {
      throw new FactoryError("INVALID_IDEMPOTENCY_KEY", "Idempotency key must be a string of at most 200 characters.");
    }
    const { database, channelId, topics } = dashboardContext();
    database.getProject(projectId);
    const idempotencyKey = suppliedIdempotencyKey ?? `topic-generate:${projectId}:${crypto.randomUUID()}`;
    const result = topics.enqueueGeneration({ projectId, channelId, ...(count !== undefined ? { count } : {}), idempotencyKey });
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage, batchId: result.batchId } }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
