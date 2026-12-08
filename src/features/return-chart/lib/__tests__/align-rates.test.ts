import { alignRates } from "../align-rates";
import { ECB_RATES } from "./fixtures/ecb-rates";

describe("alignRates", () => {
  it("같은 날 환율이 있으면 그날 환율을 쓴다", () => {
    const aligned = alignRates(["2025-07-28", "2026-07-28"], ECB_RATES);

    expect(aligned).toEqual([
      { rate: 1385.45, rateDate: "2025-07-28" },
      { rate: 1459.45, rateDate: "2026-07-28" },
    ]);
  });

  // 미국은 개장했지만 ECB 값이 없는 실제 날짜 (PRD Q2, DATE-3)
  it.each([
    ["2025-12-26", 1448.24, "2025-12-24"],
    ["2026-04-06", 1516.65, "2026-04-02"],
    ["2026-05-01", 1477, "2026-04-30"],
  ])("%s처럼 그날 환율이 없으면 그 이전 가장 최근 환율(%s, %s)을 쓴다", (date, rate, rateDate) => {
    const aligned = alignRates([date], ECB_RATES);

    expect(aligned).toEqual([{ rate, rateDate }]);
  });

  it("주말이면 그 이전 가장 최근 환율을 쓴다", () => {
    const rates = [
      { date: "2026-07-24", rate: 1460 },
      { date: "2026-07-27", rate: 1470 },
    ];

    const aligned = alignRates(["2026-07-25", "2026-07-26"], rates);

    expect(aligned).toEqual([
      { rate: 1460, rateDate: "2026-07-24" },
      { rate: 1460, rateDate: "2026-07-24" },
    ]);
  });

  it("첫 환율보다 이른 날짜는 null이고, 그 뒤 날짜부터 환율을 맞춘다", () => {
    const aligned = alignRates(["2025-07-25", "2025-07-28", "2025-07-29"], ECB_RATES);

    expect(aligned).toEqual([
      null,
      { rate: 1385.45, rateDate: "2025-07-28" },
      { rate: 1385.45, rateDate: "2025-07-28" },
    ]);
  });

  it("이후 날짜 환율만 있으면 쓰지 않고 null을 돌려준다", () => {
    const aligned = alignRates(["2026-07-27"], [{ date: "2026-07-28", rate: 1459.45 }]);

    expect(aligned).toEqual([null]);
  });

  it("환율이 비어 있으면 모든 날짜가 null이다", () => {
    const aligned = alignRates(["2026-07-27", "2026-07-28"], []);

    expect(aligned).toEqual([null, null]);
  });

  it("날짜가 비어 있으면 빈 배열을 돌려준다", () => {
    const aligned = alignRates([], ECB_RATES);

    expect(aligned).toEqual([]);
  });

  it("결과 길이는 날짜 수와 같고 날짜 순서를 따른다", () => {
    const dates = ["2025-12-24", "2025-12-26", "2025-12-29", "2026-01-02"];

    const aligned = alignRates(dates, ECB_RATES);

    expect(aligned.map((item) => item?.rateDate)).toEqual([
      "2025-12-24",
      "2025-12-24",
      "2025-12-29",
      "2025-12-29",
    ]);
  });
});
