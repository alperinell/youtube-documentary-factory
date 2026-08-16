import { defaultTopicScoringWeights, type TopicScoringWeights } from "@factory/config";
import { type SqliteDatabase } from "@factory/database";
import { contentPillars, type ContentPillar, type PipelineJob, type TopicCandidate } from "@factory/domain";
import { type JobHandler, JobService } from "@factory/pipeline";
import type { ProviderPolicyGate, TopicGenerationProposal, TopicGenerationProvider, TopicGenerationRequest as ProviderTopicGenerationRequest } from "@factory/providers";
import { FactoryError, createId, type Metadata } from "@factory/shared";

export const TOPIC_GENERATION_STAGE = "TOPIC_DISCOVERY_GENERATE";
export const defaultContentPillars: readonly ContentPillar[] = ["HIDDEN_BUSINESS_MODELS", "GLOBAL_SYSTEMS", "CORPORATE_MYSTERY", "WEIRD_ECONOMICS"];
export const defaultContentPillarDistribution: Readonly<Record<ContentPillar, number>> = { HIDDEN_BUSINESS_MODELS: 35, GLOBAL_SYSTEMS: 25, CORPORATE_MYSTERY: 25, WEIRD_ECONOMICS: 15 };

export interface TopicScore { overallScore: number; genericTitlePenalty: number; curiosityMechanismReward: number; weightedScore: number; }
export interface DuplicateMatch { candidateId: string | null; projectId: string | null; similarity: number; penalty: number; }
export interface TopicGenerationRequest { projectId: string; channelId: string; count?: number; idempotencyKey: string; contentPillars?: readonly ContentPillar[]; }
export interface TopicGenerationEnqueueResult { job: PipelineJob; batchId: string; }

const clamp = (value: number): number => Math.max(0, Math.min(100, Math.round(value * 100) / 100));
const scoreValue = (value: number, name: string): number => {
  if (!Number.isFinite(value) || value < 0 || value > 100) throw new FactoryError("INVALID_TOPIC_SCORE", `${name} must be between 0 and 100`);
  return value;
};

export function scoreTopic(proposal: Pick<TopicGenerationProposal, "title" | "viralPotential" | "curiosityScore" | "audienceSize" | "evergreenScore" | "visualPotential" | "businessValue" | "competitionRisk">, weights: TopicScoringWeights = defaultTopicScoringWeights): TopicScore {
  const denominator = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  if (denominator <= 0) throw new FactoryError("INVALID_TOPIC_WEIGHTS", "At least one scoring weight must be positive");
  const weightedScore = (
    scoreValue(proposal.viralPotential, "viralPotential") * weights.viralPotential +
    scoreValue(proposal.curiosityScore, "curiosityScore") * weights.curiosity +
    scoreValue(proposal.audienceSize, "audienceSize") * weights.audienceSize +
    scoreValue(proposal.evergreenScore, "evergreenScore") * weights.evergreen +
    scoreValue(proposal.visualPotential, "visualPotential") * weights.visual +
    scoreValue(proposal.businessValue, "businessValue") * weights.businessValue +
    (100 - scoreValue(proposal.competitionRisk, "competitionRisk")) * weights.competition
  ) / denominator;
  const genericTitlePenalty = genericTitlePenaltyFor(proposal.title);
  const curiosityMechanismReward = curiosityRewardFor(proposal.title);
  return { weightedScore: clamp(weightedScore), genericTitlePenalty, curiosityMechanismReward, overallScore: clamp(weightedScore - genericTitlePenalty + curiosityMechanismReward) };
}

const genericPatterns = [/^top\s+\d+/i, /^\d+\s+amazing\s+facts/i, /^everything\s+you\s+need\s+to\s+know/i, /^how\s+.+\s+works\??$/i, /^what\s+is\s+/i];
const curiosityPatterns = [/\bwhy\b/i, /\bsecret\b/i, /\bhidden\b/i, /\bdoesn'?t\b/i, /\bnever\b/i, /\bempty\b/i, /\bforgotten\b/i, /\bbillion[- ]dollar\b/i, /\bmillions?\b/i, /\bwhen\b/i, /\bmistake\b/i, /\bno one\b/i];
export const genericTitlePenaltyFor = (title: string): number => genericPatterns.some((pattern) => pattern.test(title.trim())) ? 18 : 0;
export const curiosityRewardFor = (title: string): number => Math.min(10, curiosityPatterns.filter((pattern) => pattern.test(title)).length * 4);

const normalizeTitle = (value: string): string => value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
const titleTokens = (value: string): Set<string> => new Set(normalizeTitle(value).split(" ").filter((token) => token.length > 2 && !["the", "and", "for", "with", "that", "this", "why", "how"].includes(token)));
const bigrams = (value: string): Set<string> => { const tokens = [...titleTokens(value)]; return new Set(tokens.slice(1).map((token, index) => `${tokens[index]} ${token}`)); };
const overlap = (left: Set<string>, right: Set<string>): number => { const union = new Set([...left, ...right]); if (!union.size) return 0; return [...left].filter((item) => right.has(item)).length / union.size; };

export function compareTopicSimilarity(candidate: Pick<TopicCandidate, "id" | "projectId" | "title" | "contentPillar" | "angle">, existing: Pick<TopicCandidate, "id" | "projectId" | "title" | "contentPillar" | "angle">): DuplicateMatch {
  const normalizedCandidate = normalizeTitle(candidate.title); const normalizedExisting = normalizeTitle(existing.title);
  if (normalizedCandidate && normalizedCandidate === normalizedExisting) return { candidateId: existing.id, projectId: existing.projectId, similarity: 100, penalty: 30 };
  const tokenSimilarity = overlap(titleTokens(candidate.title), titleTokens(existing.title));
  const phraseSimilarity = overlap(bigrams(candidate.title), bigrams(existing.title));
  const categoryAndAngle = candidate.contentPillar === existing.contentPillar && normalizeTitle(candidate.angle) === normalizeTitle(existing.angle) ? 1 : 0;
  const similarity = clamp(tokenSimilarity * 50 + phraseSimilarity * 35 + categoryAndAngle * 15);
  return { candidateId: existing.id, projectId: existing.projectId, similarity, penalty: similarity >= 85 ? 30 : similarity >= 65 ? 15 : similarity >= 45 ? 6 : 0 };
}

export function findBestDuplicate(candidate: Pick<TopicCandidate, "id" | "projectId" | "title" | "contentPillar" | "angle">, existing: readonly Pick<TopicCandidate, "id" | "projectId" | "title" | "contentPillar" | "angle">[]): DuplicateMatch {
  return existing.filter((item) => item.id !== candidate.id).map((item) => compareTopicSimilarity(candidate, item)).sort((left, right) => right.similarity - left.similarity)[0] ?? { candidateId: null, projectId: null, similarity: 0, penalty: 0 };
}

const pillarLabels: Record<ContentPillar, string> = { HIDDEN_BUSINESS_MODELS: "Hidden Business Models", GLOBAL_SYSTEMS: "Global Systems", CORPORATE_MYSTERY: "Corporate Mystery", WEIRD_ECONOMICS: "Weird Economics" };
const subjects: Record<ContentPillar, readonly string[]> = {
  HIDDEN_BUSINESS_MODELS: ["return policies", "loyalty points", "free trials", "warehouse memberships", "last-mile delivery"],
  GLOBAL_SYSTEMS: ["empty container routes", "cold-storage warehouses", "port congestion", "undersea cable repairs", "customs paperwork"],
  CORPORATE_MYSTERY: ["a merger integration", "a product recall", "a pricing algorithm", "a failed expansion", "an invisible supplier"],
  WEIRD_ECONOMICS: ["unused gift cards", "hotel resort fees", "airport parking", "subscription cancellations", "surplus inventory"],
};
const mechanisms = ["the hidden bet behind", "the counterintuitive economics of", "the quiet system that keeps", "the costly loophole inside", "the strange incentive driving"] as const;
const titlePatterns = [
  (subject: string) => `Why ${subject.replace(/^./, (letter) => letter.toUpperCase())} Costs More Than It Should`,
  (subject: string) => `The Hidden System Behind ${subject.replace(/^./, (letter) => letter.toUpperCase())}`,
  (subject: string) => `What Happens When ${subject.replace(/^./, (letter) => letter.toUpperCase())} Breaks Down`,
  (subject: string) => `Why Nobody Wants to Fix ${subject.replace(/^./, (letter) => letter.toUpperCase())}`,
] as const;

const pillarPlanFor = (requestedPillars: readonly string[], count: number): ContentPillar[] => {
  const pillars = requestedPillars.map(asContentPillar);
  const usesDefaultMix = defaultContentPillars.every((pillar) => pillars.includes(pillar)) && pillars.length === defaultContentPillars.length;
  if (!usesDefaultMix) return Array.from({ length: count }, (_unused, index) => pillars[index % pillars.length]!);
  const rawAllocations = defaultContentPillars.map((pillar) => ({ pillar, raw: (count * defaultContentPillarDistribution[pillar]) / 100 }));
  const allocations = rawAllocations.map(({ pillar, raw }) => ({ pillar, count: Math.floor(raw), remainder: raw % 1 }));
  let remaining = count - allocations.reduce((sum, allocation) => sum + allocation.count, 0);
  for (const allocation of [...allocations].sort((left, right) => right.remainder - left.remainder)) { if (remaining <= 0) break; allocation.count += 1; remaining -= 1; }
  return allocations.flatMap((allocation) => Array.from({ length: allocation.count }, () => allocation.pillar));
};

/** A deterministic LOCAL generator. It is deliberately a pattern engine, not a hard-coded list of reference titles. */
export class DeterministicTopicGenerator implements TopicGenerationProvider {
  readonly descriptor = { id: "local-topic-generator", displayName: "Deterministic local topic generator", costClass: "LOCAL" as const, enabled: true };
  async invoke(call: { input: ProviderTopicGenerationRequest }): Promise<{ candidates: TopicGenerationProposal[] }> {
    const result: TopicGenerationProposal[] = []; const requested = Math.max(1, Math.min(50, call.input.count)); const plan = pillarPlanFor(call.input.contentPillars, requested); const offset = [...(call.input.seed ?? "default")].reduce((sum, character) => sum + character.charCodeAt(0), 0);
    for (let index = 0; index < requested; index += 1) {
      const pillar = plan[(index + offset) % plan.length]!;
      const subject = subjects[pillar][(index * 3 + offset) % subjects[pillar].length]!; const title = titlePatterns[(index + offset) % titlePatterns.length]!(subject);
      result.push({ title, alternateTitles: [`The Secret Cost of ${subject}`, `Why ${subject} Makes Perfect Business Sense`], contentPillar: pillar, angle: mechanisms[(index + offset) % mechanisms.length]!, hook: `${subject.replace(/^./, (letter) => letter.toUpperCase())} looks ordinary until its hidden incentives are exposed.`, whyInteresting: `A familiar system reveals an unexpected business trade-off with broad everyday relevance.`, targetViewer: "Curious English-speaking viewers interested in business systems", evergreenScore: 65 + ((index * 7 + offset) % 25), viralPotential: 60 + ((index * 11 + offset) % 30), curiosityScore: 68 + ((index * 13 + offset) % 25), audienceSize: 60 + ((index * 5 + offset) % 30), businessValue: 65 + ((index * 9 + offset) % 25), visualPotential: 60 + ((index * 17 + offset) % 30), competitionRisk: 20 + ((index * 3 + offset) % 35), researchDifficulty: 35 + ((index * 5 + offset) % 45), generationRationale: `Uses the ${pillarLabels[pillar]} pillar and a hidden-mechanism framing without relying on external research.` });
    }
    return { candidates: result };
  }
}

const asContentPillar = (value: string): ContentPillar => { if (!contentPillars.includes(value as ContentPillar)) throw new FactoryError("INVALID_CONTENT_PILLAR", `Unknown content pillar: ${value}`); return value as ContentPillar; };
const asPayloadString = (payload: Metadata, key: string): string => { const value = payload[key]; if (typeof value !== "string") throw new FactoryError("INVALID_JOB_PAYLOAD", `Missing ${key} in topic generation job`); return value; };
const asPayloadNumber = (payload: Metadata, key: string): number => { const value = payload[key]; if (typeof value !== "number") throw new FactoryError("INVALID_JOB_PAYLOAD", `Missing ${key} in topic generation job`); return value; };
const asPayloadPillars = (payload: Metadata): ContentPillar[] => { const value = payload.contentPillars; if (!Array.isArray(value) || value.length === 0 || !value.every((pillar) => typeof pillar === "string")) throw new FactoryError("INVALID_JOB_PAYLOAD", "Missing content pillars in topic generation job"); return value.map(asContentPillar); };

export class TopicGenerationHandler implements JobHandler {
  readonly stage = TOPIC_GENERATION_STAGE;
  constructor(private readonly database: SqliteDatabase, private readonly provider: TopicGenerationProvider, private readonly gate: ProviderPolicyGate, private readonly weights: TopicScoringWeights = defaultTopicScoringWeights) {}
  async execute(job: PipelineJob): Promise<Metadata> {
    const batchId = asPayloadString(job.payload, "batchId"); const channelId = asPayloadString(job.payload, "channelId"); const count = asPayloadNumber(job.payload, "count"); const contentPillarsForJob = asPayloadPillars(job.payload);
    const existingInBatch = this.database.listTopicCandidates({ batchId });
    if (existingInBatch.length) return { batchId, generatedCount: existingInBatch.length, duplicateRiskCount: existingInBatch.filter((candidate) => candidate.duplicatePenalty > 0).length, reused: true };
    this.database.recordActivity({ projectId: job.projectId, eventType: "IDEA_GENERATION_STARTED", message: `Idea generation started for ${count} candidates`, metadata: { batchId, count } });
    const response = await this.gate.invoke(this.provider, { projectId: job.projectId, operation: "topic-generation", input: { count, contentPillars: contentPillarsForJob, seed: batchId }, metadata: { batchId } });
    const earlierCandidates = this.database.listTopicCandidates({ channelId }); const persisted: TopicCandidate[] = [];
    this.database.transaction(() => {
      for (const proposal of response.candidates.slice(0, count)) {
        const contentPillar = asContentPillar(proposal.contentPillar); const roughCandidate = { id: "", projectId: null, title: proposal.title, contentPillar, angle: proposal.angle };
        const duplicate = findBestDuplicate(roughCandidate, [...earlierCandidates, ...persisted]); const score = scoreTopic(proposal, this.weights);
        const candidate = this.database.createTopicCandidate({ channelId, projectId: job.projectId, batchId, title: proposal.title, alternateTitles: proposal.alternateTitles, contentPillar, angle: proposal.angle, hook: proposal.hook, whyInteresting: proposal.whyInteresting, targetViewer: proposal.targetViewer, evergreenScore: proposal.evergreenScore, viralPotential: proposal.viralPotential, curiosityScore: proposal.curiosityScore, audienceSize: proposal.audienceSize, businessValue: proposal.businessValue, visualPotential: proposal.visualPotential, competitionRisk: proposal.competitionRisk, researchDifficulty: proposal.researchDifficulty, overallScore: clamp(score.overallScore - duplicate.penalty), generationRationale: proposal.generationRationale, ...(duplicate.candidateId !== null ? { duplicateOfCandidateId: duplicate.candidateId } : {}), ...(duplicate.projectId !== null ? { duplicateOfProjectId: duplicate.projectId } : {}), duplicateSimilarity: duplicate.similarity, duplicatePenalty: duplicate.penalty, metadata: { weightedScore: score.weightedScore, genericTitlePenalty: score.genericTitlePenalty, curiosityMechanismReward: score.curiosityMechanismReward } satisfies Metadata });
        persisted.push(candidate);
      }
      const duplicateRiskCount = persisted.filter((candidate) => candidate.duplicatePenalty > 0).length;
      this.database.recordActivity({ projectId: job.projectId, eventType: "IDEAS_GENERATED", message: `${persisted.length} topic candidates generated`, metadata: { batchId, count: persisted.length } });
      this.database.recordActivity({ projectId: job.projectId, eventType: "IDEAS_SCORED", message: `Scoring completed; ${duplicateRiskCount} duplicate risks detected`, metadata: { batchId, duplicateRiskCount } });
    });
    return { batchId, generatedCount: persisted.length, duplicateRiskCount: persisted.filter((candidate) => candidate.duplicatePenalty > 0).length };
  }
}

export class TopicDiscoveryService {
  constructor(private readonly database: SqliteDatabase, private readonly jobs: JobService = new JobService(database)) {}
  enqueueGeneration(request: TopicGenerationRequest): TopicGenerationEnqueueResult {
    const count = request.count ?? 20; if (!Number.isInteger(count) || count < 1 || count > 50) throw new FactoryError("INVALID_TOPIC_COUNT", "Topic candidate count must be between 1 and 50");
    const project = this.database.getProject(request.projectId); if (project.channelId !== request.channelId) throw new FactoryError("CHANNEL_PROJECT_MISMATCH", "Topic generation project belongs to a different channel");
    const contentPillarsForJob = [...(request.contentPillars ?? defaultContentPillars)]; if (!contentPillarsForJob.length) throw new FactoryError("INVALID_CONTENT_PILLAR", "At least one content pillar is required");
    contentPillarsForJob.forEach((pillar) => asContentPillar(pillar)); const batchId = `topic_batch_${request.idempotencyKey}`;
    const job = this.jobs.enqueue({ projectId: request.projectId, stage: TOPIC_GENERATION_STAGE, idempotencyKey: request.idempotencyKey, payload: { batchId, channelId: request.channelId, count, contentPillars: contentPillarsForJob } });
    return { job, batchId: typeof job.payload.batchId === "string" ? job.payload.batchId : batchId };
  }
  approveCandidate(candidateId: string, actor = "user"): TopicCandidate {
    const candidate = this.database.getTopicCandidate(candidateId); if (candidate.status !== "GENERATED") throw new FactoryError("TOPIC_NOT_APPROVABLE", "Only generated topic candidates can be approved", { candidateId, status: candidate.status }); if (!candidate.projectId) throw new FactoryError("TOPIC_MISSING_PROJECT", "Topic candidate has no project context", { candidateId });
    return this.database.transaction(() => { const approved = this.database.updateTopicCandidateStatus(candidateId, "APPROVED"); this.database.setProjectTopic(candidate.projectId!, approved.title, approved.id); this.database.recordActivity({ projectId: candidate.projectId!, eventType: "TOPIC_APPROVED", message: `Candidate approved: ${approved.title}`, actor, metadata: { candidateId: approved.id, batchId: approved.batchId } }); return approved; });
  }
  rejectCandidate(candidateId: string, actor = "user"): TopicCandidate {
    const candidate = this.database.getTopicCandidate(candidateId); if (candidate.status !== "GENERATED") throw new FactoryError("TOPIC_NOT_REJECTABLE", "Only generated topic candidates can be rejected", { candidateId, status: candidate.status });
    return this.database.transaction(() => { const rejected = this.database.updateTopicCandidateStatus(candidateId, "REJECTED"); if (rejected.projectId) this.database.recordActivity({ projectId: rejected.projectId, eventType: "TOPIC_REJECTED", message: `Candidate rejected: ${rejected.title}`, actor, metadata: { candidateId: rejected.id, batchId: rejected.batchId } }); return rejected; });
  }
  regenerateCandidate(candidateId: string, actor = "user"): TopicGenerationEnqueueResult {
    const candidate = this.database.getTopicCandidate(candidateId); if (candidate.status !== "GENERATED") throw new FactoryError("TOPIC_NOT_REGENERABLE", "Only generated topic candidates can be regenerated", { candidateId, status: candidate.status }); if (!candidate.projectId) throw new FactoryError("TOPIC_MISSING_PROJECT", "Topic candidate has no project context", { candidateId });
    this.database.transaction(() => { this.database.updateTopicCandidateStatus(candidateId, "SUPERSEDED"); this.database.recordActivity({ projectId: candidate.projectId!, eventType: "TOPIC_REGENERATE_REQUESTED", message: `Regeneration requested for: ${candidate.title}`, actor, metadata: { candidateId } }); });
    return this.enqueueGeneration({ projectId: candidate.projectId, channelId: candidate.channelId, count: 1, contentPillars: [candidate.contentPillar], idempotencyKey: `topic-regenerate:${candidate.id}:${candidate.version}:${createId("request")}` });
  }
}
