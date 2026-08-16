import { defaultScriptQualityWeights, type ScriptQualityWeights } from "@factory/config";
import { type SqliteDatabase } from "@factory/database";
import { type Claim, type PipelineJob, type Script, type ScriptClaimCoverage, type ScriptQualityScores, type ScriptReviewFinding, type ScriptSectionType } from "@factory/domain";
import { type JobHandler, JobService } from "@factory/pipeline";
import { type ProviderCall, type ProviderPolicyGate, type ScriptProviderClaim, type ScriptProviderSection, type ScriptReviewerProvider, type ScriptReviewRequest, type ScriptReviewResult, type ScriptWriterProvider, type ScriptWritingRequest, type ScriptWritingResult } from "@factory/providers";
import { FactoryError, type Metadata } from "@factory/shared";

export const SCRIPT_GENERATION_STAGE = "SCRIPT_GENERATE";
export const scriptSectionPlan: ReadonlyArray<{ sectionType: ScriptSectionType; heading: string; purpose: string; transitionIntent: string }> = [
  { sectionType: "COLD_OPEN", heading: "The hidden bet", purpose: "Open with a concrete contradiction and a curiosity gap.", transitionIntent: "Reveal why the apparent contradiction exists." },
  { sectionType: "SETUP", heading: "The system everyone sees", purpose: "Name the familiar system and its stakes.", transitionIntent: "Move from observation to the hidden mechanism." },
  { sectionType: "CONTEXT", heading: "How the incentives formed", purpose: "Give only the history needed to understand the mechanism.", transitionIntent: "Escalate from background to pressure." },
  { sectionType: "ESCALATION", heading: "Where the pressure builds", purpose: "Show the cost, trade-off, or conflict.", transitionIntent: "Turn pressure into the core explanation." },
  { sectionType: "CORE_EXPLANATION", heading: "The mechanism underneath", purpose: "Explain the business mechanism in plain English.", transitionIntent: "Prepare the reversal or reveal." },
  { sectionType: "TWIST_REVEAL", heading: "The part that changes the story", purpose: "Deliver the counterintuitive implication.", transitionIntent: "Connect the reveal to consequences." },
  { sectionType: "CONSEQUENCES", heading: "Who pays for the system", purpose: "Show operational and human consequences.", transitionIntent: "Resolve the central question." },
  { sectionType: "RESOLUTION", heading: "Why it keeps happening", purpose: "Resolve the apparent paradox without overclaiming.", transitionIntent: "Land the final takeaway." },
  { sectionType: "FINAL_TAKEAWAY", heading: "What the system really sells", purpose: "End on a concise, earned insight.", transitionIntent: "End." }
];

const clichePatterns = [/in today'?s fast-paced world/i, /in today'?s world/i, /but here'?s the interesting part/i, /but here'?s the thing/i, /let'?s dive in/i, /the answer may surprise you/i, /welcome back/i, /today we'?ll explore/i, /today we(?:'re| are) going to/i, /it'?s important to note/i, /this begs the question/i, /at the end of the day/i, /game changer/i, /fascinating world of/i];
const words = (value: string): string[] => value.match(/[A-Za-z0-9][A-Za-z0-9'-]*/g) ?? [];
export const countWords = (value: string): number => words(value).length;
const clamp = (value: number): number => Math.max(0, Math.min(100, Math.round(value * 100) / 100));
const supportedClaim = (claim: ScriptProviderClaim): boolean => ["VERIFIED", "SUPPORTED", "PARTIALLY_SUPPORTED"].includes(claim.verificationStatus);
const riskForClaim = (claim: ScriptProviderClaim): ScriptClaimCoverage["factualRisk"] => claim.verificationStatus === "CONFLICTING" ? "CONFLICTING" : claim.verificationStatus === "UNVERIFIED" || claim.verificationStatus === "REJECTED" ? "UNSUPPORTED" : claim.verificationStatus === "PARTIALLY_SUPPORTED" || claim.confidence < 60 ? "LOW_CONFIDENCE" : supportedClaim(claim) ? "NONE" : "LOW_CONFIDENCE";

export const analyzeScriptQuality = (fullText: string, coverage: readonly ScriptClaimCoverage[], weights: ScriptQualityWeights = defaultScriptQualityWeights): ScriptQualityScores => {
  const sentences = fullText.split(/[.!?]+/).map((value) => value.trim()).filter(Boolean);
  const sentenceLengths = sentences.map(countWords); const average = sentenceLengths.length ? sentenceLengths.reduce((sum, value) => sum + value, 0) / sentenceLengths.length : 0;
  const clicheCount = clichePatterns.reduce((sum, pattern) => sum + (pattern.test(fullText) ? 1 : 0), 0);
  const normalizedSentences = sentences.map((sentence) => sentence.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean); const duplicateSentences = normalizedSentences.length - new Set(normalizedSentences).size;
  const ngrams = normalizedSentences.flatMap((sentence) => { const tokens = sentence.split(" "); return tokens.length < 5 ? [] : tokens.slice(4).map((token, index) => `${tokens[index]} ${tokens[index + 1]} ${tokens[index + 2]} ${tokens[index + 3]} ${token}`); }); const repeatedNgrams = ngrams.length - new Set(ngrams).size;
  const openings = normalizedSentences.map((sentence) => sentence.split(" ").slice(0, 3).join(" ")); const repeatedOpenings = openings.length - new Set(openings).size;
  const initial = sentences[0] ?? ""; const hookScore = clamp((initial.length >= 45 ? 65 : 25) + (/\b(why|but|instead|never|hidden|cost|billion|million)\b/i.test(initial) ? 25 : 0) + (/\b(today|welcome|explore)\b/i.test(initial) ? -30 : 0));
  const pacingScore = clamp(100 - Math.abs(average - 18) * 3 - (sentenceLengths.some((length) => length > 42) ? 15 : 0));
  const curiosityScore = clamp(Math.min(100, 35 + (fullText.match(/\b(why|hidden|but|instead|however|question|unexpected)\b/gi)?.length ?? 0) * 4));
  const clarityScore = clamp(100 - (sentenceLengths.filter((length) => length > 32).length * 6) - (fullText.match(/\b(therefore|notwithstanding|consequently)\b/gi)?.length ?? 0) * 8);
  const repetitionScore = clamp(100 - (duplicateSentences / Math.max(1, normalizedSentences.length)) * 70 - (repeatedNgrams / Math.max(1, ngrams.length)) * 35 - (repeatedOpenings / Math.max(1, openings.length)) * 25);
  const aiClicheScore = clamp(100 - clicheCount * 25);
  const factualRiskScore = clamp(100 - coverage.filter((item) => item.factualRisk === "UNSUPPORTED").length * 35 - coverage.filter((item) => item.factualRisk === "CONFLICTING").length * 20 - coverage.filter((item) => item.factualRisk === "LOW_CONFIDENCE").length * 12);
  const denominator = (Object.values(weights) as number[]).reduce((sum, value) => sum + value, 0) || 1;
  const overallScore = clamp((hookScore * weights.hook + pacingScore * weights.pacing + curiosityScore * weights.curiosity + clarityScore * weights.clarity + repetitionScore * weights.repetition + aiClicheScore * weights.aiCliche + factualRiskScore * weights.factualRisk) / denominator);
  return { hookScore, pacingScore, curiosityScore, clarityScore, repetitionScore, aiClicheScore, factualRiskScore, overallScore };
};

export class DeterministicScriptFixtureProvider implements ScriptWriterProvider, ScriptReviewerProvider {
  readonly descriptor = { id: "deterministic-local-script-fixture", displayName: "Deterministic local script fixture", costClass: "LOCAL" as const, enabled: true };
  async invoke(call: ProviderCall<ScriptWritingRequest>): Promise<ScriptWritingResult>;
  async invoke(call: ProviderCall<ScriptReviewRequest>): Promise<ScriptReviewResult>;
  async invoke(call: ProviderCall<ScriptWritingRequest | ScriptReviewRequest>): Promise<ScriptWritingResult | ScriptReviewResult> {
    if ("targetWordCount" in call.input) return this.write(call.input);
    return this.review(call.input);
  }
  private write(input: ScriptWritingRequest): ScriptWritingResult {
    const usable = input.claims.filter(supportedClaim); const perSection = Math.max(1, Math.ceil(input.targetWordCount / scriptSectionPlan.length) - 15); const assignedClaims = scriptSectionPlan.map((): ScriptProviderClaim[] => []); usable.forEach((claim, index) => assignedClaims[index % assignedClaims.length]!.push(claim));
    const sections = scriptSectionPlan.map((plan, index) => {
      const claims = assignedClaims[index]!; const factual = claims.length ? claims.map((claim) => `${riskForClaim(claim) === "LOW_CONFIDENCE" ? " Evidence suggests that" : " Research records show that"} ${splitLongClaim(claim.text)}`).join("") : ` The available research does not support a precise number in the ${plan.heading.toLowerCase()} passage, so this part stays with the mechanism.`;
      const opening = index === 0 ? `${input.topicTitle} looks simple from the outside, yet the incentives underneath tell a different story.` : `${plan.heading} begins with a practical question: who benefits when this system keeps moving?`;
      const mechanism = index === 4 ? ` ${input.businessMechanism || "The mechanism is visible only when incentives, timing, and risk are considered together."}` : ` In ${plan.heading.toLowerCase()}, those details matter because each decision shifts risk somewhere else in the chain.`;
      const base = `${opening}${factual}${mechanism}`;
      return { sectionType: plan.sectionType, heading: plan.heading, purpose: plan.purpose, transitionIntent: plan.transitionIntent, content: expandNarrative(base, plan, perSection, index), claimIds: claims.map((claim) => claim.id) };
    });
    return { title: input.topicTitle, sections };
  }
  private review(input: ScriptReviewRequest): ScriptReviewResult {
    const findings: ScriptReviewResult["findings"] = []; const first = input.sections[0]?.content ?? "";
    if (countWords(first) < 16) findings.push({ kind: "WEAK_HOOK", severity: "WARNING", sectionType: "COLD_OPEN", message: "Cold open needs a more concrete first beat." });
    if (clichePatterns.some((pattern) => pattern.test(input.fullText))) findings.push({ kind: "AI_CLICHE", severity: "WARNING", sectionType: null, message: "Replace detected generic AI phrasing." });
    const factualIds = new Set(input.sections.flatMap((section) => section.claimIds));
    for (const claim of input.claims.filter((item) => factualIds.has(item.id) && !supportedClaim(item))) findings.push({ kind: "UNSUPPORTED_CLAIM", severity: "ERROR", sectionType: null, claimId: claim.id, message: "Unsupported claim must not appear as fact." });
    for (const section of input.sections) {
      const sectionWords = countWords(section.content); const sentences = section.content.split(/[.!?]+/).map((item) => item.trim()).filter(Boolean); const average = sentences.length ? sentences.reduce((sum, item) => sum + countWords(item), 0) / sentences.length : 0;
      if (average > 45 || sectionWords > 300) findings.push({ kind: "SLOW_SECTION", severity: "WARNING", sectionType: section.sectionType, message: "Section pacing is slow; split long sentences or remove exposition." });
      if (/\b(in other words|basically|needless to say|it should be noted)\b/i.test(section.content)) findings.push({ kind: "FILLER", severity: "WARNING", sectionType: section.sectionType, message: "Remove filler phrasing that does not advance the story." });
      if (/\b(always|never|everyone|no one|guaranteed|proves)\b/i.test(section.content) && section.claimIds.length === 0) findings.push({ kind: "OVERSTATEMENT", severity: "WARNING", sectionType: section.sectionType, message: "Unattributed absolute wording risks overstating the evidence." });
      if (average > 55 || (average > 30 && /\bnotwithstanding|consequently|therefore\b/i.test(section.content))) findings.push({ kind: "CONFUSING_EXPLANATION", severity: "WARNING", sectionType: section.sectionType, message: "Simplify dense wording and shorten the explanation." });
      if (/\b\d{2,}|\b(?:19|20)\d{2}\b|\b(?:reported|according to|revenue|profit)\b/i.test(section.content) && section.claimIds.length === 0) findings.push({ kind: "UNSUPPORTED_CLAIM", severity: "ERROR", sectionType: section.sectionType, message: "Factual-looking narration needs a grounded research claim." });
      if (section.sectionType !== "FINAL_TAKEAWAY" && !/\b(next|question|because|but|so|which|as a result)\b/i.test(section.content.slice(-220))) findings.push({ kind: "WEAK_TRANSITION", severity: "WARNING", sectionType: section.sectionType, message: "End the section with a clearer bridge to what follows." });
    }
    const claimUses = new Map<string, number>(); input.sections.flatMap((section) => section.claimIds).forEach((id) => claimUses.set(id, (claimUses.get(id) ?? 0) + 1)); if ([...claimUses.values()].some((count) => count > 1)) findings.push({ kind: "REPEATED_FACT", severity: "WARNING", sectionType: null, message: "A factual claim is repeated across sections without a new narrative purpose." });
    const ending = input.sections.at(-1)?.content ?? ""; if (countWords(ending) < 35 || !/\b(system|incentive|cost|choice|trade-off)\b/i.test(ending)) findings.push({ kind: "MISSING_PAYOFF", severity: "WARNING", sectionType: "FINAL_TAKEAWAY", message: "Final takeaway should explicitly pay off the central mechanism." }); if (ending && !/[.!?]["']?$/.test(ending.trim())) findings.push({ kind: "ABRUPT_ENDING", severity: "WARNING", sectionType: "FINAL_TAKEAWAY", message: "Ending needs a complete final sentence." });
    const targetedRevision = findings.filter((finding) => finding.severity !== "INFO").map((finding) => finding.message);
    return { decision: targetedRevision.length ? "REVISION_REQUIRED" : "APPROVED", summary: targetedRevision.length ? "Targeted revision required before script review can pass." : "Script passes deterministic local review.", findings, targetedRevision };
  }
}

const narrativeBeat = (heading: string, sectionIndex: number, beat: number): string => {
  const variants = [
    `In ${heading.toLowerCase()}, the first layer is the ordinary choice that keeps the arrangement moving.`,
    `At this point in the story, the useful question is which participant can absorb uncertainty when conditions change.`,
    `Looking at the process step by step separates the visible service from the less visible cost that supports it.`,
    `That distinction matters because a decision can be sensible locally while producing a different outcome across the wider chain.`,
    `The people inside the system respond to incentives, deadlines, and limited capacity rather than to a single abstract rule.`,
    `A practical compromise can therefore survive for years even when outsiders see only its most inconvenient result.`,
    `The evidence is strongest when it explains a constraint, not when it pretends every participant has the same motive.`,
    `By tracing the trade-off carefully, the narrative can show consequences without turning a complex system into a simple moral lesson.`,
    `This part of the explanation also keeps open the possibility that a proposed fix merely relocates the burden.`,
    `What changes next is not the basic incentive but the scale at which that incentive becomes impossible to ignore.`
  ] as const;
  const lenses = ["incentive", "capacity", "timing", "risk", "constraint", "trade-off", "process", "consequence", "burden", "scale"] as const;
  const variant = variants[beat % variants.length]!;
  return `Within ${heading.toLowerCase()}, ${variant.charAt(0).toLowerCase()}${variant.slice(1)} The ${lenses[beat % lenses.length]} view of the ${sectionIndex % 2 === 0 ? "foreground" : "background"} makes that observation specific to the ${heading.toLowerCase()} passage.`;
};
const transitionPhrases = ["The remaining tension leads to", "That pressure makes room for", "The next consequence is", "This trade-off points toward", "The unresolved question becomes", "The story now turns to", "The mechanism clarifies", "The final implication is", "The takeaway rests on"] as const;
const splitLongClaim = (text: string): string => {
  const tokens = text.trim().split(/\s+/);
  if (tokens.length <= 24) return text.trim();
  const chunks: string[] = [];
  for (let index = 0; index < tokens.length; index += 22) chunks.push(tokens.slice(index, index + 22).join(" "));
  return `${chunks.join(". ")}.`;
};
const expandNarrative = (base: string, plan: { heading: string; transitionIntent: string }, targetWords: number, offset: number): string => {
  const paragraphs = [base]; let index = offset;
  while (countWords(paragraphs.join(" ")) < targetWords) { paragraphs.push(narrativeBeat(plan.heading, offset, index)); index += 1; }
  paragraphs.push(`${transitionPhrases[offset % transitionPhrases.length]!} ${plan.transitionIntent} The next question follows because the ${plan.heading.toLowerCase()} passage has changed the story.`);
  return paragraphs.join(" ");
};

export interface ScriptEngineOptions { wordsPerMinute?: number; targetDurationMinutes?: number; maxAutomaticRevisions?: number; qualityWeights?: ScriptQualityWeights; }
export interface EnqueueScriptInput { projectId: string; topicCandidateId: string; idempotencyKey: string; }
export interface EnqueueScriptResult { job: PipelineJob; }
const payloadString = (payload: Metadata, key: string): string => { const value = payload[key]; if (typeof value !== "string") throw new FactoryError("INVALID_JOB_PAYLOAD", `Missing ${key} in script job`); return value; };
const claimInput = (claim: Claim): ScriptProviderClaim => ({ id: claim.id, text: claim.claimText, importance: claim.importance, confidence: claim.confidence, verificationStatus: claim.verificationStatus });

export class ScriptHandler implements JobHandler {
  readonly stage = SCRIPT_GENERATION_STAGE;
  private readonly wordsPerMinute: number; private readonly targetDurationMinutes: number; private readonly maxAutomaticRevisions: number; private readonly qualityWeights: ScriptQualityWeights;
  constructor(private readonly database: SqliteDatabase, private readonly writer: ScriptWriterProvider, private readonly reviewer: ScriptReviewerProvider, private readonly gate: ProviderPolicyGate, options: ScriptEngineOptions = {}) { this.wordsPerMinute = options.wordsPerMinute ?? 145; this.targetDurationMinutes = options.targetDurationMinutes ?? 10; this.maxAutomaticRevisions = options.maxAutomaticRevisions ?? 2; this.qualityWeights = options.qualityWeights ?? defaultScriptQualityWeights; if (!Number.isInteger(this.wordsPerMinute) || this.wordsPerMinute <= 0 || !Number.isInteger(this.targetDurationMinutes) || this.targetDurationMinutes <= 0 || !Number.isInteger(this.maxAutomaticRevisions) || this.maxAutomaticRevisions < 0 || this.maxAutomaticRevisions > 5) throw new FactoryError("INVALID_SCRIPT_OPTIONS", "Script engine options are invalid"); }
  async execute(job: PipelineJob): Promise<Metadata> {
    const topicCandidateId = payloadString(job.payload, "topicCandidateId"); const project = this.database.getProject(job.projectId); const topic = this.database.getTopicCandidate(topicCandidateId); const brief = this.database.getResearchBrief(project.id);
    if (project.metadata.topicCandidateId !== topicCandidateId || topic.status !== "APPROVED" || topic.projectId !== project.id || !brief || brief.topicCandidateId !== topicCandidateId) throw new FactoryError("SCRIPT_PREREQUISITE_NOT_MET", "Script requires the approved project topic and completed research brief", { projectId: project.id, topicCandidateId });
    const existing = this.database.getScript(project.id);
    if (existing && project.status === "SCRIPT_REVIEW") return { scriptId: existing.id, revision: existing.currentVersion, reused: true };
    if (project.status !== "SCRIPTING") throw new FactoryError("PROJECT_NOT_READY_FOR_SCRIPT", "Only SCRIPTING projects can generate a script", { projectId: project.id, status: project.status });
    this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_STARTED", message: "Script generation started from research brief", metadata: { topicCandidateId, researchBriefId: brief.id } });
    this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_NARRATIVE_ANGLE_SET", message: `Narrative angle selected: ${topic.angle}`, metadata: { topicCandidateId, narrativeAngle: topic.angle } });
    const claims = this.database.listClaims(project.id); const providerClaims = claims.map(claimInput); const targetWordCount = this.wordsPerMinute * this.targetDurationMinutes; let targetedRevision: string[] | undefined; let persisted = existing; let decision: ScriptReviewResult["decision"] = "REVISION_REQUIRED";
    for (let revision = 1; revision <= this.maxAutomaticRevisions + 1; revision += 1) {
      const draft = await this.gate.invoke(this.writer, { projectId: project.id, operation: "script-write", input: { topicTitle: topic.title, topicAngle: topic.angle, businessMechanism: brief.businessMechanism, potentialHooks: brief.potentialHooks, claims: providerClaims, targetWordCount, revision, ...(targetedRevision ? { targetedRevision } : {}) }, metadata: { revision, researchBriefId: brief.id } });
      const sections = normalizeSections(draft.sections); const fullText = sections.map((section) => section.content).join("\n\n"); const coverage = coverageForClaims(claims, sections); const quality = analyzeScriptQuality(fullText, coverage, this.qualityWeights); const status = revision === this.maxAutomaticRevisions + 1 ? "REVIEWING" : "DRAFT";
      persisted = this.database.upsertScript({ projectId: project.id, topicCandidateId, researchBriefId: brief.id, status, revision, revisionCount: revision - 1, currentVersion: revision, title: draft.title, titleWorkingCopy: draft.title, narrativeAngle: topic.angle, outline: sections.map((section) => section.heading), fullText, wordCount: countWords(fullText), estimatedWordCount: targetWordCount, estimatedDurationSeconds: Math.round(countWords(fullText) / this.wordsPerMinute * 60), coverage, quality });
      this.database.transaction(() => sections.forEach((section, index) => this.database.createScriptSection({ scriptId: persisted!.id, revision, sectionType: section.sectionType, orderIndex: index, heading: section.heading, purpose: section.purpose, content: section.content, wordCount: countWords(section.content), estimatedDurationSeconds: Math.round(countWords(section.content) / this.wordsPerMinute * 60), claimIds: section.claimIds, primaryClaimIds: section.claimIds, transitionIntent: section.transitionIntent })));
      this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_OUTLINE_COMPLETED", message: `Narrative outline version ${revision} completed with ${sections.length} sections`, metadata: { revision, sectionCount: sections.length } });
      this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_DRAFT_PERSISTED", message: `Script draft version ${revision} persisted (${persisted.wordCount} words)`, metadata: { revision, wordCount: persisted.wordCount, estimatedDurationSeconds: persisted.estimatedDurationSeconds, overallScore: quality.overallScore } });
      this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_GROUNDING_COMPLETED", message: `Claim coverage analyzed for script version ${revision}`, metadata: { revision, groundedCount: coverage.filter((item) => item.status === "GROUNDED").length, omittedCount: coverage.filter((item) => item.status === "OMITTED").length, factualRiskCount: coverage.filter((item) => item.factualRisk !== "NONE").length } });
      const review = await this.gate.invoke(this.reviewer, { projectId: project.id, operation: "script-review", input: { topicTitle: topic.title, fullText, sections, claims: providerClaims, revision }, metadata: { revision, scriptId: persisted.id } });
      const findings: ScriptReviewFinding[] = review.findings.map((finding) => ({ ...finding, claimId: finding.claimId ?? null })); this.database.createScriptReview({ scriptId: persisted.id, revision, decision: review.decision, summary: review.summary, scores: quality, findings, targetedRevision: review.targetedRevision });
      this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_REVIEW_COMPLETED", message: `Script revision ${revision} reviewed: ${review.decision}`, metadata: { revision, decision: review.decision, issueCount: findings.length, overallScore: quality.overallScore } }); decision = review.decision;
      if (decision === "APPROVED") break; targetedRevision = review.targetedRevision; this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_REVISION_REQUESTED", message: `Targeted revision requested for script version ${revision}`, metadata: { revision, targetedRevisionCount: review.targetedRevision.length } });
    }
    if (!persisted) throw new FactoryError("SCRIPT_GENERATION_FAILED", "No script draft was generated");
    const finalStatus = decision === "APPROVED" ? "APPROVED" : "NEEDS_REVISION"; const finalScript = this.database.upsertScript({ ...scriptSnapshot(persisted), status: finalStatus });
    const transitioned = this.database.transitionProject({ projectId: project.id, expectedVersion: this.database.getProject(project.id).version, toStatus: "SCRIPT_REVIEW", actor: "system", message: `Script review ${decision === "APPROVED" ? "completed" : "requires attention"}`, metadata: { scriptId: finalScript.id, revision: finalScript.currentVersion, automaticRevisions: finalScript.revisionCount } });
    this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_COMPLETED", message: `Script version ${finalScript.currentVersion} persisted for review`, metadata: { scriptId: finalScript.id, status: finalScript.status, projectVersion: transitioned.version } });
    return { scriptId: finalScript.id, revision: finalScript.currentVersion, status: finalScript.status, reused: false };
  }
}

const scriptSnapshot = (script: Script) => ({ projectId: script.projectId, topicCandidateId: script.topicCandidateId, researchBriefId: script.researchBriefId, revision: script.revision, revisionCount: script.revisionCount, currentVersion: script.currentVersion, title: script.title, titleWorkingCopy: script.titleWorkingCopy, narrativeAngle: script.narrativeAngle, outline: script.outline, fullText: script.fullText, wordCount: script.wordCount, estimatedWordCount: script.estimatedWordCount, estimatedDurationSeconds: script.estimatedDurationSeconds, coverage: script.coverage, quality: script.quality });
export const normalizeSections = (sections: readonly ScriptProviderSection[]): Array<Required<Pick<ScriptProviderSection, "sectionType" | "heading" | "purpose" | "content" | "claimIds" | "transitionIntent">>> => {
  if (sections.length < 3 || sections[0]?.sectionType !== "COLD_OPEN" || sections.at(-1)?.sectionType !== "FINAL_TAKEAWAY") throw new FactoryError("INVALID_SCRIPT_DRAFT", "Script provider must include a cold open, a narrative body, and a final takeaway");
  const positions = new Map(scriptSectionPlan.map((section, index) => [section.sectionType, index])); let previous = -1; const seen = new Set<ScriptSectionType>();
  return sections.map((section) => { const position = positions.get(section.sectionType); const planned = scriptSectionPlan[position ?? -1]; if (position === undefined || !planned || position <= previous || seen.has(section.sectionType) || !section.content.trim()) throw new FactoryError("INVALID_SCRIPT_DRAFT", "Script sections must use a sensible non-repeating narrative order"); previous = position; seen.add(section.sectionType); return { sectionType: planned.sectionType, heading: section.heading.trim() || planned.heading, purpose: section.purpose?.trim() || planned.purpose, content: section.content.trim(), claimIds: [...new Set(section.claimIds)], transitionIntent: section.transitionIntent?.trim() || planned.transitionIntent }; });
};
const coverageForClaims = (claims: readonly Claim[], sections: readonly ScriptProviderSection[]): ScriptClaimCoverage[] => claims.map((claim) => { const sectionIds = sections.filter((section) => section.claimIds.includes(claim.id)).map((section) => section.sectionType); const factualRisk = riskForClaim(claimInput(claim)); const status = sectionIds.length ? (factualRisk === "NONE" ? "GROUNDED" : factualRisk === "CONFLICTING" ? "CONFLICTING" : "UNSUPPORTED") : "OMITTED"; return { claimId: claim.id, importance: claim.importance, status, sectionIds, reason: sectionIds.length ? null : "Claim omitted because it is not sufficiently supported for narration.", factualRisk }; });

export class ScriptService {
  constructor(private readonly database: SqliteDatabase, private readonly jobs: JobService = new JobService(database)) {}
  enqueueScript(input: EnqueueScriptInput): EnqueueScriptResult {
    const project = this.database.getProject(input.projectId); const topic = this.database.getTopicCandidate(input.topicCandidateId); const brief = this.database.getResearchBrief(input.projectId);
    if (project.metadata.topicCandidateId !== topic.id || topic.status !== "APPROVED" || topic.projectId !== project.id || !brief || brief.topicCandidateId !== topic.id) throw new FactoryError("SCRIPT_PREREQUISITE_NOT_MET", "Script requires the approved project topic and completed research brief", { projectId: project.id, topicCandidateId: topic.id });
    const existing = this.database.getJobByIdempotencyKey(input.idempotencyKey); if (existing) { if (existing.projectId !== project.id || existing.stage !== SCRIPT_GENERATION_STAGE || existing.payload.topicCandidateId !== topic.id) throw new FactoryError("IDEMPOTENCY_SCOPE_MISMATCH", "Idempotency key belongs to a different script request", { projectId: project.id, topicCandidateId: topic.id, jobId: existing.id }); return { job: existing }; }
    if (project.status !== "RESEARCH_COMPLETE") throw new FactoryError("PROJECT_NOT_READY_FOR_SCRIPT", "Only RESEARCH_COMPLETE projects can start script generation", { projectId: project.id, status: project.status });
    return this.database.transaction(() => { const transitioned = this.database.transitionProject({ projectId: project.id, expectedVersion: project.version, toStatus: "SCRIPTING", actor: "user", message: "Script generation started from completed research", metadata: { topicCandidateId: topic.id, researchBriefId: brief.id } }); const job = this.jobs.enqueue({ projectId: project.id, stage: SCRIPT_GENERATION_STAGE, idempotencyKey: input.idempotencyKey, payload: { topicCandidateId: topic.id } }); this.database.recordActivity({ projectId: project.id, eventType: "SCRIPT_JOB_QUEUED", message: "Script generation job queued", metadata: { jobId: job.id, topicCandidateId: topic.id, projectVersion: transitioned.version } }); return { job }; });
  }
  getScript(projectId: string) { return this.database.getScript(projectId); }
}
