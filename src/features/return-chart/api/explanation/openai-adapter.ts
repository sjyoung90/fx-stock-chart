import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import { readSseMessages } from "@/features/return-chart/lib/sse-parser";
import type { ExplanationEvent, ExplanationPrompt } from "@/features/return-chart/lib/types";

import type { OpenAiConfig } from "./llm-config";

export const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

export function buildOpenAiRequestBody(
  prompt: ExplanationPrompt,
  config: OpenAiConfig,
): Record<string, unknown> {
  return {
    model: config.model,
    instructions: prompt.instructions,
    input: prompt.input,
    stream: true,
    max_output_tokens: config.maxOutputTokens,
    store: false,
    reasoning: { effort: "none" },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseEvent(data: string) {
  try {
    const event: unknown = JSON.parse(data);
    return isRecord(event) ? event : null;
  } catch {
    return null;
  }
}

function errorForStatus(status: number) {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limited";
  if (status >= 400 && status < 500) return "internal";
  return "upstream_error";
}

function errorForEvent(event: Record<string, unknown>) {
  let source: unknown = event;
  if (event.type === "response.failed") {
    const { response } = event;
    source = isRecord(response) ? response.error : undefined;
  }
  return isRecord(source) && source.code === "rate_limit_exceeded"
    ? "rate_limited"
    : "upstream_error";
}

export async function* streamOpenAiExplanation(
  prompt: ExplanationPrompt,
  config: OpenAiConfig,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): AsyncGenerator<ExplanationEvent, void, undefined> {
  if (signal.aborted) return;
  try {
    const response = await fetchImpl(OPENAI_RESPONSES_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(buildOpenAiRequestBody(prompt, config)),
      signal,
    });

    if (!response.ok || signal.aborted) {
      await response.body?.cancel().catch(() => {});
      if (signal.aborted) return;
      console.error("[explanation] upstream", response.status);
      yield toErrorEvent(errorForStatus(response.status));
      return;
    }

    if (response.body) {
      let receivedChars = 0;
      for await (const { data } of readSseMessages(response.body)) {
        if (signal.aborted) return;
        const event = parseEvent(data);
        switch (event?.type) {
          case "response.output_text.delta":
            if (typeof event.delta === "string" && event.delta) {
              receivedChars += event.delta.length;
              yield { type: "delta", text: event.delta };
            }
            break;
          case "response.completed":
          case "response.incomplete": {
            const isTruncated = event.type === "response.incomplete";
            yield receivedChars > 0
              ? { type: "done", isMock: false, isTruncated }
              : toErrorEvent(isTruncated ? "incomplete" : "upstream_error");
            return;
          }
          case "response.failed":
          case "error":
            yield toErrorEvent(errorForEvent(event));
            return;
        }
      }
    }
  } catch {
    // fetch·읽기 오류는 업스트림 상세 없이 앱 오류로 변환한다 (ADR-0006).
  }
  if (!signal.aborted) yield toErrorEvent("upstream_error");
}
