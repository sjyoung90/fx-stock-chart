import { isExplanationErrorCode } from "./explanation-errors";
import type { SseMessage } from "./sse-parser";
import type { ExplanationEvent } from "./types";

export type ParsedEvent =
  { status: "event"; event: ExplanationEvent } | { status: "ignored" } | { status: "malformed" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseExplanationEvent({ event, data }: SseMessage): ParsedEvent {
  if (event !== "delta" && event !== "done" && event !== "error") return { status: "ignored" };
  let fields: unknown;
  try {
    fields = JSON.parse(data);
  } catch {
    return { status: "malformed" };
  }
  if (!isRecord(fields)) return { status: "malformed" };
  const { text, isMock, isTruncated, code, message, isRetryable } = fields;

  if (event === "delta" && typeof text === "string" && text) {
    return { status: "event", event: { type: event, text } };
  }
  if (event === "done" && typeof isMock === "boolean" && typeof isTruncated === "boolean") {
    return { status: "event", event: { type: event, isMock, isTruncated } };
  }
  if (
    event === "error" &&
    typeof code === "string" &&
    typeof message === "string" &&
    typeof isRetryable === "boolean"
  ) {
    const errorCode = isExplanationErrorCode(code) ? code : "internal";
    return { status: "event", event: { type: event, code: errorCode, message, isRetryable } };
  }
  return { status: "malformed" };
}
