import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadConfig, type ConfiguredResearchMode } from "@factory/config";
import { AssetService } from "@factory/assets";
import { SqliteDatabase, sqliteFilenameFromUrl } from "@factory/database";
import { TopicDiscoveryService } from "@factory/ideation";
import { ResearchService } from "@factory/research";
import { RendererService } from "@factory/renderer";
import { ScriptService } from "@factory/script";
import { StoryboardService } from "@factory/storyboard";
import { VoiceoverService } from "@factory/voiceover";
import { FactoryError } from "@factory/shared";

type DashboardContext = {
  database: SqliteDatabase;
  channelId: string;
  researchMode: ConfiguredResearchMode;
  topics: TopicDiscoveryService;
  research: ResearchService;
  script: ScriptService;
  storyboard: StoryboardService;
  assets: AssetService;
  voiceover: VoiceoverService;
  voiceoverCacheDirectory: string;
  renderer: RendererService;
  renderCacheDirectory: string;
};

const globals = globalThis as typeof globalThis & { documentaryFactoryDashboard?: DashboardContext };

export function dashboardContext(): DashboardContext {
  if (globals.documentaryFactoryDashboard) return globals.documentaryFactoryDashboard;
  const config = loadConfig({ ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? "file:../../data/documentary-factory.db" });
  const configuredFilename = sqliteFilenameFromUrl(config.databaseUrl);
  const filename = configuredFilename === ":memory:" ? configuredFilename : resolve(/* turbopackIgnore: true */ process.cwd(), configuredFilename);
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });
  const database = new SqliteDatabase({ filename });
  database.migrate();
  const channel = database.seed();
  const voiceoverCacheDirectory = config.voiceoverCacheDirectory === "data/voiceover" ? resolve(dirname(filename), "voiceover") : resolve(process.cwd(), config.voiceoverCacheDirectory);
  const renderCacheDirectory = resolve(dirname(filename), "render");
  const created = { database, channelId: channel.id, researchMode: config.researchMode, topics: new TopicDiscoveryService(database), research: new ResearchService(database), script: new ScriptService(database), storyboard: new StoryboardService(database), assets: new AssetService(database), voiceover: new VoiceoverService(database), voiceoverCacheDirectory, renderer: new RendererService(database), renderCacheDirectory };
  globals.documentaryFactoryDashboard = created;
  return created;
}

export function errorResponse(error: unknown) {
  if (error instanceof FactoryError) {
    const status = error.code === "NOT_FOUND" ? 404 : error.code === "CONFLICT" ? 409 : 400;
    return Response.json({ error: { code: error.code, message: error.message, details: error.details } }, { status });
  }
  console.error("Dashboard API failed", error);
  return Response.json({ error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } }, { status: 500 });
}
