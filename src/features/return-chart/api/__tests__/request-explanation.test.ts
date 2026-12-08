/** @jest-environment node */
import { encodeSseEvent } from "@/features/return-chart/lib/sse-encoder";
import type { ExplanationEvent, ExplanationRequest } from "@/features/return-chart/lib/types";

import { EXPLANATION_ENDPOINT, requestExplanation } from "../request-explanation";

const REQUEST: ExplanationRequest = { symbol: "HLVR", period: "1y" };
const SSE = { "Content-Type": "text/event-stream; charset=utf-8", "X-LLM-Mode": "mock" };
const DELTA: ExplanationEvent = { type: "delta", text: " 한글 " };
const DONE: ExplanationEvent = { type: "done", isMock: true, isTruncated: false };

function options(signal = new AbortController().signal, mockScenario: string | null = null) {
  return { signal, mockScenario };
}

describe("requestExplanation", () => {
  it("쿼리와 추가 필드가 있어도 요청 본문에 종목·기간만 보내고 종료 이벤트 뒤 읽기를 취소한다", async () => {
    const cancel = jest.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            "event: future\ndata: {\n\n" + [DELTA, DONE, DELTA].map(encodeSseEvent).join(""),
          ),
        );
      },
      cancel,
    });
    const fetchMock = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(body, { headers: SSE }));
    const request = { ...REQUEST, priceReturn: 0.3 };
    const config = options(new AbortController().signal, "slow start&x=1");

    const response = await requestExplanation(request, config);
    const events = await Array.fromAsync(response.events);

    expect(fetchMock).toHaveBeenCalledWith(`${EXPLANATION_ENDPOINT}?mock=slow+start%26x%3D1`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(REQUEST),
      signal: config.signal,
    });
    expect(response.mode).toBe("mock");
    expect(events).toEqual([DELTA, DONE]);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(body.locked).toBe(false);
  });

  it.each([
    ["openai", "openai"],
    ["unknown", null],
  ] as const)(
    "응답 헤더가 %s이고 최종 이벤트가 없으면 모드를 %p로 읽고 조각을 유지한다",
    async (header, mode) => {
      const fetchMock = jest
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          new Response(encodeSseEvent(DELTA), { headers: { ...SSE, "X-LLM-Mode": header } }),
        );

      const response = await requestExplanation(REQUEST, options());

      expect(response.mode).toBe(mode);
      await expect(Array.fromAsync(response.events)).resolves.toEqual([DELTA]);
      expect(fetchMock).toHaveBeenCalledWith(EXPLANATION_ENDPOINT, expect.anything());
    },
  );

  it.each([
    ['{"error":{"code":"invalid_request","message":"상세"}}', "invalid_request"],
    ['{"error":{"code":"invented"}}', "internal"],
    ['{"error":42}', "internal"],
    ["null", "internal"],
    ["{", "internal"],
  ])("HTTP 오류의 본문이 %s이면 앱 코드 %s로 변환한다", async (body, code) => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body, { status: 400 }));

    await expect(requestExplanation(REQUEST, options())).rejects.toMatchObject({ code });
  });

  it.each([new Response("본문"), new Response(null, { headers: SSE })])(
    "성공 응답 %p가 SSE 형식이나 본문을 빠뜨리면 internal을 반환한다",
    async (response) => {
      jest.spyOn(globalThis, "fetch").mockResolvedValue(response);

      await expect(requestExplanation(REQUEST, options())).rejects.toMatchObject({
        code: "internal",
      });
    },
  );

  it("fetch가 연결 오류로 실패하면 network를 반환한다", async () => {
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("연결 실패"));

    await expect(requestExplanation(REQUEST, options())).rejects.toMatchObject({ code: "network" });
  });

  it.each(["fetch", "stream", "http-error"])(
    "%s를 읽는 중 취소되면 원래 오류를 전달한다",
    async (phase) => {
      const failure = new DOMException("취소", "AbortError");
      const fetchMock = jest.spyOn(globalThis, "fetch");
      if (phase === "fetch") fetchMock.mockRejectedValue(failure);
      else
        fetchMock.mockResolvedValue(
          new Response(new ReadableStream({ pull: (controller) => controller.error(failure) }), {
            headers: SSE,
            status: phase === "http-error" ? 502 : 200,
          }),
        );

      const result = requestExplanation(REQUEST, options());

      if (phase === "stream")
        await expect(Array.fromAsync((await result).events)).rejects.toBe(failure);
      else await expect(result).rejects.toBe(failure);
    },
  );

  it("fetch가 AbortError 이외의 취소 사유를 던져도 그대로 전달한다", async () => {
    const controller = new AbortController();
    const reason = Symbol("취소");
    controller.abort(reason);
    jest.spyOn(globalThis, "fetch").mockRejectedValue(reason);

    await expect(requestExplanation(REQUEST, options(controller.signal))).rejects.toBe(reason);
  });

  it.each([
    new Response('event: delta\ndata: {"text":""}\n\n', { headers: SSE }),
    new Response(
      new ReadableStream({ pull: (controller) => controller.error(new TypeError("읽기 실패")) }),
      { headers: SSE },
    ),
  ])("본문 %p의 이벤트나 읽기가 잘못되면 stream_interrupted를 반환한다", async (body) => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(body);
    const { events } = await requestExplanation(REQUEST, options());

    await expect(events[Symbol.asyncIterator]().next()).rejects.toMatchObject({
      code: "stream_interrupted",
    });
  });

  it("오류 이벤트 이후에 다른 조각이 와도 오류를 마지막 이벤트로 내보낸다", async () => {
    const error: ExplanationEvent = {
      type: "error",
      code: "upstream_error",
      message: "앱 오류",
      isRetryable: true,
    };
    jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response([DELTA, error, DONE].map(encodeSseEvent).join(""), { headers: SSE }),
      );

    const { events } = await requestExplanation(REQUEST, options());

    await expect(Array.fromAsync(events)).resolves.toEqual([DELTA, error]);
  });
});
