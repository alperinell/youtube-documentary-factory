import { type Metadata, now } from "@factory/shared";
export type LogLevel = "debug" | "info" | "warn" | "error";
export interface LogEntry { timestamp: string; level: LogLevel; message: string; context: Metadata; }
export interface Logger { child(context: Metadata): Logger; debug(message: string, context?: Metadata): void; info(message: string, context?: Metadata): void; warn(message: string, context?: Metadata): void; error(message: string, context?: Metadata): void; }
const rank: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
export class StructuredLogger implements Logger {
  constructor(private readonly minimum: LogLevel = "info", private readonly base: Metadata = {}, private readonly sink: (entry: LogEntry) => void = (entry) => console.log(JSON.stringify(entry))) {}
  child(context: Metadata): Logger { return new StructuredLogger(this.minimum, { ...this.base, ...context }, this.sink); }
  debug(message: string, context?: Metadata): void { this.write("debug", message, context); }
  info(message: string, context?: Metadata): void { this.write("info", message, context); }
  warn(message: string, context?: Metadata): void { this.write("warn", message, context); }
  error(message: string, context?: Metadata): void { this.write("error", message, context); }
  private write(level: LogLevel, message: string, context?: Metadata): void { if (rank[level] >= rank[this.minimum]) this.sink({ timestamp: now(), level, message, context: { ...this.base, ...context } }); }
}
