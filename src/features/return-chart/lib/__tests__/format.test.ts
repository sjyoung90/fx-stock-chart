import {
  formatAxisTick,
  formatDateWithWeekday,
  formatIndex,
  formatKrw,
  formatMonthDay,
  formatPercent,
  formatPointTick,
  formatRate,
  formatSpokenDate,
  formatUsd,
  toChangeDisplay,
  toDisplayedHundredths,
  toPointChangeDisplay,
} from "../format";

const MINUS = "−";

describe("%p 표시", () => {
  it.each([
    [0.0534, "+5.34%p", "up"],
    [-0.049477, "−4.95%p", "down"],
    [0.00004, "0.00%p", "flat"],
    [null, "–", "flat"],
  ])("비율이 %p이면 %s와 방향을 반환한다", (ratio, expected, direction) => {
    const change = toPointChangeDisplay(ratio);

    expect(change).toEqual({ text: expected, direction, isMissing: ratio === null });
  });

  it.each([
    [-8, "−8"],
    [0, "0"],
    [30, "30"],
  ])("눈금이 %p이면 %s로 표시한다", (value, expected) => {
    expect(formatPointTick(value)).toBe(expected);
  });
});

describe("formatPercent", () => {
  it.each([
    [0.2852, "+28.52%"],
    [-0.073, `${MINUS}7.30%`],
    [0, "0.00%"],
    [-0, "0.00%"],
    [-0.00001, "0.00%"],
    [-0.00005, `${MINUS}0.01%`],
    [0.00005, "+0.01%"],
    [1.5, "+150.00%"],
  ])("%p를 %s로 보인다", (ratio, expected) => {
    expect(formatPercent(ratio)).toBe(expected);
  });

  it("음수 부호는 하이픈(U+002D)이 아니라 U+2212다", () => {
    const text = formatPercent(-0.073);

    expect(text).not.toContain("-");
    expect(text.startsWith(MINUS)).toBe(true);
  });
});

describe("toDisplayedHundredths", () => {
  // 해석 규칙이 화면에 보이는 숫자로 판정하도록, formatPercent와 같은 반올림 결과를 0.01% 단위 정수로 준다.
  it.each([
    [0.2852, 2852],
    [-0.073, -730],
    [0, 0],
    [-0.00001, 0],
    [-0.00005, -1],
    [0.00005, 1],
    [12.3456, 123456],
    [1407 / 1400 - 1, 50],
  ])("%p는 화면에 보이는 대로 %d(0.01%% 단위)다", (ratio, expected) => {
    expect(toDisplayedHundredths(ratio)).toBe(expected);
  });

  it("formatPercent 결과와 같은 숫자다", () => {
    const ratio = 1407 / 1400 - 1;

    expect(formatPercent(ratio)).toBe("+0.50%");
    expect(toDisplayedHundredths(ratio)).toBe(50);
  });
});

describe("toChangeDisplay", () => {
  it.each([
    [0.2852, { text: "+28.52%", direction: "up", isMissing: false }],
    [-0.073, { text: `${MINUS}7.30%`, direction: "down", isMissing: false }],
    [0, { text: "0.00%", direction: "flat", isMissing: false }],
  ] as const)("%p는 부호와 같은 방향을 가진다", (ratio, expected) => {
    expect(toChangeDisplay(ratio)).toEqual(expected);
  });

  // NUM-5: 방향은 표시 자릿수로 반올림한 값 기준이다.
  it("반올림해 0.00%로 보이면 음수여도 보합이다", () => {
    expect(toChangeDisplay(-0.00001)).toEqual({
      text: "0.00%",
      direction: "flat",
      isMissing: false,
    });
  });

  it("반올림해 −0.01%로 보이면 하락이다 (0에서 먼 쪽으로 반올림)", () => {
    expect(toChangeDisplay(-0.00005)).toEqual({
      text: `${MINUS}0.01%`,
      direction: "down",
      isMissing: false,
    });
  });

  it("반올림해 +0.01%로 보이면 상승이다", () => {
    expect(toChangeDisplay(0.00005)).toMatchObject({ text: "+0.01%", direction: "up" });
  });

  it("값이 없으면(null) 대시와 값 없음 표시를 돌려준다 (M6)", () => {
    expect(toChangeDisplay(null)).toEqual({ text: "–", direction: "flat", isMissing: true });
  });
});

describe("숫자 포맷", () => {
  it.each([
    [183, "$183.00"],
    [1234.5, "$1,234.50"],
  ])("달러 주가 %p를 %s로 보인다", (value, expected) => {
    expect(formatUsd(value)).toBe(expected);
  });

  it.each([
    [1459.45, "1,459.45"],
    [1477, "1,477.00"],
    [1385.456, "1,385.46"],
  ])("환율 %p를 소수 둘째 자리 %s로 보인다", (value, expected) => {
    expect(formatRate(value)).toBe(expected);
  });

  it.each([
    [266997.35, "266,997"],
    [266997.5, "266,998"],
  ])("원화 %p를 정수 %s로 보인다", (value, expected) => {
    expect(formatKrw(value)).toBe(expected);
  });

  it.each([
    [122, "122.0"],
    [100, "100.0"],
    [99.96, "100.0"],
    [128.54, "128.5"],
  ])("지수 %p를 소수 첫째 자리 %s로 보인다", (value, expected) => {
    expect(formatIndex(value)).toBe(expected);
  });

  it.each([
    [100, "100"],
    [95, "95"],
    [1000, "1,000"],
  ])("지수 축 눈금 %p를 소수 없이 %s로 보인다", (value, expected) => {
    expect(formatAxisTick(value)).toBe(expected);
  });
});

describe("날짜 포맷", () => {
  it("날짜 뒤에 괄호로 짧은 요일을 붙인다", () => {
    expect(formatDateWithWeekday("2026-07-28")).toBe("2026-07-28 (화)");
  });

  it.each([
    ["2026-07-26", "2026-07-26 일요일"],
    ["2026-07-28", "2026-07-28 화요일"],
    ["2026-08-01", "2026-08-01 토요일"],
  ])("스크린리더 문구는 %s를 %s로 읽는다", (date, expected) => {
    expect(formatSpokenDate(date)).toBe(expected);
  });

  it("월-일만 남긴다", () => {
    expect(formatMonthDay("2025-12-24")).toBe("12-24");
  });
});
