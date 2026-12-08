/** @jest-environment node */
import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import { buildBreakdownDisplay } from "@/features/return-chart/lib/breakdown-display";
import { buildComparison } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { toErrorEvent } from "@/features/return-chart/lib/explanation-errors";
import { buildExplanationInput } from "@/features/return-chart/lib/explanation-input";
import { resolvePeriodRange } from "@/features/return-chart/lib/period-window";
import type {
  ExplanationEvent,
  Period,
  RateHistoryResult,
  SymbolCode,
} from "@/features/return-chart/lib/types";

import { errorResponse, handleExplanationPost } from "../handle-explanation-post";
import type { LlmEnv } from "../llm-config";
import { MAX_REQUEST_BYTES } from "../parse-request";
import { EXPLANATION_TIMEOUTS } from "../sse-response";

const URL = "http://localhost/api/explanation";
const JSON_HEADER = { "content-type": "application/json" };
const VALID = JSON.stringify({ symbol: "HLVR", period: "1y" });
const RATES: RateHistoryResult = { status: "success", points: ECB_RATES };
const PRICES = getSymbolPrices(DATA_RANGE);

function setup(env: LlmEnv = { NODE_ENV: "development" }) {
  return {
    env,
    loadPrices: jest.fn(() => PRICES),
    loadRates: jest.fn<Promise<RateHistoryResult>, []>().mockResolvedValue(RATES),
    streamMock: jest.fn(async function* (): AsyncGenerator<ExplanationEvent, void, undefined> {
      yield { type: "done", isMock: true, isTruncated: false };
    }),
    streamOpenAi: jest.fn(async function* (): AsyncGenerator<ExplanationEvent, void, undefined> {
      yield toErrorEvent("upstream_error");
    }),
    timeouts: EXPLANATION_TIMEOUTS,
  };
}

function post(body: BodyInit | null = VALID, headers: HeadersInit = JSON_HEADER, query = "") {
  return new Request(URL + query, { method: "POST", headers, body });
}

describe("handleExplanationPost", () => {
  it.each<[SymbolCode, Period, string]>([
    ["HLVR", "1y", "+6.52%p"],
    ["BRMF", "1m", "−4.95%p"],
  ])(
    "%s %s를 요청하면 표시 모델과 동일한 값을 Mock에 전달한다",
    async (symbol, period, fxImpact) => {
      const deps = setup();
      const sample = (await PRICES).find((item) => item.symbol.code === symbol);
      if (!sample) throw new Error("테스트 종목을 찾지 못했습니다.");
      const view = buildComparison(
        sample.points,
        ECB_RATES,
        resolvePeriodRange(period, DATA_RANGE.end),
      );
      if (!view) throw new Error("테스트 기간의 분해 뷰가 없습니다.");
      const expected = buildExplanationInput(
        buildBreakdownDisplay({ symbol: sample.symbol, period, changes: view.changes }),
        view.window,
      );

      const response = await handleExplanationPost(
        post(JSON.stringify({ symbol, period }), JSON_HEADER, "?mock=mid-error"),
        deps,
      );
      const wire = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get("X-LLM-Mode")).toBe("mock");
      expect(expected).toMatchObject({ fxImpact });
      expect(deps.streamMock).toHaveBeenCalledWith(expected, "mid-error", expect.any(AbortSignal));
      expect(deps.streamOpenAi).not.toHaveBeenCalled();
      expect(wire).toContain("event: done\n");
    },
  );

  it("가드가 열리면 서버 분해 값으로 실제 모드를 시작하고 실패해도 Mock을 호출하지 않는다", async () => {
    const deps = setup({ NODE_ENV: "development", LLM_MODE: "openai", OPENAI_API_KEY: "dummy" });

    const response = await handleExplanationPost(post(VALID, JSON_HEADER, "?mock=normal"), deps);
    const wire = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("X-LLM-Mode")).toBe("openai");
    expect(deps.streamOpenAi).toHaveBeenCalledWith(
      { instructions: expect.any(String), input: expect.stringContaining("+28.52%") },
      expect.objectContaining({ apiKey: "dummy", model: "gpt-6-luna", maxOutputTokens: 1200 }),
      expect.any(AbortSignal),
    );
    expect(wire).toContain('event: error\ndata: {"code":"upstream_error"');
    expect(deps.streamMock).not.toHaveBeenCalled();
  });

  it.each([null, "{", '{"symbol":"HLVR","period":"1y","krwReturn":0.5}', new Uint8Array([0xff])])(
    "잘못된 본문 %p를 받으면 데이터 조회 전에 400을 반환한다",
    async (body) => {
      const deps = setup();

      const response = await handleExplanationPost(post(body), deps);

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: { code: "invalid_request" } });
      expect(deps.loadPrices).not.toHaveBeenCalled();
      expect(deps.loadRates).not.toHaveBeenCalled();
    },
  );

  it("Content-Length가 한도를 넘으면 본문을 읽지 않는다", async () => {
    const deps = setup();
    const request = post(VALID, {
      ...JSON_HEADER,
      "content-length": String(MAX_REQUEST_BYTES + 1),
    });

    const response = await handleExplanationPost(request, deps);

    expect(response.status).toBe(400);
    expect(request.bodyUsed).toBe(false);
    expect(deps.loadRates).not.toHaveBeenCalled();
  });

  it("헤더 없이 받은 본문이 한도를 넘으면 전송을 취소하고 400을 반환한다", async () => {
    const deps = setup();
    const cancel = jest.fn();
    const pull = jest.fn((controller: ReadableStreamDefaultController<Uint8Array>) => {
      controller.enqueue(new TextEncoder().encode(VALID.padEnd(MAX_REQUEST_BYTES + 1)));
    });
    const body = new ReadableStream({ pull, cancel }, { highWaterMark: 0 });
    const options = { method: "POST", headers: JSON_HEADER, body, duplex: "half" };

    const response = await handleExplanationPost(new Request(URL, options), deps);

    expect(response.status).toBe(400);
    expect(deps.loadRates).not.toHaveBeenCalled();
    expect(pull).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("UTF-8 바이트가 한도와 같으면 허용하고 한 바이트 넘으면 거부한다", async () => {
    const withBom = "\uFEFF" + VALID.padEnd(MAX_REQUEST_BYTES - 3);

    const accepted = await handleExplanationPost(post(withBom), setup());
    const rejected = await handleExplanationPost(post(withBom + " "), setup());

    expect(accepted.status).toBe(200);
    expect(rejected.status).toBe(400);
    await accepted.text();
  });

  it("JSON이 아닌 미디어 타입이면 본문을 읽지 않는다", async () => {
    const request = post(VALID, { "content-type": "text/plain" });

    const response = await handleExplanationPost(request, setup());

    expect(response.status).toBe(400);
    expect(request.bodyUsed).toBe(false);
  });

  it.each<[RateHistoryResult, number, string]>([
    [{ status: "error", reason: "network" }, 502, "rates_unavailable"],
    [{ status: "empty" }, 422, "no_data"],
    [{ status: "success", points: [{ date: DATA_RANGE.end, rate: 1400 }] }, 422, "no_data"],
  ])("환율이 %p이면 스트림 대신 %d를 반환한다", async (rates, status, code) => {
    const deps = setup();
    deps.loadRates.mockResolvedValueOnce(rates);

    const response = await handleExplanationPost(post(), deps);

    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toMatchObject({ error: { code } });
    expect(deps.streamMock).not.toHaveBeenCalled();
  });

  it("요청 종목을 서버에서 찾을 수 없으면 422를 반환한다", async () => {
    const deps = setup();
    deps.loadPrices.mockResolvedValueOnce([]);

    const response = await handleExplanationPost(post(), deps);

    expect(response.status).toBe(422);
    expect(deps.streamMock).not.toHaveBeenCalled();
  });

  it("원화 환산 시작 값이 0으로 언더플로하면 분해 불가로 422를 반환한다", async () => {
    const deps = setup();
    deps.loadPrices.mockResolvedValueOnce([
      {
        symbol: { code: "HLVR", name: "Halvorsen Robotics" },
        points: [DATA_RANGE.start, DATA_RANGE.end].map((date) => ({
          date,
          price: Number.MIN_VALUE,
        })),
      },
    ]);
    deps.loadRates.mockResolvedValueOnce({
      status: "success",
      points: [{ date: DATA_RANGE.start, rate: 0.1 }],
    });

    const response = await handleExplanationPost(post(), deps);

    expect(response.status).toBe(422);
    expect(deps.streamMock).not.toHaveBeenCalled();
  });

  it("서버 조회 중 예외가 생기면 상세 메시지 없이 500을 반환한다", async () => {
    const deps = setup();
    deps.loadPrices.mockRejectedValueOnce(new Error("비공개 업스트림 본문"));

    const response = await handleExplanationPost(post(), deps);

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "internal",
        message: "해설을 만드는 중 문제가 생겼습니다.",
        isRetryable: true,
      },
    });
  });

  it("스트림 전 상태가 없는 오류를 HTTP로 만들면 500을 반환한다", async () => {
    const response = errorResponse("timeout");

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({ error: { code: "timeout" } });
  });
});
