import { buildBreakdownChart } from "../breakdown-chart";

describe("buildBreakdownChart", () => {
  it.each([
    ["HLVR 1년", 0.22, 0.053412, 0.285163, [0, 10, 20, 30]],
    ["BRMF 1개월", -0.012979, -0.050128, -0.062456, [-8, -6, -4, -2, 0]],
    ["CRVN 3개월", 0.008956, -0.011809, -0.002959, [-1, 0, 1]],
    ["모두 0", 0, 0, 0, [0, 1]],
    ["0 양쪽", 0.021, -0.042, -0.021882, [-4, -2, 0, 2, 4]],
    ["원화 +120%", 1.2, 0, 1.2, [0, 50, 100, 150]],
  ] as const)(
    "%s의 원값을 받으면 0을 포함하는 공통 축과 누적 막대를 반환한다",
    (_, priceReturn, fxReturn, krwReturn, ticks) => {
      const crossTerm = priceReturn * fxReturn;
      const fxImpact = krwReturn - priceReturn;
      const afterFx = priceReturn + fxReturn;
      const min = ticks[0];
      const span = ticks[ticks.length - 1] - min;

      const chart = buildBreakdownChart({ priceReturn, fxReturn, crossTerm, krwReturn, fxImpact });

      expect(chart.ticks.map(({ value }) => value)).toEqual(ticks);
      expect(chart.zeroPct).toBeCloseTo((-min / span) * 100);
      expect(chart.ticks.at(-1)?.label).toBe(`${ticks.at(-1)}%p`);
      expect(chart.ticks.slice(0, -1).every(({ label }) => !label.includes("%p"))).toBe(true);
      const segments = [
        [0, priceReturn],
        [priceReturn, afterFx],
        [afterFx, afterFx + crossTerm],
        [0, krwReturn],
      ];
      expect(chart.bars.map(({ key }) => key)).toEqual(["price", "rate", "cross", "total"]);
      chart.bars.forEach(({ startPct, widthPct }, index) => {
        const [from, to] = segments[index];
        expect(startPct).toBeCloseTo(((Math.min(from, to) * 100 - min) / span) * 100, 10);
        expect(widthPct).toBeCloseTo(((Math.abs(to - from) * 100) / span) * 100, 10);
      });
    },
  );
});
