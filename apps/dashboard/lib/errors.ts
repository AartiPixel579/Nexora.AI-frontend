/**
 * The backend's error format (platform-common):
 *   { "error": { "code", "message", "details", "request_id" } }
 * For validation errors, details is { field: ["message", ...] }, possibly nested
 * (e.g. { colors: { primary: ["..."] } }), or a list with one entry per item
 * (forms: { fields: [{}, { key: ["..."] }] } -> "fields.1.key").
 */

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
    request_id?: string;
  };
};

/** Field name ("colors.primary") -> first message. */
export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldErrors;

  constructor(status: number, code: string, message: string, fields: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) return false;
  const error = (value as { error: unknown }).error;
  return typeof error === "object" && error !== null && "code" in error;
}

export function flattenDetails(details: unknown, prefix = ""): FieldErrors {
  const fields: FieldErrors = {};
  if (typeof details !== "object" || details === null) return fields;
  for (const [key, value] of Object.entries(details)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      const first = value.find((item) => typeof item === "string");
      if (first) fields[name] = first;
      // A list of objects (forms: one entry per template field) -> "fields.2.rules.min"
      else Object.assign(fields, flattenDetails(value, name));
    } else if (typeof value === "string") {
      fields[name] = value;
    } else {
      Object.assign(fields, flattenDetails(value, name));
    }
  }
  return fields;
}

/** Turn any failed call into an ApiError with a message the client can read. */
export function toApiError(status: number, body: unknown): ApiError {
  if (isErrorBody(body)) {
    const { code, message, details } = body.error;
    const fields = code === "validation_error" ? flattenDetails(details) : {};
    return new ApiError(status, code, message, fields);
  }
  return new ApiError(status, "internal_error", "Something went wrong. Please try again.");
}

/** For openapi-fetch results: return data, or throw an ApiError. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.data !== undefined) return result.data;
  throw toApiError(result.response.status, result.error);
}

/**
 * The message to show for an error that is not about one field.
 * `conflict` replaces the default text for 409 (each page knows what clashed).
 */
export function errorMessage(error: unknown, { conflict }: { conflict?: string } = {}): string {
  if (error instanceof ApiError) {
    if (error.code === "conflict") {
      return (
        conflict ??
        "Someone else changed these settings in the meantime. Reload to see their version."
      );
    }
    if (error.code === "permission_denied") return "Your role is not allowed to do this.";
    if (error.status >= 500) return "The server is not reachable right now. Try again soon.";
    return error.message;
  }
  return "Could not reach the server. Check your connection and try again.";
}
