import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import { encodeSseEvent } from "@/features/return-chart/lib/sse-encoder";
import type { ExplanationEvent, LlmMode } from "@/features/return-chart/lib/types";

export const SSE_HEADERS: Readonly<Record<string, string>> = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  "X-Accel-Buffering": "no",
};
export const EXPLANATION_TIMEOUTS = {
  firstEventTimeoutMs: 20_000,
  totalTimeoutMs: 45_000,
} as const;

export type SseResponseOptions = {
  mode: LlmMode;
  requestSignal: AbortSignal;
  firstEventTimeoutMs: number;
  totalTimeoutMs: number;
};

function logInternal(error: unknown) {
  console.error("[explanation] internal", error instanceof Error ? error.name : "UnknownError");
}

export function createSseResponse(
  openEvents: (signal: AbortSignal) => AsyncIterable<ExplanationEvent>,
  options: SseResponseOptions,
): Response {
  const { requestSignal, mode, firstEventTimeoutMs, totalTimeoutMs } = options;
  const internal = new AbortController();
  const signal = AbortSignal.any([requestSignal, internal.signal]);
  const encoder = new TextEncoder();
  let iterator: AsyncIterator<ExplanationEvent> | undefined;
  let firstTimer: ReturnType<typeof setTimeout> | undefined;
  let totalTimer: ReturnType<typeof setTimeout> | undefined;
  let finish: (event?: ExplanationEvent) => void;
  let isClosed = false;
  const onRequestAbort = () => finish();

  function stop() {
    isClosed = true;
    clearTimeout(firstTimer);
    clearTimeout(totalTimer);
    requestSignal.removeEventListener("abort", onRequestAbort);
    internal.abort();
    // R9: 보류 중인 next()가 있어도 응답 종료는 반복자의 정리를 기다리지 않는다.
    void Promise.resolve()
      .then(() => iterator?.return?.())
      .catch(logInternal);
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      finish = (event) => {
        if (isClosed) return;
        stop();
        if (event) controller.enqueue(encoder.encode(encodeSseEvent(event)));
        controller.close();
      };
      if (signal.aborted) return finish();
      requestSignal.addEventListener("abort", onRequestAbort, { once: true });
      const timeout = () => finish(toErrorEvent("timeout"));
      firstTimer = setTimeout(timeout, firstEventTimeoutMs);
      totalTimer = setTimeout(timeout, totalTimeoutMs);
    },
    async pull(controller) {
      if (isClosed) return;
      try {
        iterator ??= openEvents(signal)[Symbol.asyncIterator]();
        const { value, done } = await iterator.next();
        if (isClosed) return;
        if (done) return finish();
        clearTimeout(firstTimer);
        if (value.type === "delta") controller.enqueue(encoder.encode(encodeSseEvent(value)));
        else finish(value);
      } catch (error) {
        if (isClosed) return;
        logInternal(error);
        finish(toErrorEvent("internal"));
      }
    },
    cancel() {
      if (!isClosed) stop();
    },
  });
  return new Response(stream, { headers: { ...SSE_HEADERS, "X-LLM-Mode": mode } });
}
