import {
  buildLinePath,
  buildXTicks,
  buildYAxis,
  createLinearScale,
  findNearestIndex,
  layoutEndLabels,
} from "../chart-geometry";
import { listWeekdays } from "../date";

// 1년 창(2025-07-28 ~ 2026-07-28)의 평일. 휴장일이 없어도 눈금 규칙(새 달·새 주의 첫 날짜)은 같다.
const YEAR_DATES = listWeekdays({ start: "2025-07-28", end: "2026-07-28" }, new Set());

describe("buildYAxis", () => {
  it("눈금이 4~6개가 되는 가장 촘촘한 간격을 고른다", () => {
    const axis = buildYAxis([98.2, 112.4, 128.5]);

    expect(axis).toEqual({ min: 90, max: 130, ticks: [90, 100, 110, 120, 130] });
  });

  it("값이 모두 100 위에 있어도 100을 포함한다", () => {
    expect(buildYAxis([120, 130]).ticks).toContain(100);
  });

  it("가장 작은 값이 눈금에 딱 맞으면 한 칸 아래를 더해 선이 바닥에 붙지 않게 한다", () => {
    const axis = buildYAxis([100, 103, 108, 112]);

    expect(axis.ticks).toEqual([95, 100, 105, 110, 115]);
  });

  it("범위가 좁아 눈금이 4개보다 적으면 위·아래로 한 칸씩 늘린다", () => {
    expect(buildYAxis([99.6, 100.4]).ticks).toEqual([99, 100, 101, 102]);
  });

  it("값이 모두 100이면(보합) 100 위아래로 칸을 둔다", () => {
    const axis = buildYAxis([100, 100]);

    expect(axis.ticks).toEqual([98, 99, 100, 101]);
    expect(axis.min).toBeLessThan(100);
    expect(axis.max).toBeGreaterThan(100);
  });

  it("범위가 넓으면 간격 후보 중 가장 큰 50까지 쓴다", () => {
    expect(buildYAxis([60, 150]).ticks).toEqual([50, 100, 150, 200]);
  });

  it("값이 없으면 100만으로 축을 만든다", () => {
    expect(buildYAxis([]).ticks).toEqual([98, 99, 100, 101]);
  });
});

describe("buildXTicks", () => {
  it("PC 1년은 매월 그 달 첫 거래일에 'yy.MM' 눈금을 둔다 (창 첫 날은 빼고)", () => {
    const ticks = buildXTicks(YEAR_DATES, "1y", false);

    expect(ticks).toHaveLength(12);
    expect(ticks[0]).toEqual({ index: YEAR_DATES.indexOf("2025-08-01"), label: "25.08" });
    expect(ticks.at(-1)?.label).toBe("26.07");
  });

  it("모바일은 1년 3개월마다, 6개월 2개월마다, 3개월 매월이다", () => {
    const sixMonths = YEAR_DATES.filter((date) => date >= "2026-01-28");
    const threeMonths = YEAR_DATES.filter((date) => date >= "2026-04-28");

    expect(buildXTicks(YEAR_DATES, "1y", true).map((tick) => tick.label)).toEqual([
      "25.08",
      "25.11",
      "26.02",
      "26.05",
    ]);
    expect(buildXTicks(sixMonths, "6m", true).map((tick) => tick.label)).toEqual([
      "26.02",
      "26.04",
      "26.06",
    ]);
    expect(buildXTicks(threeMonths, "3m", true).map((tick) => tick.label)).toEqual([
      "26.05",
      "26.06",
      "26.07",
    ]);
  });

  it("1개월은 주마다 'M/D' 눈금이고, 월요일이 휴장이면 그 주 첫 거래일에 둔다", () => {
    // 2026-01-19(월)은 미국 휴장일
    const dates = [
      "2026-01-09",
      "2026-01-12",
      "2026-01-13",
      "2026-01-16",
      "2026-01-20",
      "2026-01-26",
    ];

    expect(buildXTicks(dates, "1m", false)).toEqual([
      { index: 1, label: "1/12" },
      { index: 4, label: "1/20" },
      { index: 5, label: "1/26" },
    ]);
  });

  it("모바일 1개월은 2주마다 눈금을 둔다", () => {
    const dates = YEAR_DATES.filter((date) => date >= "2026-06-26");

    expect(buildXTicks(dates, "1m", true).map((tick) => tick.label)).toEqual([
      "6/29",
      "7/13",
      "7/27",
    ]);
  });

  it("날짜가 하나면 눈금이 없다", () => {
    expect(buildXTicks(["2026-07-28"], "1y", false)).toEqual([]);
  });
});

describe("createLinearScale", () => {
  it("도메인 값을 범위로 선형 변환한다 (뒤집힌 범위 포함)", () => {
    const toX = createLinearScale([0, 10], [40, 140]);
    const toY = createLinearScale([90, 130], [272, 24]);

    expect(toX(5)).toBe(90);
    expect(toY(130)).toBe(24);
    expect(toY(90)).toBe(272);
  });

  it("도메인 폭이 0이면 범위 가운데를 돌려준다", () => {
    expect(createLinearScale([100, 100], [0, 200])(100)).toBe(100);
  });
});

describe("buildLinePath", () => {
  it("점들을 M·L 경로로 잇고 좌표는 소수 첫째 자리로 반올림한다", () => {
    expect(
      buildLinePath([
        { x: 0, y: 0 },
        { x: 10.26, y: 5.04 },
        { x: 20, y: 7.55 },
      ]),
    ).toBe("M0 0L10.3 5L20 7.6");
  });

  it("점이 하나면 M 하나만 만든다", () => {
    expect(buildLinePath([{ x: 3, y: 4 }])).toBe("M3 4");
  });
});

describe("layoutEndLabels", () => {
  it("간격이 충분하면 그대로 둔다", () => {
    expect(layoutEndLabels([40, 100, 200], 16, 268)).toEqual([40, 100, 200]);
  });

  it("위에서부터 간격이 모자라면 아래로 밀고, 입력 순서대로 돌려준다", () => {
    expect(layoutEndLabels([110, 100, 105], 16, 268)).toEqual([132, 100, 116]);
  });

  it("밀린 이름표가 아래 한계를 넘으면 위로 되민다", () => {
    expect(layoutEndLabels([260, 262, 250], 16, 268)).toEqual([252, 268, 236]);
  });
});

describe("findNearestIndex", () => {
  it("포인터 위치에서 가장 가까운 날짜 인덱스를 고른다", () => {
    expect(findNearestIndex(140, 40, 200, 5)).toBe(2);
    expect(findNearestIndex(66, 40, 200, 5)).toBe(1);
  });

  it("그림 영역 밖이면 처음·끝으로 자른다", () => {
    expect(findNearestIndex(0, 40, 200, 5)).toBe(0);
    expect(findNearestIndex(400, 40, 200, 5)).toBe(4);
  });

  it("날짜가 하나거나 그림 폭이 없으면 0이다", () => {
    expect(findNearestIndex(140, 40, 200, 1)).toBe(0);
    expect(findNearestIndex(40, 40, 0, 5)).toBe(0);
  });
});
