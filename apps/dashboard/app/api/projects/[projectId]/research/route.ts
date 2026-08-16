import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

function approvedTopicFor(projectId: string) {
  const { database } = dashboardContext();
  const project = database.getProject(projectId);
  const topicCandidateId = project.metadata.topicCandidateId;
  if (typeof topicCandidateId !== "string") return { project, topic: null };
  const topic = database.getTopicCandidate(topicCandidateId);
  if (topic.projectId !== projectId || topic.status !== "APPROVED") return { project, topic: null };
  return { project, topic };
}

export async function GET(_request: Request, route: RouteContext) {
  try {
    const { projectId } = await route.params;
    const { database, researchMode } = dashboardContext();
    const { project, topic } = approvedTopicFor(projectId);
    const links = database.listClaimSourceLinks(projectId);
    const persistedClaims = database.listClaims(projectId);
    const claimById = new Map(persistedClaims.map((claim) => [claim.id, claim]));
    const claims = persistedClaims.map((claim) => ({
      ...claim,
      supportingSourceIds: links.filter((link) => link.claimId === claim.id && link.supportType === "SUPPORTS").map((link) => link.sourceId),
      contradictingSourceIds: links.filter((link) => link.claimId === claim.id && link.supportType === "CONTRADICTS").map((link) => link.sourceId)
    }));
    const persistedBrief = database.getResearchBrief(projectId);
    const job = topic ? database.getJobByIdempotencyKey(`research:${projectId}:${topic.id}:${topic.version}`) : null;
    const sources = database.listResearchSources(projectId);
    const brief = persistedBrief ? {
      timeline: persistedBrief.timeline.map((event) => `${event.date ?? "Date unavailable"} — ${event.event}`),
      keyFacts: persistedBrief.keyFactClaimIds.map((claimId) => claimById.get(claimId)?.claimText).filter((claimText): claimText is string => Boolean(claimText)),
      keyNumbers: persistedBrief.keyNumbers,
      entities: persistedBrief.entities.map((entity) => `${entity.name} (${entity.entityType.toLowerCase()})`),
      businessMechanism: persistedBrief.businessMechanism,
      contradictions: persistedBrief.interestingContradictions,
      potentialHooks: persistedBrief.potentialHooks,
      potentialVisuals: persistedBrief.potentialVisuals,
      researchConfidence: persistedBrief.researchConfidence
    } : null;
    const provenance = persistedBrief ? {
      mode: persistedBrief.provenance.researchMode,
      provider: persistedBrief.provenance.provider,
      totalSources: persistedBrief.provenance.sourceCount,
      liveSources: persistedBrief.provenance.liveSourceCount,
      fixtureSources: persistedBrief.provenance.fixtureSourceCount,
      completedAt: persistedBrief.provenance.completedAt,
      diagnostics: persistedBrief.provenance.failures
    } : job?.status === "FAILED" ? {
      mode: "FAILED" as const,
      provider: null,
      totalSources: sources.length,
      liveSources: sources.filter((source) => source.retrievalMethod !== "FIXTURE").length,
      fixtureSources: sources.filter((source) => source.retrievalMethod === "FIXTURE").length,
      completedAt: null,
      diagnostics: [job.error ?? "Research did not complete. No completed research brief is available."]
    } : null;
    return Response.json({
      project: { id: project.id, title: project.title, status: project.status },
      topic: topic ? { id: topic.id, title: topic.title } : null,
      job: job ? { id: job.id, status: job.status, stage: job.stage, error: job.error } : null,
      configuredResearchMode: researchMode,
      provenance,
      brief,
      sources,
      claims,
      links,
      warnings: database.listResearchQcWarnings(projectId)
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
    const { topic } = approvedTopicFor(projectId);
    if (!topic) throw new FactoryError("RESEARCH_REQUIRES_APPROVED_TOPIC", "Approve an idea for this project before starting research.");
    const { research, researchMode } = dashboardContext();
    const result = research.enqueueResearch({ projectId, topicCandidateId: topic.id, idempotencyKey: suppliedIdempotencyKey ?? `research:${projectId}:${topic.id}:${topic.version}` });
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage }, configuredResearchMode: researchMode }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
