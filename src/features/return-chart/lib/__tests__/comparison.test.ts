import { buildComparison, calculateReturn, deriveComparisonState } from "../comparison";
import type { PricePoint, RatePoint } from "../types";

const PRICES: PricePoint[] = [
  { date: "2025-12-23", price: 100 },
  { date: "2025-12-24", price: 102 },
  { date: "2025-12-26", price: 101 },
  { date: "2025-12-29", price: 110 },
];

const RATES: RatePoint[] = [
  { date: "2025-12-23", rate: 1400 },
  { date: "2025-12-24", rate: 1448.24 },
  // 2025-12-26 ECB 휴일
  { date: "2025-12-29", rate: 1437.15 },
];

const FULL_RANGE = { start: "2025-12-23", end: "2025-12-29" };

describe("calculateReturn", () => {
  it("끝 값 ÷ 시작 값 − 1을 반올림하지 않고 돌려준다 (NUM-1)", () => {
    expect(calculateReturn(3, 4)).toBe(4 / 3 - 1);
  });

  it.each([
    [100, 110, 0.1],
    [100, 90, -0.1],
    [100, 100, 0],
  ])("시작 %d, 끝 %d이면 %d에 가깝다", (start, end, expected) => {
    expect(calculateReturn(start, end)).toBeCloseTo(expected, 12);
  });

  it.each([
    ["0", 0],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
  ])("시작 값이 %s면 null을 돌려준다 (NUM-4)", (_, start) => {
    expect(calculateReturn(start, 10)).toBeNull();
  });
});

describe("buildComparison", () => {
  it("원화 환산 주가는 그날 맞춘 환율과 주가의 곱이다 (NUM-3)", () => {
    const view = buildComparison(PRICES, RATES, FULL_RANGE);

    expect(view?.rows.map((row) => row.krwPrice)).toEqual([
      100 * 1400,
      102 * 1448.24,
      101 * 1448.24,
      110 * 1437.15,
    ]);
  });

  it("그날 환율이 없으면 이전 날짜 환율과 그 날짜를 행에 남긴다", () => {
    const view = buildComparison(PRICES, RATES, FULL_RANGE);

    expect(view?.rows[2]).toMatchObject({
      date: "2025-12-26",
      rate: 1448.24,
      rateDate: "2025-12-24",
    });
  });

  it("첫 행의 세 지수는 100이다", () => {
    const view = buildComparison(PRICES, RATES, FULL_RANGE);

    expect(view?.rows[0]).toMatchObject({ priceIndex: 100, rateIndex: 100, krwIndex: 100 });
  });

  it("각 행의 지수는 값 ÷ 시작 값 × 100이다 (반올림 없음)", () => {
    const view = buildComparison(PRICES, RATES, FULL_RANGE);

    expect(view?.rows[1]).toMatchObject({
      priceIndex: (102 / 100) * 100,
      rateIndex: (1448.24 / 1400) * 100,
      krwIndex: ((102 * 1448.24) / (100 * 1400)) * 100,
    });
  });

  it("끝 행 지수는 (1 + 기간 변동률) × 100이다", () => {
    const view = buildComparison(PRICES, RATES, FULL_RANGE);

    const last = view?.rows.at(-1);
    expect(last?.priceIndex).toBeCloseTo((1 + (view?.changes.priceReturn ?? 0)) * 100, 10);
    expect(last?.rateIndex).toBeCloseTo((1 + (view?.changes.fxReturn ?? 0)) * 100, 10);
    expect(last?.krwIndex).toBeCloseTo((1 + (view?.changes.krwReturn ?? 0)) * 100, 10);
  });

  it("기간 변동률은 창 첫 행과 끝 행으로 계산한다", () => {
    const view = buildComparison(PRICES, RATES, FULL_RANGE);

    expect(view?.changes).toEqual({
      priceReturn: 110 / 100 - 1,
      fxReturn: 1437.15 / 1400 - 1,
      krwReturn: (110 * 1437.15) / (100 * 1400) - 1,
    });
  });

  it("창은 실제 시작 거래일과 끝 거래일이다 (E3)", () => {
    const view = buildComparison(PRICES, RATES, { start: "2025-12-25", end: "2025-12-28" });

    expect(view?.window).toEqual({ start: "2025-12-24", end: "2025-12-26" });
    expect(view?.rows.map((row) => row.date)).toEqual(["2025-12-24", "2025-12-26"]);
  });

  it("범위 시작보다 이른 주가가 없으면 null을 돌려준다", () => {
    const view = buildComparison(PRICES, RATES, { start: "2025-12-22", end: "2025-12-29" });

    expect(view).toBeNull();
  });

  it("창 첫 거래일에 맞출 환율이 없으면 null을 돌려준다", () => {
    const lateRates = RATES.slice(1);

    const view = buildComparison(PRICES, lateRates, FULL_RANGE);

    expect(view).toBeNull();
  });

  it("창 첫 거래일 환율이 있으면 그 뒤 환율 결측과 무관하게 뷰를 만든다", () => {
    const lateRates = RATES.slice(1);

    const view = buildComparison(PRICES, lateRates, { start: "2025-12-24", end: "2025-12-29" });

    expect(view?.rows).toHaveLength(3);
  });

  // NUM-4: 지수의 분모가 되는 창 첫 값이 0·음수·비유한이면 Infinity·NaN 행을 만들지 않고 그릴 수 없는 창으로 본다.
  it.each([
    ["주가가 0", 0, 1400],
    ["주가가 음수", -5, 1400],
    ["주가가 NaN", Number.NaN, 1400],
    ["주가가 Infinity", Number.POSITIVE_INFINITY, 1400],
    ["환율이 0", 100, 0],
    ["환율이 NaN", 100, Number.NaN],
  ])("창 첫 %s면 null을 돌려준다 (NUM-4)", (_, firstPrice, firstRate) => {
    const prices = [
      { date: "2025-12-23", price: firstPrice },
      { date: "2025-12-29", price: 10 },
    ];
    const rates = [
      { date: "2025-12-23", rate: firstRate },
      { date: "2025-12-29", rate: 1437.15 },
    ];

    const view = buildComparison(prices, rates, FULL_RANGE);

    expect(view).toBeNull();
  });

  it("창 첫 값이 유한 양수면 이후 행 값과 무관하게 뷰를 만든다", () => {
    const prices = [
      { date: "2025-12-23", price: 100 },
      { date: "2025-12-29", price: 0 },
    ];

    const view = buildComparison(prices, RATES, FULL_RANGE);

    expect(view?.changes.priceReturn).toBe(-1);
  });
});

describe("deriveComparisonState", () => {
  it("환율 결과가 error면 error다", () => {
    const state = deriveComparisonState({ status: "error", reason: "network" }, PRICES, FULL_RANGE);

    expect(state).toEqual({ status: "error" });
  });

  it("환율 결과가 empty면 empty다", () => {
    const state = deriveComparisonState({ status: "empty" }, PRICES, FULL_RANGE);

    expect(state).toEqual({ status: "empty" });
  });

  it("환율은 받았지만 창 첫 거래일에 맞출 환율이 없으면 empty다 (E5)", () => {
    const result = { status: "success", points: RATES.slice(1) } as const;

    const state = deriveComparisonState(result, PRICES, FULL_RANGE);

    expect(state).toEqual({ status: "empty" });
  });

  it("창 첫 주가가 0이면 empty다 (NUM-4)", () => {
    const result = { status: "success", points: RATES } as const;
    const prices = [{ date: "2025-12-23", price: 0 }];

    const state = deriveComparisonState(result, prices, FULL_RANGE);

    expect(state).toEqual({ status: "empty" });
  });

  it("뷰를 만들 수 있으면 success와 뷰를 돌려준다", () => {
    const result = { status: "success", points: RATES } as const;

    const state = deriveComparisonState(result, PRICES, FULL_RANGE);

    expect(state).toEqual({
      status: "success",
      view: buildComparison(PRICES, RATES, FULL_RANGE),
    });
  });
});
