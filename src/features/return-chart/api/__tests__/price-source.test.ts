import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { getWeekday } from "@/features/return-chart/lib/date";
import type { SymbolCode, SymbolPrices } from "@/features/return-chart/lib/types";

import { getSymbolPrices } from "../price-source";
import { US_MARKET_HOLIDAYS } from "../sample-price-data";

function findPrice(prices: SymbolPrices[], code: SymbolCode, date: string) {
  const symbol = prices.find((item) => item.symbol.code === code);
  return symbol?.points.find((point) => point.date === date)?.price;
}

describe("getSymbolPrices", () => {
  it("가상 종목 3개를 HLVR·BRMF·CRVN 순서로 돌려준다", async () => {
    const prices = await getSymbolPrices(DATA_RANGE);

    expect(prices.map((item) => item.symbol)).toEqual([
      { code: "HLVR", name: "Halvorsen Robotics" },
      { code: "BRMF", name: "Brightmoor Foods" },
      { code: "CRVN", name: "Corvane Logistics" },
    ]);
  });

  it("데이터 범위의 미국 거래일 252일 값을 날짜 오름차순으로 돌려준다", async () => {
    const prices = await getSymbolPrices(DATA_RANGE);

    for (const { points } of prices) {
      const dates = points.map((point) => point.date);
      expect(dates).toHaveLength(252);
      expect(dates[0]).toBe("2025-07-28");
      expect(dates[dates.length - 1]).toBe("2026-07-28");
      expect([...dates].sort()).toEqual(dates);
      expect(dates.filter((date) => [0, 6].includes(getWeekday(date)))).toEqual([]);
      expect(dates.filter((date) => US_MARKET_HOLIDAYS.has(date))).toEqual([]);
    }
  });

  // 9-4: 기간 시작 거래일(1M 06-26, 3M 04-28, 6M 01-28, 1Y 2025-07-28)과 끝 값이 달러 주가 변동률을 정한다.
  it.each([
    ["HLVR", [150, 165.61, 173.95, 179.76, 183]],
    ["BRMF", [210, 199.57, 191.7, 187.23, 184.8]],
    ["CRVN", [95, 96.34, 94.91, 96.14, 95.76]],
  ] as const)("%s의 기간 시작 거래일과 끝 값은 시나리오 앵커와 같다", async (code, expected) => {
    const prices = await getSymbolPrices(DATA_RANGE);

    const actual = ["2025-07-28", "2026-01-28", "2026-04-28", "2026-06-26", "2026-07-28"].map(
      (date) => findPrice(prices, code, date),
    );

    expect(actual).toEqual(expected);
  });

  it("두 번 호출해도 같은 값을 돌려준다", async () => {
    const first = await getSymbolPrices(DATA_RANGE);
    const second = await getSymbolPrices(DATA_RANGE);

    expect(second).toEqual(first);
  });

  it("모든 값이 유한한 양수이고 하루 변동이 ±8% 안이다", async () => {
    const prices = await getSymbolPrices(DATA_RANGE);

    for (const { points } of prices) {
      expect(points.every((point) => Number.isFinite(point.price) && point.price > 0)).toBe(true);
      for (let i = 1; i < points.length; i++) {
        const dailyChange = points[i].price / points[i - 1].price - 1;
        expect(Math.abs(dailyChange)).toBeLessThan(0.08);
      }
    }
  });

  it("범위 일부를 요청하면 그 범위와 겹치는 날짜만 돌려준다", async () => {
    const prices = await getSymbolPrices({ start: "2026-07-01", end: "2026-07-10" });

    expect(prices[0].points.map((point) => point.date)).toEqual([
      "2026-07-01",
      "2026-07-02",
      "2026-07-06",
      "2026-07-07",
      "2026-07-08",
      "2026-07-09",
      "2026-07-10",
    ]);
  });

  it("데이터 범위 밖과 걸친 범위를 요청하면 데이터가 있는 날짜만 돌려준다", async () => {
    const prices = await getSymbolPrices({ start: "2026-07-27", end: "2026-08-31" });

    expect(prices[0].points.map((point) => point.date)).toEqual(["2026-07-27", "2026-07-28"]);
  });
});
