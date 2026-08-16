import { describe, expect, it } from "vitest";
import { SqliteDatabase } from "@factory/database";
import { StructuredLogger } from "@factory/observability";
import { Worker } from "@factory/pipeline";
import { FakeProvider, ProviderPolicyGate, type TopicGenerationRequest } from "@factory/providers";
import { DeterministicTopicGenerator, TopicDiscoveryService, TopicGenerationHandler, compareTopicSimilarity, curiosityRewardFor, defaultContentPillars, findBestDuplicate, genericTitlePenaltyFor, scoreTopic } from "./index.js";

const proposal = (title = "Why Nobody Fixes Empty Container Routes") => ({
  title, alternateTitles: ["The hidden cost of empty container routes"], contentPillar: "GLOBAL_SYSTEMS", angle: "the hidden bet behind", hook: "An ordinary route hides a costly incentive.", whyInteresting: "It turns a familiar system into a mystery.", targetViewer: "Business-curious viewers", evergreenScore: 80, viralPotential: 76, curiosityScore: 88, audienceSize: 74, businessValue: 73, visualPotential: 82, competitionRisk: 30, researchDifficulty: 50, generationRationale: "Test proposal"
});

describe("topic scoring", () => {
  it("normalizes configured weighted factors and treats competition as a negative factor", () => {
    const lowCompetition = scoreTopic(proposal());
    const highCompetition = scoreTopic({ ...proposal(), competitionRisk: 90 });
    expect(lowCompetition.overallScore).toBeGreaterThan(highCompetition.overallScore);
    expect(lowCompetition.overallScore).toBeLessThanOrEqual(100);
    expect(lowCompetition.overallScore).toBeGreaterThanOrEqual(0);
  });
  it("honors custom weights", () => {
    const score = scoreTopic(proposal(), { viralPotential: 0, curiosity: 100, audienceSize: 0, evergreen: 0, visual: 0, businessValue: 0, competition: 0 });
    expect(score.weightedScore).toBe(88);
  });
  it("penalizes generic titles and rewards curiosity mechanisms", () => {
    expect(genericTitlePenaltyFor("How Shipping Insurance Works")).toBeGreaterThan(0);
    expect(genericTitlePenaltyFor("Why Nobody Fixes Empty Container Routes")).toBe(0);
    expect(curiosityRewardFor("Why Nobody Fixes the Hidden Billion-Dollar Mistake")).toBeGreaterThan(0);
  });
});

describe("duplicate detection", () => {
  const prior = { id: "prior", projectId: "project_prior", title: "Why Empty Containers Travel Around the World", contentPillar: "GLOBAL_SYSTEMS" as const, angle: "hidden logistics incentive" };
  it("matches normalized titles exactly and applies a duplicate penalty", () => {
    expect(compareTopicSimilarity({ ...prior, id: "new", title: "why empty containers travel around the world!" }, prior)).toMatchObject({ similarity: 100, penalty: 30, candidateId: "prior" });
  });
  it("uses token/phrase/category-angle overlap for near duplicates", () => {
    const match = findBestDuplicate({ ...prior, id: "new", title: "Why Empty Containers Travel Worldwide" }, [prior]);
    expect(match.similarity).toBeGreaterThan(45);
    expect(match.candidateId).toBe("prior");
  });
});

describe("local topic generation", () => {
  it("uses the configured default channel pillar mix for a 20-idea batch", async () => {
    const generated = await new DeterministicTopicGenerator().invoke({ input: { count: 20, contentPillars: [...defaultContentPillars], seed: "distribution" } });
    const counts = generated.candidates.reduce<Record<string, number>>((result, candidate) => ({ ...result, [candidate.contentPillar]: (result[candidate.contentPillar] ?? 0) + 1 }), {});
    expect(counts).toMatchObject({ HIDDEN_BUSINESS_MODELS: 7, GLOBAL_SYSTEMS: 5, CORPORATE_MYSTERY: 5, WEIRD_ECONOMICS: 3 });
  });
  it("keeps FREE_MODE provider protection in the topic-generation path", async () => {
    const paid = new FakeProvider<TopicGenerationRequest, { candidates: [] }>("paid-topic-model", { candidates: [] }, "PAID");
    await expect(new ProviderPolicyGate(true).invoke(paid, { projectId: "project", operation: "topic-generation", input: { count: 1, contentPillars: ["GLOBAL_SYSTEMS"] } })).rejects.toMatchObject({ code: "PAID_PROVIDER_BLOCKED" });
    expect(paid.calls).toHaveLength(0);
  });
});

describe("topic discovery persistence and jobs", () => {
  const setup = () => {
    const database = new SqliteDatabase(); database.migrate(); const channel = database.createChannel({ name: "Cinematic Business Mystery" }); const project = database.createProject({ channelId: channel.id });
    const service = new TopicDiscoveryService(database); const worker = new Worker(database, new StructuredLogger("error", {}, () => undefined), { workerId: "test-worker", leaseDurationMs: 10_000 });
    worker.register(new TopicGenerationHandler(database, new DeterministicTopicGenerator(), new ProviderPolicyGate(true)));
    return { database, channel, project, service, worker };
  };
  it("persists scored candidates through an idempotent worker job and records activity", async () => {
    const { database, channel, project, service, worker } = setup();
    const first = service.enqueueGeneration({ projectId: project.id, channelId: channel.id, count: 3, idempotencyKey: "ideas:one" });
    const duplicate = service.enqueueGeneration({ projectId: project.id, channelId: channel.id, count: 3, idempotencyKey: "ideas:one" });
    expect(duplicate.job.id).toBe(first.job.id);
    await worker.runOnce();
    const candidates = database.listTopicCandidates({ batchId: first.batchId });
    expect(candidates).toHaveLength(3);
    expect(candidates[0]).toMatchObject({ status: "GENERATED", projectId: project.id });
    expect(database.listActivity(project.id).map((entry) => entry.eventType)).toEqual(expect.arrayContaining(["IDEA_GENERATION_STARTED", "IDEAS_GENERATED", "IDEAS_SCORED"]));
    database.close();
  });
  it("approves, rejects and regenerates candidates while keeping an approved topic on its project", async () => {
    const { database, channel, project, service, worker } = setup();
    const generation = service.enqueueGeneration({ projectId: project.id, channelId: channel.id, count: 3, idempotencyKey: "ideas:actions" }); await worker.runOnce();
    const [first, second, third] = database.listTopicCandidates({ batchId: generation.batchId }); if (!first || !second || !third) throw new Error("fixture candidates missing");
    const approved = service.approveCandidate(first.id); const rejected = service.rejectCandidate(second.id);
    expect(approved.status).toBe("APPROVED"); expect(rejected.status).toBe("REJECTED"); expect(database.getProject(project.id).title).toBe(first.title);
    expect(() => service.approveCandidate(first.id)).toThrow(/Only generated/);
    const regenerated = service.regenerateCandidate(third.id);
    expect(regenerated.job.status).toBe("QUEUED");
    expect(database.getTopicCandidate(third.id).status).toBe("SUPERSEDED");
    database.close();
  });
});
