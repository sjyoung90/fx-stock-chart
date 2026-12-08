/** @jest-environment node */
import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import type {
  ExplanationEvent,
  ExplanationInput,
  MockScenario,
} from "@/features/return-chart/lib/types";

import { buildMockExplanation, MOCK_TIMING, streamMockExplanation } from "../mock-adapter";

const INPUT: ExplanationInput = {
  symbolName: "Halvorsen Robotics",
  symbolCode: "HLVR",
  periodLabel: "1년",
  window: { start: "2025-07-28", end: "2026-07-28" },
  priceReturn: "+22.00%",
  fxReturn: "+5.34%",
  krwReturn: "+28.52%",
  pricePart: "+22.00%p",
  fxPart: "+5.34%p",
  crossTerm: "+1.18%p",
  fxImpact: "+6.52%p",
  summary: "요약",
};

describe("Mock 해설 생성기", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("표시값을 받으면 같은 숫자와 세 문단으로 설명한다", () => {
    const text = buildMockExplanation(INPUT);

    expect(text.split("\n\n")).toHaveLength(3);
    for (const value of [
      INPUT.priceReturn,
      INPUT.fxReturn,
      INPUT.krwReturn,
      INPUT.crossTerm,
      INPUT.fxPart,
      INPUT.fxImpact,
    ]) {
      expect(text).toContain(value);
    }
    expect(text).toContain("주가는 샘플 데이터입니다.");
  });

  it("교차항 표시값을 끼워 넣으면 조사가 숫자 대신 용어에 붙는다", () => {
    const [, explanation] = buildMockExplanation(INPUT).split("\n\n");

    expect(explanation).toContain(`환율 몫(${INPUT.fxPart})과 교차항(${INPUT.crossTerm})의 합`);
    expect(explanation).toContain(
      `원화 수익률(${INPUT.krwReturn})에서 주가 수익률(${INPUT.priceReturn})을 뺀 값`,
    );
  });

  it.each<[MockScenario, boolean, ExplanationEvent | undefined]>([
    ["normal", false, { type: "done", isMock: true, isTruncated: false }],
    ["slow-start", false, { type: "done", isMock: true, isTruncated: false }],
    ["mid-error", true, toErrorEvent("upstream_error")],
    ["truncated", true, undefined],
  ])(
    "%s를 요청하면 정해진 조각 수와 종료 이벤트를 보낸다",
    async (scenario, isPartial, terminal) => {
      const input = { ...INPUT, priceReturn: "🙂+22.00%" };
      const all = Array.from(buildMockExplanation(input));
      const chunkSize = 1;
      const expectedCount = isPartial
        ? Math.ceil(all.length * MOCK_TIMING.failAfterRatio)
        : all.length;
      const stream = streamMockExplanation(input, scenario, new AbortController().signal, {
        ...MOCK_TIMING,
        chunkSize,
      });
      const events: ExplanationEvent[] = [];
      const consume = async () => {
        for await (const event of stream) events.push(event);
      };
      const result = consume();

      await jest.runAllTimersAsync();
      await result;

      const deltas = events.filter((event) => event.type === "delta");
      expect(deltas.map(({ text }) => text)).toEqual(all.slice(0, expectedCount));
      expect(events.slice(expectedCount)).toEqual(terminal ? [terminal] : []);
      expect(jest.getTimerCount()).toBe(0);
    },
  );

  it("slow-start를 요청하면 6초 뒤에 처음 보내고 40ms마다 다음 조각을 보낸다", async () => {
    const controller = new AbortController();
    const stream = streamMockExplanation(INPUT, "slow-start", controller.signal);
    const first = jest.fn();
    const firstEvent = stream.next().then(first);

    await jest.advanceTimersByTimeAsync(5999);
    expect(first).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await firstEvent;
    expect(first).toHaveBeenCalledWith({
      done: false,
      value: { type: "delta", text: expect.any(String) },
    });

    const later = jest.fn();
    const next = stream.next().then(later);
    await jest.advanceTimersByTimeAsync(39);
    expect(later).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await next;
    expect(later).toHaveBeenCalledTimes(1);
    await stream.return();
  });

  it("첫 조각을 기다리다가 취소하면 이벤트 없이 타이머를 지운다", async () => {
    const controller = new AbortController();
    const stream = streamMockExplanation(INPUT, "slow-start", controller.signal);
    const first = stream.next();
    expect(jest.getTimerCount()).toBe(1);

    controller.abort();

    await expect(first).resolves.toEqual({ done: true, value: undefined });
    expect(jest.getTimerCount()).toBe(0);
  });

  it("마지막 조각을 받은 뒤 취소하면 done을 보내지 않는다", async () => {
    const controller = new AbortController();
    const stream = streamMockExplanation(INPUT, "normal", controller.signal, {
      ...MOCK_TIMING,
      chunkSize: 10000,
    });
    const first = stream.next();
    await jest.runAllTimersAsync();
    expect((await first).done).toBe(false);

    controller.abort();

    await expect(stream.next()).resolves.toEqual({ done: true, value: undefined });
    expect(jest.getTimerCount()).toBe(0);
  });

  it("이미 취소된 요청이면 시작 타이머를 예약하지 않는다", async () => {
    const controller = new AbortController();
    controller.abort();
    const stream = streamMockExplanation(INPUT, "normal", controller.signal);

    await expect(stream.next()).resolves.toEqual({ done: true, value: undefined });
    expect(jest.getTimerCount()).toBe(0);
  });

  it("조각 사이의 대기를 취소하면 남은 이벤트를 보내지 않는다", async () => {
    const controller = new AbortController();
    const stream = streamMockExplanation(INPUT, "normal", controller.signal);
    const first = stream.next();
    await jest.advanceTimersByTimeAsync(MOCK_TIMING.openDelayMs);
    expect((await first).done).toBe(false);
    const later = stream.next();

    controller.abort();

    await expect(later).resolves.toEqual({ done: true, value: undefined });
    expect(jest.getTimerCount()).toBe(0);
  });

  it("대기가 풀린 틱에 곧바로 취소하면 조각을 내보내지 않는다", async () => {
    const controller = new AbortController();
    const stream = streamMockExplanation(INPUT, "normal", controller.signal);
    const first = stream.next();

    jest.advanceTimersByTime(MOCK_TIMING.openDelayMs);
    controller.abort();

    await expect(first).resolves.toEqual({ done: true, value: undefined });
    expect(jest.getTimerCount()).toBe(0);
  });
});
