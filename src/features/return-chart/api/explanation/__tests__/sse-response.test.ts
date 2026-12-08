/** @jest-environment node */
import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import { encodeSseEvent } from "@/features/return-chart/lib/sse-encoder";
import type { ExplanationEvent } from "@/features/return-chart/lib/types";

import { createSseResponse, EXPLANATION_TIMEOUTS } from "../sse-response";

const DELTA: ExplanationEvent = { type: "delta", text: " 한글\n문장 " };
const DONE: ExplanationEvent = { type: "done", isMock: true, isTruncated: false };
const TIMEOUT = encodeSseEvent(toErrorEvent("timeout"));

type OpenEvents = Parameters<typeof createSseResponse>[0];

function respond(open: OpenEvents, requestSignal = new AbortController().signal) {
  return createSseResponse(open, { mode: "mock", requestSignal, ...EXPLANATION_TIMEOUTS });
}

function stallUntilReturn() {
  const pending = Promise.withResolvers<IteratorResult<ExplanationEvent>>();
  const next = jest.fn(() => pending.promise);
  const close = jest.fn(async (): Promise<IteratorResult<ExplanationEvent>> => {
    const end = { done: true, value: undefined } as const;
    pending.resolve(end);
    return end;
  });
  const open: OpenEvents = () => ({
    [Symbol.asyncIterator]: () => ({ next, return: close }),
  });
  return { open, next, close };
}

describe("createSseResponse", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each([DONE, toErrorEvent("upstream_error")])(
    "최종 이벤트 %p를 보내면 네 헤더와 이벤트를 보존하고 반복자를 닫는다",
    async (terminal) => {
      const close = jest.fn();
      async function* events() {
        try {
          yield DELTA;
          yield terminal;
          yield DELTA;
        } finally {
          close();
        }
      }

      const response = respond(events);
      const wire = await response.text();

      expect(response.status).toBe(200);
      expect(Object.fromEntries(response.headers)).toEqual({
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-accel-buffering": "no",
        "x-llm-mode": "mock",
      });
      expect(wire).toBe(encodeSseEvent(DELTA) + encodeSseEvent(terminal));
      expect(close).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
    },
  );

  it("반복자가 최종 이벤트 없이 끝나면 조각만 보내고 닫는다", async () => {
    async function* events() {
      yield DELTA;
    }

    const wire = await respond(events).text();

    expect(wire).toBe(encodeSseEvent(DELTA));
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each([false, true])(
    "첫 이벤트 여부가 %p이면 해당 제한 시간에 timeout 한 번을 보내고 취소한다",
    async (hasDelta) => {
      const opened = Promise.withResolvers<AbortSignal>();
      const result = jest.fn();
      async function* events(signal: AbortSignal) {
        opened.resolve(signal);
        if (hasDelta) yield DELTA;
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
        yield DELTA;
      }
      const wire = respond(events).text().then(result);
      const signal = await opened.promise;
      const expires = hasDelta ? 45_000 : 20_000;

      await jest.advanceTimersByTimeAsync(expires - 1);
      expect(signal.aborted).toBe(false);
      expect(result).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);
      await wire;

      expect(signal.aborted).toBe(true);
      expect(result).toHaveBeenCalledTimes(1);
      expect(result).toHaveBeenCalledWith((hasDelta ? encodeSseEvent(DELTA) : "") + TIMEOUT);
      expect(jest.getTimerCount()).toBe(0);
    },
  );

  it.each(["reader", "request", "late-error"])(
    "%s를 취소하면 보류된 반복을 끝내고 이후 이벤트를 보내지 않는다",
    async (source) => {
      const request = new AbortController();
      const opened = Promise.withResolvers<AbortSignal>();
      const next = Promise.withResolvers<void>();
      const closed = Promise.withResolvers<void>();
      async function* events(signal: AbortSignal) {
        try {
          opened.resolve(signal);
          await next.promise;
          yield DELTA;
        } finally {
          closed.resolve();
        }
      }
      const enqueue = jest.spyOn(ReadableStreamDefaultController.prototype, "enqueue");
      const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
      const reader = respond(events, request.signal).body?.getReader();
      if (!reader) throw new Error("응답 본문이 없습니다.");
      const pending = reader.read();
      const signal = await opened.promise;

      if (source === "reader") await reader.cancel();
      else request.abort();
      if (source === "late-error") next.reject(new Error("취소 뒤에 도착한 오류"));
      else next.resolve();
      await closed.promise;

      expect(signal.aborted).toBe(true);
      await expect(pending).resolves.toEqual({ done: true, value: undefined });
      expect(enqueue).not.toHaveBeenCalled();
      expect(errorLog).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    },
  );

  it("두 타임아웃과 요청 취소가 같은 틱에 예정되면 먼저 발생한 종료만 처리한다", async () => {
    const request = new AbortController();
    const { open, next, close } = stallUntilReturn();
    const deadline = EXPLANATION_TIMEOUTS.firstEventTimeoutMs;
    const response = createSseResponse(open, {
      mode: "mock",
      requestSignal: request.signal,
      firstEventTimeoutMs: deadline,
      totalTimeoutMs: deadline,
    });
    const wire = response.text();
    setTimeout(() => request.abort(), deadline);

    await jest.advanceTimersByTimeAsync(deadline);

    expect(request.signal.aborted).toBe(true);
    await expect(wire).resolves.toBe(TIMEOUT);
    expect(next).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it("타임아웃 이벤트를 읽기 전에 본문을 취소하면 반복자를 다시 정리하지 않는다", async () => {
    const { open, next, close } = stallUntilReturn();
    const body = respond(open).body;
    if (!body) throw new Error("응답 본문이 없습니다.");

    await jest.advanceTimersByTimeAsync(EXPLANATION_TIMEOUTS.firstEventTimeoutMs);
    expect(next).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    await body.cancel();

    expect(close).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it("이미 취소된 요청을 받으면 반복자를 열지 않는다", async () => {
    const request = new AbortController();
    request.abort();
    const open = jest.fn<ReturnType<OpenEvents>, Parameters<OpenEvents>>();

    const wire = await respond(open, request.signal).text();

    expect(wire).toBe("");
    expect(open).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("반복자가 예외를 던지면 상세 메시지 없이 internal 이벤트를 보낸다", async () => {
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    async function* events() {
      yield DELTA;
      throw new TypeError("비공개 업스트림 본문");
    }

    const wire = await respond(events).text();

    expect(wire).toBe(encodeSseEvent(DELTA) + encodeSseEvent(toErrorEvent("internal")));
    expect(errorLog).toHaveBeenCalledWith("[explanation] internal", "TypeError");
    expect(jest.getTimerCount()).toBe(0);
  });

  it("Error 객체가 아닌 거부 사유를 받으면 로그에 값을 남기지 않는다", async () => {
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    const upstream: AsyncIterable<ExplanationEvent> = {
      [Symbol.asyncIterator]: () => ({ next: () => Promise.reject("비공개 사유") }),
    };

    const wire = await respond(() => upstream).text();

    expect(wire).toBe(encodeSseEvent(toErrorEvent("internal")));
    expect(errorLog).toHaveBeenCalledWith("[explanation] internal", "UnknownError");
  });
});
