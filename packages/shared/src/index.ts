export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };
export type Metadata = Record<string, JsonValue>;

export type CostClass = "FREE" | "LOCAL" | "PAID";
export type ISODateTime = string;

export class FactoryError extends Error {
  readonly code: string;
  readonly details: Metadata | undefined;
  constructor(code: string, message: string, details?: Metadata) {
    super(message);
    this.name = "FactoryError";
    this.code = code;
    this.details = details;
  }
}

export class ConflictError extends FactoryError {
  constructor(message: string, details?: Metadata) { super("CONFLICT", message, details); this.name = "ConflictError"; }
}

export class NotFoundError extends FactoryError {
  constructor(resource: string, id: string) { super("NOT_FOUND", `${resource} not found: ${id}`); this.name = "NotFoundError"; }
}

export const createId = (prefix: string): string => `${prefix}_${crypto.randomUUID()}`;
export const now = (): ISODateTime => new Date().toISOString();
export const parseMetadata = (value: string | null | undefined): Metadata => {
  if (!value) return {};
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  return parsed as Metadata;
};
