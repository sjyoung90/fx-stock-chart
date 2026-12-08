import { buildReadout, getPeriodLabel, toTableRow } from "../display";
import type { ComparisonRow } from "../types";

// 시안 6절 "값 줄" 스크린리더 문구 예의 값
const END_ROW: ComparisonRow = {
  date: "2026-07-28",
  price: 183,
  rate: 1459,
  rateDate: "2026-07-28",
  krwPrice: 266997,
  priceIndex: 122,
  rateIndex: 105.3,
  krwIndex: 128.5,
};

// 2025-12-26: 미국 개장, ECB 휴일 → 12-24 환율
const CARRY_ROW: ComparisonRow = {
  date: "2025-12-26",
  price: 165.2,
  rate: 1448.24,
  rateDate: "2025-12-24",
  krwPrice: 165.2 * 1448.24,
  priceIndex: 110.13333,
  rateIndex: 104.53,
  krwIndex: 115.12,
};

describe("getPeriodLabel", () => {
  it.each([
    ["1m", "1개월"],
    ["3m", "3개월"],
    ["6m", "6개월"],
    ["1y", "1년"],
  ] as const)("%s는 %s다", (period, label) => {
    expect(getPeriodLabel(period)).toBe(label);
  });
});

describe("buildReadout", () => {
  it("날짜와 계열마다 이름·실제 값·지수를 만든다", () => {
    const readout = buildReadout(END_ROW);

    expect(readout.dateText).toBe("2026-07-28 (화)");
    expect(readout.cells).toEqual([
      { key: "price", name: "달러 주가", valueText: "$183.00", indexText: "지수 122.0" },
      { key: "rate", name: "USD/KRW 환율", valueText: "1,459.00원", indexText: "지수 105.3" },
      { key: "krw", name: "원화 환산 주가", valueText: "266,997원", indexText: "지수 128.5" },
    ]);
  });

  it("스크린리더 문구는 시안 6절 값 줄 문구와 같다", () => {
    const readout = buildReadout(END_ROW);

    expect(readout.announcement).toBe(
      "2026-07-28 화요일, 달러 주가 $183.00 지수 122.0, USD/KRW 환율 1,459.00원 지수 105.3, 원화 환산 주가 266,997원 지수 128.5",
    );
  });

  it("그날 환율이 있으면 이전 날짜 환율 주석이 없다", () => {
    expect(buildReadout(END_ROW).carryNote).toBeNull();
  });

  it("이전 날짜 환율을 썼으면 그 날짜를 주석으로 알린다 (C2, C5)", () => {
    const readout = buildReadout(CARRY_ROW);

    expect(readout.carryNote).toBe("환율은 2025-12-24 값 (그날 환율 없음)");
    expect(readout.cells[1].valueText).toBe("1,448.24원");
  });

  it("이전 날짜 환율을 썼으면 스크린리더 문구 끝에도 주석을 덧붙인다 (UI-8, design 12장)", () => {
    const readout = buildReadout(CARRY_ROW);

    expect(readout.announcement).toBe(
      "2025-12-26 금요일, 달러 주가 $165.20 지수 110.1, USD/KRW 환율 1,448.24원 지수 104.5, 원화 환산 주가 239,249원 지수 115.1, 환율은 2025-12-24 값 (그날 환율 없음)",
    );
  });
});

describe("toTableRow", () => {
  it("날짜·달러 주가·환율·원화 환산 주가를 표 칸 문자열로 만든다", () => {
    const row = toTableRow(END_ROW);

    expect(row).toEqual({
      date: "2026-07-28",
      price: "$183.00",
      rate: "1,459.00",
      carryLabel: null,
      krwPrice: "266,997",
    });
  });

  it("이전 날짜 환율을 쓴 칸에는 월-일 환율 표시를 붙인다", () => {
    const row = toTableRow(CARRY_ROW);

    expect(row.carryLabel).toBe("12-24 환율");
    expect(row.krwPrice).toBe("239,249");
  });
});
