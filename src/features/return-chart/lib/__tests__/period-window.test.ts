import { DATA_RANGE } from "../constants";
import { listWeekdays } from "../date";
import { resolvePeriodRange, selectWindow } from "../period-window";

// 2026-06 ~ 07 미국 거래일 (06-19·07-03 휴장)
const POINTS = listWeekdays(
  { start: "2026-06-15", end: "2026-07-28" },
  new Set(["2026-06-19", "2026-07-03"]),
).map((date) => ({ date }));

function dates(points: { date: string }[] | null) {
  return points?.map((point) => point.date) ?? null;
}

describe("resolvePeriodRange", () => {
  it.each([
    ["1m", "2026-06-28"],
    ["3m", "2026-04-28"],
    ["6m", "2026-01-28"],
    ["1y", "2025-07-28"],
  ] as const)("끝 날짜 2026-07-28에서 %s를 거꾸로 재면 시작은 %s다", (period, start) => {
    const range = resolvePeriodRange(period, DATA_RANGE.end);

    expect(range).toEqual({ start, end: "2026-07-28" });
  });

  it("대상 월에 같은 일이 없으면 그 달 마지막 날로 자른다", () => {
    const range = resolvePeriodRange("1m", "2026-07-31");

    expect(range).toEqual({ start: "2026-06-30", end: "2026-07-31" });
  });

  it("시작이 주말이어도 거래일로 보정하지 않는다", () => {
    const range = resolvePeriodRange("1m", "2026-07-28");

    expect(range.start).toBe("2026-06-28");
  });
});

describe("selectWindow", () => {
  it("시작이 일요일이면 그 이전 가장 최근 거래일(금요일)부터 끝 날짜까지 고른다 (E3)", () => {
    const window = selectWindow(POINTS, { start: "2026-06-28", end: "2026-07-28" });

    expect(dates(window)?.[0]).toBe("2026-06-26");
    expect(dates(window)?.at(-1)).toBe("2026-07-28");
  });

  it("시작이 휴장일이면 그 이전 가장 최근 거래일부터 고른다", () => {
    const window = selectWindow(POINTS, { start: "2026-06-19", end: "2026-06-23" });

    expect(dates(window)).toEqual(["2026-06-18", "2026-06-22", "2026-06-23"]);
  });

  it("시작이 거래일이면 그날부터 고른다", () => {
    const window = selectWindow(POINTS, { start: "2026-07-27", end: "2026-07-28" });

    expect(dates(window)).toEqual(["2026-07-27", "2026-07-28"]);
  });

  it("끝이 거래일이 아니면 그 이전 가장 최근 거래일까지 고른다", () => {
    const window = selectWindow(POINTS, { start: "2026-07-01", end: "2026-07-05" });

    expect(dates(window)).toEqual(["2026-07-01", "2026-07-02"]);
  });

  it("끝이 데이터보다 뒤면 마지막 데이터까지 고른다", () => {
    const window = selectWindow(POINTS, { start: "2026-07-24", end: "2026-08-31" });

    expect(dates(window)).toEqual(["2026-07-24", "2026-07-27", "2026-07-28"]);
  });

  it("시작과 끝이 같은 주말이면 그 이전 거래일 하나만 고른다", () => {
    const window = selectWindow(POINTS, { start: "2026-07-04", end: "2026-07-05" });

    expect(dates(window)).toEqual(["2026-07-02"]);
  });

  it("시작이 첫 데이터보다 이르면 null을 돌려준다", () => {
    const window = selectWindow(POINTS, { start: "2026-06-14", end: "2026-07-28" });

    expect(window).toBeNull();
  });

  it("시작이 끝보다 늦으면 null을 돌려준다", () => {
    const window = selectWindow(POINTS, { start: "2026-07-10", end: "2026-07-01" });

    expect(window).toBeNull();
  });

  it("데이터가 비어 있으면 null을 돌려준다", () => {
    const window = selectWindow([], { start: "2026-07-01", end: "2026-07-28" });

    expect(window).toBeNull();
  });

  it("점의 다른 필드를 그대로 유지한다", () => {
    const points = [
      { date: "2026-07-27", price: 10 },
      { date: "2026-07-28", price: 11 },
    ];

    const window = selectWindow(points, { start: "2026-07-28", end: "2026-07-28" });

    expect(window).toEqual([{ date: "2026-07-28", price: 11 }]);
  });
});
