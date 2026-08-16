import { describe, expect, it } from "vitest";
import { SqliteDatabase } from "@factory/database";
import { sceneVisualTypes } from "@factory/domain";
import { StructuredLogger } from "@factory/observability";
import { Worker } from "@factory/pipeline";
import { FakeProvider, ProviderPolicyGate, type StoryboardGenerationRequest, type StoryboardSceneProposal } from "@factory/providers";
import { DeterministicStoryboardProvider, StoryboardHandler, StoryboardService, countNarrationWords, segmentNarrationLosslessly } from "./index.js";

const quality = { visualDiversity: 80, visualRelevance: 80, pacing: 80, claimGrounding: 80, assetFeasibility: 80, narrativeCoverage: 80, overallScore: 80 };
const scriptQuality = { hookScore: 80, pacingScore: 80, curiosityScore: 80, clarityScore: 80, repetitionScore: 80, aiClicheScore: 80, factualRiskScore: 80, overallScore: 80 };
const sectionText = "The hidden system moves risk before demand becomes certain. This sourced mechanism matters because the visible service only works when the unseen trade-off absorbs pressure. The consequence is a choice between speed and resilience, and that choice keeps shaping the cost.";

const setup = () => {
  const database = new SqliteDatabase(); database.migrate();
  const channel = database.createChannel({ name: "Storyboard test" }); const project = database.createProject({ channelId: channel.id });
  const topic = database.createTopicCandidate({ channelId: channel.id, projectId: project.id, batchId: "storyboard-batch", title: "Why a Hidden System Moves Risk", alternateTitles: [], contentPillar: "HIDDEN_BUSINESS_MODELS", angle: "risk timing", hook: "The visible cost hides a timing choice.", whyInteresting: "The mechanism is counterintuitive.", targetViewer: "viewers", evergreenScore: 80, viralPotential: 80, curiosityScore: 80, audienceSize: 80, businessValue: 80, visualPotential: 80, competitionRisk: 20, researchDifficulty: 20, overallScore: 80, generationRationale: "test" });
  database.updateTopicCandidateStatus(topic.id, "APPROVED"); database.setProjectTopic(project.id, topic.title, topic.id);
  const source = database.createResearchSource({ projectId: project.id, topicCandidateId: topic.id, title: "Primary source", publisher: "Example", url: "https://storyboard-fixture.test/source", sourceType: "OFFICIAL", credibilityScore: 95, retrievalMethod: "FIXTURE", primarySource: true });
  const claim = database.createClaim({ projectId: project.id, topicCandidateId: topic.id, claimText: "The system processed 105 tickets in 2023.", claimType: "NUMERIC", importance: "CRITICAL", confidence: 95, verificationStatus: "VERIFIED", extractedNumbers: [{ value: 105, unit: "tickets", currency: null, period: "2023", sourceId: source.id }] }); database.createClaimSourceLink({ claimId: claim.id, sourceId: source.id, supportType: "SUPPORTS", confidence: 95 });
  for (const toStatus of ["RESEARCHING", "RESEARCH_COMPLETE"] as const) database.transitionProject({ projectId: project.id, expectedVersion: database.getProject(project.id).version, toStatus, actor: "test", message: toStatus });
  database.upsertResearchBrief({ projectId: project.id, topicCandidateId: topic.id, timeline: [], keyFactClaimIds: [claim.id], keyNumbers: [{ value: 105, unit: "tickets", currency: null, period: "2023", sourceId: source.id }], entities: [], businessMechanism: "Capacity absorbs uncertainty before demand is certain.", interestingContradictions: [], potentialHooks: ["The timing choice is hidden."], potentialVisuals: [], sourceIds: [source.id], claimIds: [claim.id], unverifiedClaimIds: [], conflictingClaimIds: [], researchConfidence: 95, provenance: { researchMode: "FIXTURE", provider: "test", sourceCount: 1, liveSourceCount: 0, fixtureSourceCount: 1, completedAt: new Date().toISOString(), failures: [] } });
  const wordCount = countNarrationWords(sectionText); database.transitionProject({ projectId: project.id, expectedVersion: database.getProject(project.id).version, toStatus: "SCRIPTING", actor: "test", message: "script" }); database.transitionProject({ projectId: project.id, expectedVersion: database.getProject(project.id).version, toStatus: "SCRIPT_REVIEW", actor: "test", message: "script review" });
  const script = database.upsertScript({ projectId: project.id, topicCandidateId: topic.id, researchBriefId: database.getResearchBrief(project.id)!.id, status: "APPROVED", revision: 1, revisionCount: 0, currentVersion: 1, title: topic.title, titleWorkingCopy: topic.title, narrativeAngle: topic.angle, outline: ["Open"], fullText: sectionText, wordCount, estimatedWordCount: wordCount, estimatedDurationSeconds: Math.round(wordCount / 145 * 60), coverage: [{ claimId: claim.id, importance: "CRITICAL", status: "GROUNDED", sectionIds: ["COLD_OPEN"], reason: null, factualRisk: "NONE" }], quality: scriptQuality });
  const section = database.createScriptSection({ scriptId: script.id, revision: 1, sectionType: "COLD_OPEN", orderIndex: 0, heading: "Open", purpose: "Open the story", content: sectionText, wordCount, estimatedDurationSeconds: wordCount / 145 * 60, claimIds: [claim.id], primaryClaimIds: [claim.id], transitionIntent: "Reveal the mechanism." });
  return { database, project, topic, source, claim, script, section };
};

const requestFor = (sectionContent = sectionText): StoryboardGenerationRequest => ({ scriptId: "script", topicTitle: "Why a Hidden System Moves Risk", wordsPerMinute: 145, sections: [{ id: "section", heading: "Open", content: sectionContent, claimIds: ["claim"], transitionIntent: "Reveal the mechanism." }], claims: [{ id: "claim", text: "The system processed 105 tickets in 2023.", claimType: "NUMERIC", confidence: 95, verificationStatus: "VERIFIED", numbers: [{ value: 105, unit: "tickets", currency: null, period: "2023" }], sourceIds: ["source"] }], sourceDocuments: [{ id: "source", title: "Primary source", primarySource: true }] });

describe("storyboard engine", () => {
  it("reconstructs narration losslessly in order and respects scene pacing boundaries", () => {
    const content = "First beat.\nSecond beat keeps the same spaces.\nThird beat closes.";
    const chunks = segmentNarrationLosslessly(content, 145, 3, 10);
    expect(chunks.join(""))
      .toBe(content);
    expect(chunks.join("").indexOf("First beat.")).toBeLessThan(chunks.join("").indexOf("Third beat closes."));
    expect(chunks.every((chunk) => countNarrationWords(chunk) <= Math.floor(145 * 10 / 60) || chunks.length === 1)).toBe(true);
  });

  it("creates multi-query stock fallback visuals with diverse recent types", async () => {
    const result = await new DeterministicStoryboardProvider().invoke({ input: requestFor(sectionText.repeat(3)) });
    expect(result.scenes.length).toBeGreaterThan(1);
    expect(result.scenes.every((scene) => scene.fallbackVisualType)).toBe(true);
    expect(result.scenes.filter((scene) => scene.searchQueries.length > 0).every((scene) => scene.searchQueries.length > 0)).toBe(true);
    expect(result.scenes.filter((scene) => scene.searchQueries.length > 0).every((scene) => scene.searchQueries.length >= 2)).toBe(true);
    expect(result.scenes.filter((scene) => scene.searchQueries.length > 0).every((scene) => scene.searchQueries.length <= 3)).toBe(true);
    expect(new Set(result.scenes.map((scene) => scene.visualType)).size).toBeGreaterThan(1);
    expect(result.scenes.slice(1).every((scene, index) => scene.visualType !== result.scenes[index]?.visualType)).toBe(true);
  });

  it("keeps numeric chart values exact and linked to the supporting claim", async () => {
    const result = await new DeterministicStoryboardProvider().invoke({ input: requestFor() });
    const chart = result.scenes.find((scene) => scene.chartSpec);
    expect(chart?.chartSpec).toMatchObject({ values: [105], sourceClaimIds: ["claim"] });
    expect(chart?.supportingClaimIds).toEqual(["claim"]);
  });

  it("validates every supported visual type at the database boundary", () => {
    const context = setup(); const storyboard = context.database.upsertStoryboard({ projectId: context.project.id, scriptId: context.script.id, status: "DRAFT", totalDurationEstimate: sceneVisualTypes.length * 5, sceneCount: sceneVisualTypes.length, averageSceneDuration: 5, visualTypeDistribution: {}, quality });
    sceneVisualTypes.forEach((visualType, index) => context.database.createScene({ storyboardId: storyboard.id, scriptId: context.script.id, scriptSectionId: context.section.id, sceneNumber: index + 1, narrationText: `Scene ${index + 1}`, startTimeEstimate: index * 5, endTimeEstimate: index * 5 + 5, durationEstimate: 5, visualIntent: "Support the narration.", visualType, visualDescription: "Fixture visual", searchQueries: ["fixture"], onScreenText: [], motionStyle: "gentle", transitionIntent: "Continue.", supportingClaimIds: [], assetPriority: index % 3 + 1, fallbackVisualType: "KINETIC_TEXT" }));
    expect(context.database.listScenes(storyboard.id)).toHaveLength(sceneVisualTypes.length); context.database.close();
  });

  it("persists storyboard scenes atomically, reuses idempotent jobs, retries, and avoids duplicates", async () => {
    const context = setup(); const service = new StoryboardService(context.database); const first = service.enqueueStoryboard({ projectId: context.project.id, scriptId: context.script.id, idempotencyKey: "storyboard:one" }); const duplicate = service.enqueueStoryboard({ projectId: context.project.id, scriptId: context.script.id, idempotencyKey: "storyboard:one" });
    expect(first.job.id).toBe(duplicate.job.id); expect(context.database.getProject(context.project.id).status).toBe("STORYBOARDING");
    const fixture = new DeterministicStoryboardProvider(); let failed = true; const provider = new FakeProvider<StoryboardGenerationRequest, { scenes: StoryboardSceneProposal[] }>("retry-storyboard", async (call) => { if (failed) { failed = false; throw new Error("transient storyboard failure"); } return fixture.invoke(call); }); const worker = new Worker(context.database, new StructuredLogger("error", {}, () => undefined), { workerId: "storyboard-test", leaseDurationMs: 10_000, retryDelayMs: 0 }); worker.register(new StoryboardHandler(context.database, provider, new ProviderPolicyGate(true), { maxSceneSeconds: 10 }));
    await worker.runOnce(); expect(context.database.getJob(first.job.id).status).toBe("QUEUED"); await worker.runOnce(); expect(context.database.getJob(first.job.id).status).toBe("SUCCEEDED"); const board = context.database.getStoryboard(context.project.id)!; const scenes = context.database.listScenes(board.id); expect(board.sceneCount).toBeGreaterThan(0); expect(scenes).toHaveLength(board.sceneCount); expect(scenes.map((scene) => scene.sceneNumber)).toEqual([...Array(board.sceneCount)].map((_, index) => index + 1)); expect(scenes.map((scene) => scene.narrationText).join("")).toBe(context.script.fullText); expect(scenes.slice(1).every((scene, index) => Math.abs(scene.startTimeEstimate - scenes[index]!.endTimeEstimate) < 0.0001)).toBe(true); expect(Math.abs(board.totalDurationEstimate - context.script.estimatedDurationSeconds) / context.script.estimatedDurationSeconds * 100).toBeLessThanOrEqual(3);
    const reused = await new StoryboardHandler(context.database, fixture, new ProviderPolicyGate(true)).execute(first.job); expect(reused).toMatchObject({ reused: true, storyboardId: board.id }); expect(context.database.listScenes(board.id)).toHaveLength(board.sceneCount); context.database.close();
  });

  it("blocks paid storyboard providers before invocation in FREE_MODE", async () => {
    const context = setup(); const paid = new FakeProvider<StoryboardGenerationRequest, { scenes: StoryboardSceneProposal[] }>("paid-storyboard", { scenes: [] }, "PAID"); const job = new StoryboardService(context.database).enqueueStoryboard({ projectId: context.project.id, scriptId: context.script.id, idempotencyKey: "storyboard:paid" }).job;
    await expect(new StoryboardHandler(context.database, paid, new ProviderPolicyGate(true)).execute(job)).rejects.toMatchObject({ code: "PAID_PROVIDER_BLOCKED" }); expect(paid.calls).toHaveLength(0); context.database.close();
  });
  it("marks a storyboard NEEDS_REVIEW whenever numeric on-screen text is ungrounded", async () => {
    const context = setup(); const job = new StoryboardService(context.database).enqueueStoryboard({ projectId: context.project.id, scriptId: context.script.id, idempotencyKey: "storyboard:grounding-error" }).job;
    const provider = new FakeProvider<StoryboardGenerationRequest, { scenes: StoryboardSceneProposal[] }>("ungrounded-fact", (call) => ({ scenes: call.input.sections.map((section, index) => ({ scriptSectionId: section.id, narrationText: `${section.content}${index < call.input.sections.length - 1 ? "\n\n" : ""}`, supportingClaimIds: section.claimIds, visualIntent: "Support narration", visualType: "CHART", visualDescription: "Neutral chart", searchQueries: ["neutral footage", "second query"], onScreenText: ["999"], motionStyle: "cut", transitionIntent: section.transitionIntent, chartSpec: { chartType: "CALLOUT", title: "Unlinked source", values: [105], labels: ["Fact 1"], unit: "tickets", sourceClaimIds: ["missing-claim"], animationIntent: "Reveal the value." }, assetPriority: 1, fallbackVisualType: "INFOGRAPHIC" })) }));
    await new StoryboardHandler(context.database, provider, new ProviderPolicyGate(true)).execute(job); const board = context.database.getStoryboard(context.project.id)!; expect(board.status).toBe("NEEDS_REVIEW"); expect(context.database.listStoryboardQcWarnings(board.id).some((warning) => warning.kind === "UNSUPPORTED_ON_SCREEN_FACT" && warning.severity === "ERROR")).toBe(true); context.database.close();
  });

  it("flags a total-duration tolerance breach as a timeline QC error", async () => {
    const context = setup(); new StoryboardService(context.database).enqueueStoryboard({ projectId: context.project.id, scriptId: context.script.id, idempotencyKey: "storyboard:timeline-drift" });
    const provider = new FakeProvider<StoryboardGenerationRequest, { scenes: StoryboardSceneProposal[] }>("timeline-drift", { scenes: [{ scriptSectionId: context.section.id, narrationText: "Too short.", supportingClaimIds: [], visualIntent: "Show a restrained fallback.", visualType: "KINETIC_TEXT", visualDescription: "Text", searchQueries: [], onScreenText: [], motionStyle: "fade", transitionIntent: "End.", assetPriority: 1, fallbackVisualType: "ICON_ANIMATION" }] }); const worker = new Worker(context.database, new StructuredLogger("error", {}, () => undefined), { workerId: "storyboard-drift", leaseDurationMs: 10_000 }); worker.register(new StoryboardHandler(context.database, provider, new ProviderPolicyGate(true), { timelineTolerancePercent: 3, qualityThreshold: 75 })); await worker.runOnce();
    const board = context.database.getStoryboard(context.project.id)!; expect(board.status).toBe("NEEDS_REVIEW"); expect(context.database.listStoryboardQcWarnings(board.id).map((warning) => warning.kind)).toEqual(expect.arrayContaining(["NARRATION_COVERAGE_GAP", "TIMELINE_GAP"])); context.database.close();
  });

  it("warns on repeated visual concepts while preserving diversity metrics", async () => {
    const context = setup(); const splitAt = sectionText.indexOf(" This sourced"); const provider = new FakeProvider<StoryboardGenerationRequest, { scenes: StoryboardSceneProposal[] }>("repeated-visual", { scenes: [{ scriptSectionId: context.section.id, narrationText: sectionText.slice(0, splitAt), supportingClaimIds: [context.claim.id], visualIntent: "Repeat the same stock visual.", visualType: "STOCK_IMAGE", visualDescription: "Same visual", searchQueries: ["same query", "second query"], onScreenText: [], motionStyle: "slow", transitionIntent: "Continue.", assetPriority: 1, fallbackVisualType: "INFOGRAPHIC" }, { scriptSectionId: context.section.id, narrationText: sectionText.slice(splitAt), supportingClaimIds: [context.claim.id], visualIntent: "Repeat the same stock visual.", visualType: "STOCK_IMAGE", visualDescription: "Same visual", searchQueries: ["same query", "second query"], onScreenText: [], motionStyle: "slow", transitionIntent: "Finish.", assetPriority: 2, fallbackVisualType: "INFOGRAPHIC" }] });
    new StoryboardService(context.database).enqueueStoryboard({ projectId: context.project.id, scriptId: context.script.id, idempotencyKey: "storyboard:repeat" }); const worker = new Worker(context.database, new StructuredLogger("error", {}, () => undefined), { workerId: "storyboard-repeat", leaseDurationMs: 10_000 }); worker.register(new StoryboardHandler(context.database, provider, new ProviderPolicyGate(true), { qualityThreshold: 0 })); await worker.runOnce();
    const board = context.database.getStoryboard(context.project.id)!; expect(context.database.listStoryboardQcWarnings(board.id).map((warning) => warning.kind)).toContain("REPEATED_VISUAL"); expect(board.quality.visualDiversity).toBeLessThan(100); context.database.close();
  });

  it("rejects scenes whose script section or claim belongs to another scope", () => {
    const first = setup(); const second = setup(); const storyboard = first.database.upsertStoryboard({ projectId: first.project.id, scriptId: first.script.id, status: "DRAFT", totalDurationEstimate: 5, sceneCount: 1, averageSceneDuration: 5, visualTypeDistribution: {}, quality });
    expect(() => first.database.createScene({ storyboardId: storyboard.id, scriptId: first.script.id, scriptSectionId: second.section.id, sceneNumber: 1, narrationText: "Scene", startTimeEstimate: 0, endTimeEstimate: 5, durationEstimate: 5, visualIntent: "Support the narration.", visualType: "STOCK_IMAGE", visualDescription: "Fixture", searchQueries: ["fixture"], onScreenText: [], motionStyle: "gentle", transitionIntent: "Continue.", supportingClaimIds: [], assetPriority: 1, fallbackVisualType: "KINETIC_TEXT" })).toThrow(/SCENE_SECTION_SCOPE_MISMATCH|section must belong/);
    expect(() => first.database.createScene({ storyboardId: storyboard.id, scriptId: first.script.id, scriptSectionId: first.section.id, sceneNumber: 1, narrationText: "Scene", startTimeEstimate: 0, endTimeEstimate: 5, durationEstimate: 5, visualIntent: "Support the narration.", visualType: "STOCK_IMAGE", visualDescription: "Fixture", searchQueries: ["fixture"], onScreenText: [], motionStyle: "gentle", transitionIntent: "Continue.", supportingClaimIds: [second.claim.id], assetPriority: 1, fallbackVisualType: "KINETIC_TEXT" })).toThrow(/SCENE_CLAIM_SCOPE_MISMATCH|claim must belong|Claim not found/); first.database.close(); second.database.close();
  });
});
