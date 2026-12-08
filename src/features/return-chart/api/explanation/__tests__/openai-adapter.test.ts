/** @jest-environment node */
import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";

import { OPENAI_RESPONSES_URL, streamOpenAiExplanation } from "../openai-adapter";

const PROMPT = { instructions: "고정 지침", input: "분해 값" };
const CONFIG = { apiKey: "dummy-key", model: "gpt-6-luna", maxOutputTokens: 500 };
const PRIVATE_MESSAGE = "비공개 업스트림 메시지";
const DELTA = { type: "response.output_text.delta", delta: "원화 수익률" };
const encoder = new TextEncoder();

function data(value: unknown) {
  return `data: ${JSON.stringify(value)}\n\n`;
}

function streamResponse(wire: string) {
  return new Response(wire, { headers: { "Content-Type": "text/event-stream" } });
}

async function collect(fetchImpl: typeof fetch, signal = new AbortController().signal) {
  const events = [];
  for await (const event of streamOpenAiExplanation(PROMPT, CONFIG, signal, fetchImpl)) {
    events.push(event);
  }
  return events;
}

describe("streamOpenAiExplanation", () => {
  it("Responses API에 지침과 값, 스트리밍 설정, 동일한 취소 신호를 보낸다", async () => {
    const signal = new AbortController().signal;
    const fetchImpl = jest
      .fn()
      .mockResolvedValue(streamResponse(data(DELTA) + data({ type: "response.completed" })));

    await expect(collect(fetchImpl, signal)).resolves.toEqual([
      { type: "delta", text: DELTA.delta },
      { type: "done", isMock: false, isTruncated: false },
    ]);
    expect(fetchImpl).toHaveBeenCalledWith(OPENAI_RESPONSES_URL, {
      method: "POST",
      headers: {
        Authorization: "Bearer dummy-key",
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: expect.any(String),
      signal,
    });
    expect(OPENAI_RESPONSES_URL).toBe("https://api.openai.com/v1/responses");
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({
      model: CONFIG.model,
      ...PROMPT,
      stream: true,
      max_output_tokens: CONFIG.maxOutputTokens,
      store: false,
      reasoning: { effort: "none" },
    });
  });

  it("이벤트 이름 대신 data의 type을 쓰고 잘못된 JSON과 무관한 이벤트를 건너뛴다", async () => {
    const wire =
      "data: {\n\n" +
      data(null) +
      data({ type: "response.created" }) +
      data({ ...DELTA, delta: "" }) +
      data({ ...DELTA, delta: 12 }) +
      "event: response.failed\n" +
      data(DELTA) +
      data({ ...DELTA, delta: "을 설명합니다." }) +
      data({
        type: "response.incomplete",
        response: { incomplete_details: { reason: "max_output_tokens" } },
      }) +
      data({ type: "response.completed" });

    await expect(collect(jest.fn().mockResolvedValue(streamResponse(wire)))).resolves.toEqual([
      { type: "delta", text: DELTA.delta },
      { type: "delta", text: "을 설명합니다." },
      { type: "done", isMock: false, isTruncated: true },
    ]);
  });

  it.each([
    ["response.completed", "upstream_error"],
    ["response.incomplete", "incomplete"],
  ] as const)("텍스트 없이 %s로 끝나면 %s 이벤트를 보낸다", async (type, code) => {
    const fetchImpl = jest.fn().mockResolvedValue(streamResponse(data({ type })));

    await expect(collect(fetchImpl)).resolves.toEqual([toErrorEvent(code)]);
  });

  it.each(["response.failed", "error"])(
    "%s의 코드만 변환하고 업스트림 문구는 버린다",
    async (type) => {
      for (const [code, expected] of [
        ["rate_limit_exceeded", "rate_limited"],
        ["server_error", "upstream_error"],
        [null, "upstream_error"],
      ] as const) {
        const error = { code, message: PRIVATE_MESSAGE };
        const event = type === "error" ? { type, ...error } : { type, response: { error } };
        const fetchImpl = jest.fn().mockResolvedValue(streamResponse(data(event)));

        await expect(collect(fetchImpl)).resolves.toEqual([toErrorEvent(expected)]);
      }
    },
  );

  it.each([
    [401, "auth"],
    [403, "auth"],
    [429, "rate_limited"],
    [400, "internal"],
    [500, "upstream_error"],
  ] as const)("HTTP %i는 %s로 변환하고 본문과 키를 기록하지 않는다", async (status, code) => {
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const cancel = jest.fn();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(PRIVATE_MESSAGE));
      },
      cancel,
    });
    const read = jest.spyOn(body, "getReader");
    const fetchImpl = jest.fn().mockResolvedValue(new Response(body, { status }));

    await expect(collect(fetchImpl)).resolves.toEqual([toErrorEvent(code)]);
    expect(read).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(log.mock.calls).toEqual([["[explanation] upstream", status]]);
  });

  it("response.failed에서 response.error가 빠지면 최상위 코드를 읽지 않는다", async () => {
    const wire = data({ type: "response.failed", code: "rate_limit_exceeded" });
    const fetchImpl = jest.fn().mockResolvedValue(streamResponse(wire));

    await expect(collect(fetchImpl)).resolves.toEqual([toErrorEvent("upstream_error")]);
  });

  it("최종 이벤트 없는 EOF 앞에서 받은 텍스트 다음에 오류를 보낸다", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(streamResponse(data(DELTA)));

    await expect(collect(fetchImpl)).resolves.toEqual([
      { type: "delta", text: DELTA.delta },
      toErrorEvent("upstream_error"),
    ]);
  });

  it("본문이 없거나 fetch 또는 스트림 읽기에 실패하면 업스트림 오류만 보낸다", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new Error(PRIVATE_MESSAGE));
      },
    });

    for (const fetchImpl of [
      jest.fn().mockResolvedValue(new Response(null)),
      jest.fn().mockRejectedValue(new Error(PRIVATE_MESSAGE)),
      jest.fn().mockResolvedValue(new Response(body)),
    ]) {
      await expect(collect(fetchImpl)).resolves.toEqual([toErrorEvent("upstream_error")]);
    }
  });

  it("요청이 이미 중단됐으면 fetch를 시작하지 않는다", async () => {
    const fetchImpl = jest.fn();

    await expect(collect(fetchImpl, AbortSignal.abort())).resolves.toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("응답 전에 fetch가 중단되면 이벤트 없이 끝낸다", async () => {
    const abort = new AbortController();
    const fetchImpl = jest.fn().mockImplementation(() => {
      abort.abort();
      return Promise.reject(abort.signal.reason);
    });

    await expect(collect(fetchImpl, abort.signal)).resolves.toEqual([]);
  });

  it.each([200, 429])(
    "HTTP %i 응답을 받는 순간 중단하면 본문을 읽지 않고 취소한다",
    async (status) => {
      const abort = new AbortController();
      const cancel = jest.fn();
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(data(DELTA)));
        },
        cancel,
      });
      const getReader = jest.spyOn(body, "getReader");
      const log = jest.spyOn(console, "error").mockImplementation(() => {});
      const response = new Response(body, { status });
      const fetchImpl = jest.fn().mockImplementation(async () => {
        abort.abort();
        return response;
      });

      const events = await collect(fetchImpl, abort.signal);

      expect(events).toEqual([]);
      expect(getReader).not.toHaveBeenCalled();
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(log).not.toHaveBeenCalled();
    },
  );

  it("첫 delta를 받은 뒤 중단하면 같은 조각에 있던 다음 delta를 버린다", async () => {
    const abort = new AbortController();
    const cancel = jest.fn();
    const body = new ReadableStream({
      start(controller) {
        const wire = data(DELTA) + data({ ...DELTA, delta: "중단 후 전달되면 안 되는 문장" });
        controller.enqueue(encoder.encode(wire));
      },
      cancel,
    });
    const stream = streamOpenAiExplanation(
      PROMPT,
      CONFIG,
      abort.signal,
      jest.fn().mockResolvedValue(new Response(body)),
    );

    const first = await stream.next();
    abort.abort();
    const next = await stream.next();

    expect(first).toEqual({ done: false, value: { type: "delta", text: DELTA.delta } });
    expect(next).toEqual({ done: true, value: undefined });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(body.locked).toBe(false);
  });

  it("스트림을 읽다가 중단하면 추가 이벤트 없이 리더를 정리한다", async () => {
    const abort = new AbortController();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(data(DELTA)));
        abort.signal.addEventListener("abort", () => controller.error(abort.signal.reason), {
          once: true,
        });
      },
    });
    const stream = streamOpenAiExplanation(
      PROMPT,
      CONFIG,
      abort.signal,
      jest.fn().mockResolvedValue(new Response(body)),
    );

    await expect(stream.next()).resolves.toEqual({
      done: false,
      value: { type: "delta", text: DELTA.delta },
    });
    const pending = stream.next();
    abort.abort();
    await expect(pending).resolves.toMatchObject({ done: true });
    expect(body.locked).toBe(false);
  });
});
