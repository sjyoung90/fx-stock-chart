/** @jest-environment node */
import { buildRatesUrl, fetchUsdKrwRates, parseRatesResponse } from "../frankfurter";

const RANGE = { start: "2025-07-28", end: "2026-07-28" };

function row(date: string, rate: unknown = 1400, overrides: Record<string, unknown> = {}) {
  return { date, base: "USD", quote: "KRW", rate, ...overrides };
}

function respondWith(body: unknown, status = 200) {
  return jest
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe("buildRatesUrl", () => {
  it("v2 ECB USD→KRW 범위 요청 주소를 만든다", () => {
    expect(buildRatesUrl(RANGE)).toBe(
      "https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW&from=2025-07-28&to=2026-07-28&providers=ecb",
    );
  });
});

describe("parseRatesResponse", () => {
  it("정상 응답을 날짜·환율 목록으로 바꾼다", () => {
    const body = [row("2025-07-28", 1385.45), row("2026-07-28", 1459.45)];

    expect(parseRatesResponse(body, RANGE)).toEqual([
      { date: "2025-07-28", rate: 1385.45 },
      { date: "2026-07-28", rate: 1459.45 },
    ]);
  });

  it("빈 배열이면 빈 배열을 돌려준다", () => {
    expect(parseRatesResponse([], RANGE)).toEqual([]);
  });

  it("첫 행이 범위 시작 이전이면 허용한다 (시작일 값이 없을 때 이전 값이 첫 행)", () => {
    const body = [row("2025-07-25", 1380), row("2025-07-29", 1390)];

    expect(parseRatesResponse(body, RANGE)).toEqual([
      { date: "2025-07-25", rate: 1380 },
      { date: "2025-07-29", rate: 1390 },
    ]);
  });

  it.each([
    ["배열이 아님", { rates: [] }],
    ["행이 객체가 아님", ["2025-07-28"]],
    ["행이 null", [null]],
    ["date 누락", [{ base: "USD", quote: "KRW", rate: 1400 }]],
    ["잘못된 날짜", [row("2026-02-30")]],
    ["날짜 형식이 다름", [row("2026/07/28")]],
    ["base가 USD가 아님", [row("2025-07-28", 1400, { base: "EUR" })]],
    ["quote가 KRW가 아님", [row("2025-07-28", 1400, { quote: "JPY" })]],
    ["rate 누락", [{ date: "2025-07-28", base: "USD", quote: "KRW" }]],
    ["rate가 문자열", [row("2025-07-28", "1400")]],
    ["rate가 0", [row("2025-07-28", 0)]],
    ["rate가 음수", [row("2025-07-28", -1)]],
    ["rate가 유한수가 아님", [row("2025-07-28", Infinity)]],
    ["날짜 내림차순", [row("2025-07-29"), row("2025-07-28")]],
    ["날짜 중복", [row("2025-07-28"), row("2025-07-28")]],
    ["둘째 행이 범위 시작 이전", [row("2025-07-24"), row("2025-07-25")]],
    ["끝 행이 범위 끝 이후", [row("2026-07-28"), row("2026-07-29")]],
    ["첫 행이 범위 끝 이후", [row("2026-07-29")]],
  ])("%s이면 형식 오류를 던진다", (_, body) => {
    expect(() => parseRatesResponse(body, RANGE)).toThrow();
  });
});

describe("fetchUsdKrwRates", () => {
  it("요청 주소로 시간 제한 신호를 붙여 요청한다", async () => {
    const fetchSpy = respondWith([row("2025-07-28")]);

    await fetchUsdKrwRates(RANGE);

    expect(fetchSpy).toHaveBeenCalledWith(buildRatesUrl(RANGE), {
      signal: expect.any(AbortSignal),
    });
  });

  it("정상 응답이면 success와 환율 목록을 돌려준다", async () => {
    respondWith([row("2025-07-28", 1385.45), row("2026-07-28", 1459.45)]);

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({
      status: "success",
      points: [
        { date: "2025-07-28", rate: 1385.45 },
        { date: "2026-07-28", rate: 1459.45 },
      ],
    });
  });

  it("200 빈 배열이면 empty를 돌려준다 (E5: 잘못된 요청 값도 200 []로 온다)", async () => {
    respondWith([]);

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "empty" });
  });

  it.each([422, 500, 404])("HTTP %i이면 error/http를 돌려준다", async (status) => {
    respondWith({ message: "bad" }, status);

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "error", reason: "http" });
  });

  it("fetch가 실패하면 error/network를 돌려준다", async () => {
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed"));

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "error", reason: "network" });
  });

  it("시간 제한을 넘으면 error/network를 돌려준다", async () => {
    jest
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "error", reason: "network" });
  });

  it("본문을 읽다가 끊기면 error/network를 돌려준다", async () => {
    const response = new Response("[]");
    jest.spyOn(response, "text").mockRejectedValue(new TypeError("terminated"));
    jest.spyOn(globalThis, "fetch").mockResolvedValue(response);

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "error", reason: "network" });
  });

  it("본문이 JSON이 아니면 error/format을 돌려준다", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response("<html>oops</html>"));

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "error", reason: "format" });
  });

  it("응답 형식이 맞지 않으면 error/format을 돌려준다", async () => {
    respondWith([row("2025-07-28", "x")]);

    const result = await fetchUsdKrwRates(RANGE);

    expect(result).toEqual({ status: "error", reason: "format" });
  });
});
