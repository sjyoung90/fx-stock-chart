import { isExplanationErrorCode } from "@/features/return-chart/lib/explanation-errors";
import { parseExplanationEvent } from "@/features/return-chart/lib/explanation-events";
import { readSseMessages } from "@/features/return-chart/lib/sse-parser";
import type {
  ExplanationErrorCode,
  ExplanationEvent,
  ExplanationRequest,
  LlmMode,
} from "@/features/return-chart/lib/types";

export const EXPLANATION_ENDPOINT = "/api/explanation";
export class ExplanationRequestError extends Error {
  constructor(readonly code: ExplanationErrorCode) {
    super(code);
  }
}
export type ExplanationStream = { mode: LlmMode | null; events: AsyncIterable<ExplanationEvent> };

function isAbort(error: unknown, signal: AbortSignal) {
  return signal.aborted || (isRecord(error) && error.name === "AbortError");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

async function getErrorCode(
  response: Response,
  signal: AbortSignal,
): Promise<ExplanationErrorCode> {
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && isRecord(body.error) && isExplanationErrorCode(body.error.code))
      return body.error.code;
  } catch (error) {
    if (isAbort(error, signal)) throw error;
  }
  return "internal";
}

async function* readExplanationEvents(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
  try {
    for await (const message of readSseMessages(body)) {
      const result = parseExplanationEvent(message);
      if (result.status === "ignored") continue;
      if (result.status === "malformed") throw new ExplanationRequestError("stream_interrupted");
      yield result.event;
      if (result.event.type !== "delta") return;
    }
  } catch (error) {
    if (isAbort(error, signal) || error instanceof ExplanationRequestError) throw error;
    throw new ExplanationRequestError("stream_interrupted");
  }
}

export async function requestExplanation(
  { symbol, period }: ExplanationRequest,
  { signal, mockScenario }: { signal: AbortSignal; mockScenario: string | null },
): Promise<ExplanationStream> {
  const query = mockScenario === null ? "" : `?${new URLSearchParams({ mock: mockScenario })}`;
  let response: Response;
  try {
    response = await fetch(EXPLANATION_ENDPOINT + query, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, period }),
      signal,
    });
  } catch (error) {
    if (isAbort(error, signal)) throw error;
    throw new ExplanationRequestError("network");
  }

  if (!response.ok) throw new ExplanationRequestError(await getErrorCode(response, signal));
  if (
    !response.body ||
    !response.headers.get("Content-Type")?.toLowerCase().startsWith("text/event-stream")
  ) {
    throw new ExplanationRequestError("internal");
  }
  const mode = response.headers.get("X-LLM-Mode");
  return {
    mode: mode === "mock" || mode === "openai" ? mode : null,
    events: readExplanationEvents(response.body, signal),
  };
}
