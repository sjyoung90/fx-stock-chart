import { listWeekdays } from "../date";
import { buildBridgeSeries, createSeededRandom } from "../synthetic-series";

const DATES = listWeekdays({ start: "2026-01-05", end: "2026-03-31" }, new Set());
const FIRST = DATES[0];
const MIDDLE = DATES[30];
const LAST = DATES[DATES.length - 1];
const ANCHORS = [
  { date: FIRST, price: 100 },
  { date: MIDDLE, price: 120 },
  { date: LAST, price: 90 },
];

function isCents(value: number) {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}

describe("createSeededRandom", () => {
  it("같은 시드면 같은 수열을 만든다", () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);

    const firstValues = Array.from({ length: 5 }, first);
    const secondValues = Array.from({ length: 5 }, second);

    expect(firstValues).toEqual(secondValues);
  });

  it("다른 시드면 다른 수열을 만든다", () => {
    const first = Array.from({ length: 5 }, createSeededRandom(1));
    const second = Array.from({ length: 5 }, createSeededRandom(2));

    expect(first).not.toEqual(second);
  });

  it("값은 0 이상 1 미만이다", () => {
    const random = createSeededRandom(7);

    const values = Array.from({ length: 1000 }, random);

    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it("엔진과 무관하게 정해진 첫 값들을 만든다 (mulberry32)", () => {
    const random = createSeededRandom(1);

    const values = Array.from({ length: 3 }, random);

    expect(values).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
  });
});

describe("buildBridgeSeries", () => {
  it("날짜마다 값 하나를 오름차순으로 만든다", () => {
    const series = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 3 });

    expect(series.map((point) => point.date)).toEqual(DATES);
  });

  it("앵커 날짜의 값은 앵커 값 그대로다", () => {
    const series = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 3 });

    for (const anchor of ANCHORS) {
      expect(series.find((point) => point.date === anchor.date)?.price).toBe(anchor.price);
    }
  });

  it("모든 값을 센트 단위로 반올림한다", () => {
    const series = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 3 });

    expect(series.every((point) => isCents(point.price))).toBe(true);
  });

  it("같은 입력이면 같은 결과를 만든다", () => {
    const first = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 3 });
    const second = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 3 });

    expect(first).toEqual(second);
  });

  it("시드가 다르면 앵커 사이 경로가 달라진다", () => {
    const first = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 3 });
    const second = buildBridgeSeries(DATES, ANCHORS, { volatility: 0.01, seed: 4 });

    expect(first).not.toEqual(second);
  });

  it("변동성이 0이면 앵커 사이를 직선으로 잇는다", () => {
    const dates = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09"];
    const anchors = [
      { date: "2026-01-05", price: 100 },
      { date: "2026-01-09", price: 110 },
    ];

    const series = buildBridgeSeries(dates, anchors, { volatility: 0, seed: 1 });

    expect(series.map((point) => point.price)).toEqual([100, 102.5, 105, 107.5, 110]);
  });

  it.each([
    ["앵커가 2개 미만", [{ date: FIRST, price: 100 }]],
    [
      "첫 앵커가 첫 날짜가 아님",
      [
        { date: DATES[1], price: 100 },
        { date: LAST, price: 90 },
      ],
    ],
    [
      "끝 앵커가 끝 날짜가 아님",
      [
        { date: FIRST, price: 100 },
        { date: DATES[DATES.length - 2], price: 90 },
      ],
    ],
    [
      "앵커 날짜가 날짜 목록에 없음",
      [
        { date: FIRST, price: 100 },
        { date: "2026-01-10", price: 110 },
        { date: LAST, price: 90 },
      ],
    ],
    [
      "앵커가 오름차순이 아님",
      [
        { date: FIRST, price: 100 },
        { date: DATES[20], price: 110 },
        { date: DATES[10], price: 105 },
        { date: LAST, price: 90 },
      ],
    ],
    [
      "앵커 날짜가 중복",
      [
        { date: FIRST, price: 100 },
        { date: DATES[10], price: 110 },
        { date: DATES[10], price: 105 },
        { date: LAST, price: 90 },
      ],
    ],
  ])("%s이면 오류를 던진다", (_, anchors) => {
    expect(() => buildBridgeSeries(DATES, anchors, { volatility: 0.01, seed: 1 })).toThrow();
  });
});
