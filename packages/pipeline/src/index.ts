import { type SqliteDatabase } from "@factory/database";
import { type PipelineJob } from "@factory/domain";
import { type Logger } from "@factory/observability";
import { FactoryError, type Metadata } from "@factory/shared";

export interface JobHandler { readonly stage: string; execute(job: PipelineJob): Promise<Metadata>; }
export interface WorkerOptions { workerId: string; leaseDurationMs: number; retryDelayMs?: number; }
export class JobService {
  constructor(private readonly database: SqliteDatabase) {}
  enqueue(input: { projectId: string; stage: string; idempotencyKey: string; payload?: Metadata; maxAttempts?: number }): PipelineJob { return this.database.createJob(input); }
  cancel(jobId: string): PipelineJob { return this.database.cancelJob(jobId); }
  resume(jobId: string): PipelineJob { return this.database.resumeJob(jobId); }
}
export class Worker {
  private readonly handlers = new Map<string, JobHandler>();
  constructor(private readonly database: SqliteDatabase, private readonly logger: Logger, private readonly options: WorkerOptions) {}
  register(handler: JobHandler): void { if (this.handlers.has(handler.stage)) throw new FactoryError("DUPLICATE_JOB_HANDLER", `Handler already exists for ${handler.stage}`); this.handlers.set(handler.stage, handler); }
  async runOnce(): Promise<PipelineJob | null> {
    this.database.recoverExpiredLeases();
    const job = this.database.acquireNextJob(this.options.workerId, this.options.leaseDurationMs);
    if (!job) return null;
    const logger = this.logger.child({ jobId: job.id, projectId: job.projectId, stage: job.stage, attempt: job.attempt });
    const handler = this.handlers.get(job.stage);
    if (!handler) { const failed = this.database.failJob(job.id, this.options.workerId, `No handler registered for stage ${job.stage}`); logger.error("Job failed: no handler"); return failed; }
    try { const result = await handler.execute(job); const completed = this.database.completeJob(job.id, this.options.workerId, result); logger.info("Job completed"); return completed; }
    catch (error) { const message = error instanceof Error ? error.message : "Unknown job failure"; const retryAt = job.attempt < job.maxAttempts ? new Date(Date.now() + (this.options.retryDelayMs ?? 1_000)) : undefined; const failed = this.database.failJob(job.id, this.options.workerId, message, retryAt); logger.warn("Job execution failed", { error: message, retryScheduled: failed.status === "QUEUED" }); return failed; }
  }
}
