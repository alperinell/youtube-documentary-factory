import { FactoryError } from "@factory/shared";
import { dashboardContext, errorResponse } from "../../../factory-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ projectId: string }> };

const workflowStatus = (status: "DRAFT" | "REVIEWING" | "APPROVED" | "NEEDS_REVISION", projectStatus: string, jobStatus: string | undefined): "DRAFTING" | "REVIEWING" | "REVISING" | "COMPLETE" | "FAILED" => {
  if (jobStatus === "FAILED") return "FAILED";
  if (projectStatus === "SCRIPTING") return "DRAFTING";
  if (status === "NEEDS_REVISION") return "REVISING";
  if (status === "APPROVED") return "COMPLETE";
  return "REVIEWING";
};

function configuredTopic(projectId: string) {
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
    const { database } = dashboardContext();
    const { project, topic } = configuredTopic(projectId);
    const job = topic ? database.getJobByIdempotencyKey(`script:${projectId}:${topic.id}:${topic.version}`) : null;
    const persistedScript = database.getScript(projectId);
    const reviews = persistedScript ? database.listScriptReviews(persistedScript.id) : [];
    const latestReview = reviews.at(-1) ?? null;
    const sections = persistedScript ? database.listScriptSections(persistedScript.id, persistedScript.revision).map((section) => ({
      id: section.id,
      heading: section.heading,
      body: section.content,
      supportingClaimIds: section.claimIds,
      warnings: latestReview?.findings.filter((finding) => finding.sectionType === section.sectionType).map((finding) => finding.message) ?? []
    })) : [];
    const script = persistedScript ? {
      id: persistedScript.id,
      status: workflowStatus(persistedScript.status, project.status, job?.status),
      title: persistedScript.title,
      durationSeconds: persistedScript.estimatedDurationSeconds,
      wordCount: persistedScript.wordCount,
      revisionCount: persistedScript.revisionCount,
      quality: {
        overall: persistedScript.quality.overallScore,
        hook: persistedScript.quality.hookScore,
        pacing: persistedScript.quality.pacingScore,
        curiosity: persistedScript.quality.curiosityScore,
        clarity: persistedScript.quality.clarityScore,
        factualRisk: 100 - persistedScript.quality.factualRiskScore,
        aiCliche: 100 - persistedScript.quality.aiClicheScore
      },
      failureReason: job?.status === "FAILED" ? job.error : null
    } : null;
    const coverageSummary = persistedScript ? [
      `${persistedScript.coverage.filter((item) => item.status !== "OMITTED" && item.factualRisk === "LOW_CONFIDENCE").length} low-confidence claim(s) used`,
      `${persistedScript.coverage.filter((item) => item.status !== "OMITTED" && (item.factualRisk === "CONFLICTING" || item.factualRisk === "UNSUPPORTED")).length} conflicting or unsupported claim(s) used`,
      `${persistedScript.coverage.filter((item) => item.status !== "OMITTED" && item.factualRisk === "UNSUPPORTED").length} unsupported factual statement(s)`,
      `${persistedScript.coverage.filter((item) => item.status === "OMITTED" && (item.importance === "HIGH" || item.importance === "CRITICAL")).length} important claim(s) omitted`
    ] : [];
    return Response.json({
      project: { id: project.id, status: project.status },
      topic: topic ? { id: topic.id, title: topic.title } : null,
      job: job ? { id: job.id, status: job.status, stage: job.stage, error: job.error } : null,
      script,
      sections,
      warnings: [...coverageSummary, ...(latestReview ? [...latestReview.targetedRevision, ...latestReview.findings.filter((finding) => finding.sectionType === null).map((finding) => finding.message)] : [])]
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
    const { project, topic } = configuredTopic(projectId);
    if (!topic) throw new FactoryError("SCRIPT_REQUIRES_APPROVED_TOPIC", "Approve an idea before generating a script.");
    if (project.status !== "RESEARCH_COMPLETE") throw new FactoryError("SCRIPT_REQUIRES_RESEARCH", "Complete research for this project before generating a script.");
    const { script } = dashboardContext();
    const result = script.enqueueScript({ projectId, topicCandidateId: topic.id, idempotencyKey: suppliedIdempotencyKey ?? `script:${projectId}:${topic.id}:${topic.version}` });
    return Response.json({ job: { id: result.job.id, status: result.job.status, stage: result.job.stage } }, { status: 202 });
  } catch (error) {
    return errorResponse(error);
  }
}
