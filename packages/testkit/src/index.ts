import { SqliteDatabase } from "@factory/database";
import { StructuredLogger, type LogEntry } from "@factory/observability";
import { type ProviderUsage, type UsageRecorder } from "@factory/providers";
export const createTestDatabase = (): SqliteDatabase => { const database = new SqliteDatabase(); database.migrate(); return database; };
export const createTestLogger = (entries: LogEntry[] = []): StructuredLogger => new StructuredLogger("debug", {}, (entry) => entries.push(entry));
export class MemoryUsageRecorder implements UsageRecorder { readonly records: ProviderUsage[] = []; record(usage: ProviderUsage): void { this.records.push(usage); } }
