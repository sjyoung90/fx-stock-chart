import { getWeekday, isIsoDate, listWeekdays, subtractMonths } from "../date";

describe("isIsoDate", () => {
  it.each(["2026-07-28", "2024-02-29", "2025-12-31"])(
    "실제 있는 날짜 %s면 true를 돌려준다",
    (value) => {
      expect(isIsoDate(value)).toBe(true);
    },
  );

  it.each([
    ["없는 날짜", "2026-02-30"],
    ["평년 2월 29일", "2025-02-29"],
    ["13월", "2026-13-01"],
    ["0일", "2026-07-00"],
    ["한 자리 월", "2026-7-01"],
    ["시각 포함", "2026-07-28T00:00:00Z"],
    ["빈 문자열", ""],
  ])("%s(%s)면 false를 돌려준다", (_, value) => {
    expect(isIsoDate(value)).toBe(false);
  });

  it.each([[20260728], [null], [undefined], [{}]])(
    "문자열이 아니면(%p) false를 돌려준다",
    (value) => {
      expect(isIsoDate(value)).toBe(false);
    },
  );
});

describe("subtractMonths", () => {
  it.each([
    ["2026-07-28", 1, "2026-06-28"],
    ["2026-07-28", 12, "2025-07-28"],
    ["2026-01-15", 1, "2025-12-15"],
    ["2026-07-31", 1, "2026-06-30"],
    ["2024-03-31", 1, "2024-02-29"],
    ["2025-03-31", 1, "2025-02-28"],
    ["2026-07-28", 0, "2026-07-28"],
    ["2026-07-28", 25, "2024-06-28"],
  ])("%s에서 %i개월 빼면 %s다", (date, months, expected) => {
    expect(subtractMonths(date, months)).toBe(expected);
  });
});

describe("getWeekday", () => {
  it.each([
    ["2026-07-28", 2],
    ["2026-06-28", 0],
    ["2026-06-27", 6],
    ["2025-07-28", 1],
  ])("%s의 요일 번호는 %i다", (date, expected) => {
    expect(getWeekday(date)).toBe(expected);
  });
});

describe("listWeekdays", () => {
  it("범위 양 끝을 포함하고 주말을 빼서 오름차순으로 돌려준다", () => {
    const range = { start: "2026-06-26", end: "2026-07-06" };

    const result = listWeekdays(range, new Set());

    expect(result).toEqual([
      "2026-06-26",
      "2026-06-29",
      "2026-06-30",
      "2026-07-01",
      "2026-07-02",
      "2026-07-03",
      "2026-07-06",
    ]);
  });

  it("휴일 목록의 날짜를 뺀다", () => {
    const range = { start: "2026-07-02", end: "2026-07-06" };

    const result = listWeekdays(range, new Set(["2026-07-03"]));

    expect(result).toEqual(["2026-07-02", "2026-07-06"]);
  });

  it("월과 해를 넘어가도 하루씩 이어진다", () => {
    const range = { start: "2025-12-31", end: "2026-01-02" };

    expect(listWeekdays(range, new Set())).toEqual(["2025-12-31", "2026-01-01", "2026-01-02"]);
  });

  it("시작이 끝보다 늦으면 빈 배열을 돌려준다", () => {
    const range = { start: "2026-07-28", end: "2026-07-27" };

    expect(listWeekdays(range, new Set())).toEqual([]);
  });

  it("시작과 끝이 같은 평일이면 그 날짜 하나를 돌려준다", () => {
    const range = { start: "2026-07-28", end: "2026-07-28" };

    expect(listWeekdays(range, new Set())).toEqual(["2026-07-28"]);
  });
});
