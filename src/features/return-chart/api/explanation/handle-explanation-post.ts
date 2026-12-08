import { getRateHistory } from "@/features/return-chart/api/get-rate-history";
import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { buildBreakdownDisplay } from "@/features/return-chart/lib/breakdown-display";
import { deriveComparisonState } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { EXPLANATION_ERRORS, toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import { buildExplanationInput } from "@/features/return-chart/lib/explanation-input";
import { buildExplanationPrompt } from "@/features/return-chart/lib/explanation-prompt";
import { resolvePeriodRange } from "@/features/return-chart/lib/period-window";
import type {
  ExplanationErrorCode,
  RateHistoryResult,
  SymbolPrices,
} from "@/features/return-chart/lib/types";

import { type LlmEnv, resolveLlmConfig } from "./llm-config";
import { streamMockExplanation } from "./mock-adapter";
import { streamOpenAiExplanation } from "./openai-adapter";
import { MAX_REQUEST_BYTES, parseExplanationRequest } from "./parse-request";
import { createSseResponse, EXPLANATION_TIMEOUTS, type SseResponseOptions } from "./sse-response";

export type ExplanationDeps = {
  env: LlmEnv;
  loadPrices: () => Promise<SymbolPrices[]>;
  loadRates: () => Promise<RateHistoryResult>;
  streamMock: typeof streamMockExplanation;
  streamOpenAi: typeof streamOpenAiExplanation;
  timeouts: Pick<SseResponseOptions, "firstEventTimeoutMs" | "totalTimeoutMs">;
};

export function createDefaultDeps(): ExplanationDeps {
  return {
    env: process.env,
    loadPrices: () => getSymbolPrices(DATA_RANGE),
    loadRates: getRateHistory,
    streamMock: streamMockExplanation,
    streamOpenAi: streamOpenAiExplanation,
    timeouts: EXPLANATION_TIMEOUTS,
  };
}

export function errorResponse(code: ExplanationErrorCode): Response {
  const { message, isRetryable } = toErrorEvent(code);
  return Response.json(
    { error: { code, message, isRetryable } },
    { status: EXPLANATION_ERRORS[code].httpStatus ?? 500 },
  );
}

async function readRequest(request: Request) {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (
    mediaType !== "application/json" ||
    Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES
  )
    return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return parseExplanationRequest(JSON.parse(text + decoder.decode()));
      bytes += value.byteLength;
      if (bytes > MAX_REQUEST_BYTES) return null;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    // 본문 정리 실패로 이미 결정된 요청 검증 결과를 바꾸지 않는다.
    void reader.cancel().catch(() => {});
  }
}

export async function handleExplanationPost(
  request: Request,
  deps = createDefaultDeps(),
): Promise<Response> {
  try {
    const selection = await readRequest(request);
    if (!selection) return errorResponse("invalid_request");
    const config = resolveLlmConfig(deps.env, new URL(request.url).searchParams.get("mock"));
    const [prices, rates] = await Promise.all([deps.loadPrices(), deps.loadRates()]);
    if (rates.status === "error") return errorResponse("rates_unavailable");
    const selected = prices.find(({ symbol }) => symbol.code === selection.symbol);
    if (!selected || rates.status === "empty") return errorResponse("no_data");
    const range = resolvePeriodRange(selection.period, DATA_RANGE.end);
    const state = deriveComparisonState(rates, selected.points, range);
    if (state.status !== "success") return errorResponse("no_data");
    const { changes, window } = state.view;
    const display = buildBreakdownDisplay({
      symbol: selected.symbol,
      period: selection.period,
      changes,
    });
    const input = buildExplanationInput(display, window);
    if (!input) return errorResponse("no_data");
    return createSseResponse(
      (signal) =>
        config.mode === "openai"
          ? deps.streamOpenAi(buildExplanationPrompt(input), config, signal)
          : deps.streamMock(input, config.scenario, signal),
      { ...deps.timeouts, mode: config.mode, requestSignal: request.signal },
    );
  } catch {
    return errorResponse("internal");
  }
}
