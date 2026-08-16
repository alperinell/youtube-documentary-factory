import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadConfig } from "@factory/config";
import { SqliteDatabase, sqliteFilenameFromUrl } from "@factory/database";
import { DeterministicTopicGenerator, TopicGenerationHandler } from "@factory/ideation";
import { DeterministicFixtureResearchProvider, DuckDuckGoHtmlSearchProvider, HtmlSourceParser, LiveWebResearchProvider, ResearchHandler, SafeHttpSourceFetcher } from "@factory/research";
import { DeterministicScriptFixtureProvider, ScriptHandler } from "@factory/script";
import { DeterministicStoryboardProvider, StoryboardHandler } from "@factory/storyboard";
import { AssetFactory, WikimediaCommonsProvider, createAssetFactoryHandler } from "@factory/assets";
import { VoiceoverFactory, WindowsSapiTtsProvider, createVoiceoverHandler } from "@factory/voiceover";
import { RendererFactory, createRendererHandler } from "@factory/renderer";
import { StructuredLogger } from "@factory/observability";
import { Worker } from "@factory/pipeline";
import { ProviderPolicyGate } from "@factory/providers";

const shutdownSignals = ["SIGINT", "SIGTERM"] as const;

async function main() {
  const config = loadConfig({ ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? "file:../../data/documentary-factory.db" });
  const configuredFilename = sqliteFilenameFromUrl(config.databaseUrl);
  const filename = configuredFilename === ":memory:" ? configuredFilename : resolve(process.cwd(), configuredFilename);
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });

  const database = new SqliteDatabase({ filename });
  database.migrate();
  database.seed();
  const logger = new StructuredLogger(config.logLevel, { application: "worker", workerId: config.workerId });
  const worker = new Worker(database, logger, { workerId: config.workerId, leaseDurationMs: config.jobLeaseDurationMs });
  worker.register(new TopicGenerationHandler(database, new DeterministicTopicGenerator(), new ProviderPolicyGate(config.freeMode), config.topicScoringWeights));
  const researchGate = new ProviderPolicyGate(config.freeMode);
  const sourceFetcher = new SafeHttpSourceFetcher();
  const researchProvider = config.researchMode === "LIVE" ? new LiveWebResearchProvider(new DuckDuckGoHtmlSearchProvider(sourceFetcher, researchGate), sourceFetcher, new HtmlSourceParser(), researchGate) : new DeterministicFixtureResearchProvider();
  worker.register(new ResearchHandler(database, researchProvider, researchGate));
  const scriptGate = new ProviderPolicyGate(config.freeMode);
  const scriptProvider = new DeterministicScriptFixtureProvider();
  worker.register(new ScriptHandler(database, scriptProvider, scriptProvider, scriptGate, { wordsPerMinute: config.scriptWordsPerMinute, targetDurationMinutes: config.scriptTargetDurationMinutes, maxAutomaticRevisions: config.scriptMaxAutomaticRevisions, qualityWeights: config.scriptQualityWeights }));
  worker.register(new StoryboardHandler(database, new DeterministicStoryboardProvider(), new ProviderPolicyGate(config.freeMode), { wordsPerMinute: config.scriptWordsPerMinute, minSceneSeconds: config.storyboardMinSceneSeconds, maxSceneSeconds: config.storyboardMaxSceneSeconds, timelineTolerancePercent: config.storyboardTimelineTolerancePercent, qualityThreshold: config.storyboardQualityThreshold, qualityWeights: config.storyboardQualityWeights }));
  const assetGate = new ProviderPolicyGate(config.freeMode);
  const assetCacheDirectory = config.assetCacheDirectory === "data/assets" ? resolve(dirname(filename), "assets") : resolve(process.cwd(), config.assetCacheDirectory);
  worker.register(createAssetFactoryHandler(new AssetFactory(database, [new WikimediaCommonsProvider()], { freeMode: config.freeMode, minimumAssetScore: config.assetMinimumScore, cacheDirectory: assetCacheDirectory, maxDownloadBytes: config.assetMaxDownloadBytes, timeoutMs: config.assetTimeoutMs, maxRedirects: config.assetMaxRedirects }, assetGate)));
  const voiceoverCacheDirectory = config.voiceoverCacheDirectory === "data/voiceover" ? resolve(dirname(filename), "voiceover") : resolve(process.cwd(), config.voiceoverCacheDirectory);
  worker.register(createVoiceoverHandler(new VoiceoverFactory(database, new WindowsSapiTtsProvider(config.voiceoverVoiceName), { freeMode: config.freeMode, cacheDirectory: voiceoverCacheDirectory, targetSegmentWords: config.voiceoverTargetSegmentWords, voiceName: config.voiceoverVoiceName, rate: config.voiceoverRate }, new ProviderPolicyGate(config.freeMode, { record: (usage) => { database.recordUsage(usage); } }))));
  worker.register(createRendererHandler(new RendererFactory(database, { freeMode: config.freeMode, cacheDirectory: resolve(dirname(filename), "render") }))); 
  let running = true;

  for (const signal of shutdownSignals) {
    process.once(signal, () => {
      running = false;
      logger.info("Worker shutdown requested", { signal });
    });
  }

  logger.info("Worker started", { freeMode: config.freeMode, researchMode: config.researchMode, scriptWordsPerMinute: config.scriptWordsPerMinute, storyboardSceneSeconds: `${config.storyboardMinSceneSeconds}-${config.storyboardMaxSceneSeconds}`, voiceoverVoice: config.voiceoverVoiceName, scriptMaxAutomaticRevisions: config.scriptMaxAutomaticRevisions, pollIntervalMs: config.jobPollIntervalMs });
  while (running) {
    await worker.runOnce();
    await new Promise((resolveDelay) => setTimeout(resolveDelay, config.jobPollIntervalMs));
  }
  database.close();
  logger.info("Worker stopped");
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown worker error";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
