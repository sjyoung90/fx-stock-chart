import { PERIOD_DETAILS, PERIOD_OPTIONS } from "../constants";

describe("PERIOD_OPTIONS", () => {
  it("기간 칩 순서 1개월 · 3개월 · 6개월 · 1년으로 개월 수와 라벨을 가진다 (M4)", () => {
    expect(PERIOD_OPTIONS).toEqual([
      { period: "1m", months: 1, label: "1개월" },
      { period: "3m", months: 3, label: "3개월" },
      { period: "6m", months: 6, label: "6개월" },
      { period: "1y", months: 12, label: "1년" },
    ]);
  });

  it("모든 기간을 한 번씩 담는다", () => {
    expect(PERIOD_OPTIONS.map((option) => option.period).sort()).toEqual(
      Object.keys(PERIOD_DETAILS).sort(),
    );
  });
});
