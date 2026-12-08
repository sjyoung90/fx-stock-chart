import { act, renderHook } from "@testing-library/react";
import { StrictMode } from "react";

import {
  ExplanationRequestError,
  requestExplanation,
  type ExplanationStream,
} from "@/features/return-chart/api/request-explanation";
import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import type { ExplanationEvent, ExplanationRequest } from "@/features/return-chart/lib/types";
import { createExplanationChannel } from "@/test-utils/explanation-channel";

import { CLIENT_TIMEOUT_MS, useExplanation } from "../use-explanation";

jest.mock("@/features/return-chart/api/request-explanation", () => ({
  ...jest.requireActual<typeof import("@/features/return-chart/api/request-explanation")>(
    "@/features/return-chart/api/request-explanation",
  ),
  requestExplanation: jest.fn(),
}));

const requestMock = jest.mocked(requestExplanation);
const REQUEST: ExplanationRequest = { symbol: "HLVR", period: "1y" };
const DELTA: ExplanationEvent = { type: "delta", text: "받은 부분" };
const DONE: ExplanationEvent = { type: "done", isMock: true, isTruncated: true };

function mockChannel() {
  const channel = createExplanationChannel();
  requestMock.mockImplementationOnce(async (_request, { signal }) => channel.stream(signal));
  return channel;
}

function renderExplanation() {
  return renderHook(() => useExplanation(REQUEST));
}

function mockStalledEvents() {
  const pending = Promise.withResolvers<IteratorResult<ExplanationEvent>>();
  const next = jest.fn(() => pending.promise);
  const close = jest.fn(async () => ({ done: true as const, value: undefined }));
  requestMock.mockResolvedValueOnce({
    mode: "mock",
    events: { [Symbol.asyncIterator]: () => ({ next, return: close }) },
  });
  return { pending, next, close };
}

describe("useExplanation", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    requestMock.mockReset();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    window.history.replaceState(null, "", "/");
  });

  it("StrictMode에서 마운트하면 대기하고 같은 틱에 두 번 시작하면 한 번만 요청한다", async () => {
    const channel = mockChannel();
    const { result } = renderHook(() => useExplanation(REQUEST), { wrapper: StrictMode });
    expect(result.current.state.phase).toBe("idle");
    expect(requestMock).not.toHaveBeenCalled();
    window.history.replaceState(null, "", "/?mock=mid-error");

    await act(async () => {
      result.current.start();
      result.current.start();
    });

    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(requestMock).toHaveBeenCalledWith(REQUEST, {
      signal: channel.lastSignal(),
      mockScenario: "mid-error",
    });
    expect(result.current.state).toMatchObject({ phase: "loading", mode: "mock" });
    await act(async () => channel.push(DELTA));
    expect(result.current.state).toMatchObject({ phase: "streaming", text: "받은 부분" });
    await act(async () => channel.push(DONE));
    expect(result.current.state).toMatchObject({
      phase: "completed",
      text: "받은 부분",
      isTruncated: true,
    });
    const completed = result.current.state;
    act(() => result.current.cancel());
    expect(result.current.state).toBe(completed);
  });

  it.each([
    { outcome: "완료", event: DONE, phase: "completed" },
    { outcome: "오류", event: toErrorEvent("upstream_error"), phase: "error" },
  ])(
    "$outcome 후 다시 시작하면 새 요청을 보내고 이전 응답을 초기화한다",
    async ({ event, phase }) => {
      const first = mockChannel();
      const second = mockChannel();
      const { result } = renderExplanation();
      await act(async () => result.current.start());
      await act(async () => first.push(DELTA));
      await act(async () => first.push(event));
      expect(result.current.state).toMatchObject({ phase, text: DELTA.text });

      await act(async () => result.current.start());

      expect(requestMock).toHaveBeenCalledTimes(2);
      expect(second.lastSignal()).not.toBe(first.lastSignal());
      expect(second.lastSignal()?.aborted).toBe(false);
      expect(result.current.state).toMatchObject({
        phase: "loading",
        text: "",
        errorCode: null,
        isTruncated: false,
      });
      await act(async () => second.push(DONE));
    },
  );

  it("중단 후 재생성하면 받은 부분을 즉시 지우고 새 요청을 시작한다", async () => {
    const first = mockChannel();
    const second = mockChannel();
    const { result } = renderExplanation();
    await act(async () => result.current.start());
    await act(async () => first.push(DELTA));

    await act(async () => result.current.cancel());
    expect(result.current.state).toMatchObject({ phase: "cancelled", text: "받은 부분" });
    expect(first.lastSignal()?.aborted).toBe(true);
    await act(async () => result.current.start());

    expect(result.current.state).toMatchObject({ phase: "loading", text: "", mode: "mock" });
    expect(second.lastSignal()?.aborted).toBe(false);
    await act(async () => second.push(DONE));
  });

  it.each(["늦은 조각", "늦은 오류"])(
    "중단 직후 새로 시작하면 %s와 이전 정리가 새 요청을 건드리지 않는다",
    async (late) => {
      const stale = mockStalledEvents();
      const fresh = mockChannel();
      const { result } = renderExplanation();
      await act(async () => result.current.start());
      expect(stale.next).toHaveBeenCalledTimes(1);

      await act(async () => {
        result.current.cancel();
        result.current.start();
      });
      await act(async () => {
        if (late === "늦은 조각") stale.pending.resolve({ done: false, value: DELTA });
        else stale.pending.reject(new DOMException("이전 요청 취소", "AbortError"));
      });
      await act(async () => result.current.start());

      expect(requestMock).toHaveBeenCalledTimes(2);
      expect(result.current.state).toMatchObject({ phase: "loading", text: "" });
      expect(fresh.lastSignal()?.aborted).toBe(false);
      if (late === "늦은 조각") expect(stale.close).toHaveBeenCalledTimes(1);
      await act(async () => fresh.push(DONE));
      expect(result.current.state.phase).toBe("completed");
    },
  );

  it("헤더가 오기 전에 언마운트하면 요청을 취소하고 이후 스트림을 열지 않는다", async () => {
    const setTimer = jest.spyOn(window, "setTimeout");
    const clearTimer = jest.spyOn(window, "clearTimeout");
    const pending = Promise.withResolvers<ExplanationStream>();
    const open = jest.fn(() => ({ next: async () => ({ done: true as const, value: undefined }) }));
    requestMock.mockReturnValueOnce(pending.promise);
    const { result, unmount } = renderExplanation();
    await act(async () => result.current.start());
    const signal = requestMock.mock.calls[0][1].signal;
    const timerIndex = setTimer.mock.calls.findIndex(([, delay]) => delay === CLIENT_TIMEOUT_MS);

    unmount();
    await act(async () =>
      pending.resolve({ mode: "mock", events: { [Symbol.asyncIterator]: open } }),
    );

    expect(signal.aborted).toBe(true);
    expect(open).not.toHaveBeenCalled();
    expect(timerIndex).toBeGreaterThanOrEqual(0);
    expect(clearTimer).toHaveBeenCalledWith(setTimer.mock.results[timerIndex].value);
  });

  it("응답 중에 언마운트하면 늦게 도착한 조각을 버리고 반복자를 닫는다", async () => {
    const stale = mockStalledEvents();
    const { result, unmount } = renderExplanation();
    await act(async () => result.current.start());

    unmount();
    await act(async () => stale.pending.resolve({ done: false, value: DELTA }));

    expect(requestMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(stale.next).toHaveBeenCalledTimes(1);
    expect(stale.close).toHaveBeenCalledTimes(1);
  });

  it("50초가 지나면 요청을 취소하고 받은 부분과 timeout 코드를 유지한다", async () => {
    const channel = mockChannel();
    const { result } = renderExplanation();
    await act(async () => result.current.start());
    await act(async () => channel.push(DELTA));

    await act(async () => jest.advanceTimersByTimeAsync(CLIENT_TIMEOUT_MS - 1));
    expect(result.current.state.phase).toBe("streaming");
    await act(async () => jest.advanceTimersByTimeAsync(1));

    expect(channel.lastSignal()?.aborted).toBe(true);
    expect(result.current.state).toMatchObject({
      phase: "error",
      errorCode: "timeout",
      text: "받은 부분",
    });
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each(["end", "error-event", "read-throw"])(
    "부분 응답 뒤 %s가 발생하면 받은 부분과 해당 오류를 유지한다",
    async (termination) => {
      const channel = mockChannel();
      const { result } = renderExplanation();
      await act(async () => result.current.start());
      await act(async () => channel.push(DELTA));

      await act(async () => {
        if (termination === "end") await channel.end();
        else if (termination === "error-event") await channel.push(toErrorEvent("upstream_error"));
        else await channel.fail(new ExplanationRequestError("stream_interrupted"));
      });

      expect(result.current.state).toMatchObject({
        phase: "error",
        errorCode: termination === "error-event" ? "upstream_error" : "stream_interrupted",
        text: "받은 부분",
      });
    },
  );

  it("요청 어댑터에서 알 수 없는 오류를 던지면 network로 표시한다", async () => {
    requestMock.mockRejectedValueOnce(new Error("알 수 없는 실패"));
    const { result } = renderExplanation();

    await act(async () => result.current.start());

    expect(result.current.state).toMatchObject({ phase: "error", errorCode: "network" });
  });
});
