import { getSymbolPrices } from "@/features/return-chart/api/price-source";

import { decomposeReturn } from "../breakdown";
import { buildComparison } from "../comparison";
import { DATA_RANGE, PERIOD_OPTIONS } from "../constants";
import { resolvePeriodRange } from "../period-window";
import { ECB_RATES } from "./fixtures/ecb-rates";

describe("decomposeReturn", () => {
  it.each([
    [0, 0.1, 0.1, 0],
    [0.1, 0, 0.1, 0],
    [-0.5, -0.5, -0.75, 0.25],
  ])(
    "주가·환율이 %p·%p이면 교차항과 받은 원화 수익률을 반환한다",
    (priceReturn, fxReturn, krwReturn, crossTerm) => {
      const breakdown = decomposeReturn({ priceReturn, fxReturn, krwReturn });

      expect(breakdown).toEqual({
        priceReturn,
        fxReturn,
        krwReturn,
        crossTerm,
        fxImpact: krwReturn - priceReturn,
      });
    },
  );

  it.each([
    [null, 0, 0],
    [0, null, 0],
    [0, 0, null],
  ])(
    "세 변동률 %p·%p·%p 중 하나라도 없으면 null을 반환한다",
    (priceReturn, fxReturn, krwReturn) => {
      expect(decomposeReturn({ priceReturn, fxReturn, krwReturn })).toBeNull();
    },
  );

  it("샘플 12조합을 분해하면 원값에서 세 몫의 합과 환율 영향이 일치한다", async () => {
    const symbols = await getSymbolPrices(DATA_RANGE);
    const combinations = symbols.flatMap(({ points }) =>
      PERIOD_OPTIONS.map(({ period }) =>
        buildComparison(points, ECB_RATES, resolvePeriodRange(period, DATA_RANGE.end)),
      ),
    );

    expect(combinations).toHaveLength(12);
    for (const view of combinations) {
      const breakdown = view && decomposeReturn(view.changes);
      if (!breakdown) throw new Error("샘플 조합을 분해할 수 없습니다.");
      const { priceReturn, fxReturn, crossTerm, krwReturn, fxImpact } = breakdown;
      expect(priceReturn + fxReturn + crossTerm).toBeCloseTo(krwReturn, 12);
      expect(fxImpact).toBeCloseTo(fxReturn + crossTerm, 12);
    }
  });
});
