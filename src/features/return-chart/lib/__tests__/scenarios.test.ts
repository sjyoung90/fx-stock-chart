import { getSymbolPrices } from "@/features/return-chart/api/price-source";

import { buildComparison } from "../comparison";
import { DATA_RANGE } from "../constants";
import { toChangeDisplay } from "../format";
import { classifyInsight } from "../insight";
import { resolvePeriodRange } from "../period-window";
import type { Period, SymbolCode } from "../types";
import { ECB_RATES } from "./fixtures/ecb-rates";

const M = "−";

// design 9-4: 샘플 주가 + 실측 ECB 환율로 계산한 3종목 × 4기간 해석. [s, r, k, 규칙]
const EXPECTED: Record<SymbolCode, Record<Period, [string, string, string, string]>> = {
  HLVR: {
    "1m": ["+1.80%", `${M}5.01%`, `${M}3.30%`, "4b"],
    "3m": ["+5.20%", `${M}1.18%`, "+3.96%", "4a"],
    "6m": ["+10.50%", "+2.14%", "+12.87%", "3b"],
    "1y": ["+22.00%", "+5.34%", "+28.52%", "3b"],
  },
  BRMF: {
    "1m": [`${M}1.30%`, `${M}5.01%`, `${M}6.25%`, "6"],
    "3m": [`${M}3.60%`, `${M}1.18%`, `${M}4.74%`, "6"],
    "6m": [`${M}7.40%`, "+2.14%", `${M}5.42%`, "5a"],
    "1y": [`${M}12.00%`, "+5.34%", `${M}7.30%`, "5a"],
  },
  CRVN: {
    "1m": [`${M}0.40%`, `${M}5.01%`, `${M}5.39%`, "2b"],
    "3m": ["+0.90%", `${M}1.18%`, `${M}0.30%`, "4b"],
    "6m": [`${M}0.60%`, "+2.14%", "+1.53%", "5b"],
    "1y": ["+0.80%", "+5.34%", "+6.18%", "3a"],
  },
};

const SYMBOL_CODES: SymbolCode[] = ["HLVR", "BRMF", "CRVN"];
const PERIODS: Period[] = ["1m", "3m", "6m", "1y"];
const CASES = SYMBOL_CODES.flatMap((code) =>
  PERIODS.map((period) => ({ code, period, expected: EXPECTED[code][period] })),
);
const NO_CHANGES = { priceReturn: null, fxReturn: null, krwReturn: null };

describe("3종목 × 4기간 그래프 해석 (C4, design 9-4)", () => {
  it.each(CASES)("$code $period의 변동률과 해석 규칙이 설계 표와 같다", async (testCase) => {
    const prices = await getSymbolPrices(DATA_RANGE);
    const points = prices.find((item) => item.symbol.code === testCase.code)?.points ?? [];

    const view = buildComparison(
      points,
      ECB_RATES,
      resolvePeriodRange(testCase.period, DATA_RANGE.end),
    );

    // 표시 문자열은 formatPercent 결과다. 뷰가 없으면 "–"가 나와 기대와 다르다.
    const changes = view?.changes ?? NO_CHANGES;
    const texts = [changes.priceReturn, changes.fxReturn, changes.krwReturn].map(
      (value) => toChangeDisplay(value).text,
    );
    expect(texts).toEqual(testCase.expected.slice(0, 3));
    expect(classifyInsight(changes)?.rule).toBe(testCase.expected[3]);
  });
});
