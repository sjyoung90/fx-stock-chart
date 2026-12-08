import { getSymbolPrices } from "@/features/return-chart/api/price-source";

import { buildBreakdownDisplay, getBreakdownSummaryParts } from "../breakdown-display";
import { buildComparison } from "../comparison";
import { DATA_RANGE } from "../constants";
import { resolvePeriodRange } from "../period-window";
import type { BreakdownDisplay, Period, SymbolCode } from "../types";
import { ECB_RATES } from "./fixtures/ecb-rates";

const SYMBOL = { name: "Halvorsen Robotics", code: "HLVR" } as const;

function joinSummaryParts(display: BreakdownDisplay) {
  return getBreakdownSummaryParts(display)
    .map((part) => (part.kind === "value" ? part.change.text : part.text))
    .join("");
}

async function sampleDisplay(code: SymbolCode, period: Period) {
  const sample = (await getSymbolPrices(DATA_RANGE)).find(({ symbol }) => symbol.code === code);
  if (!sample) throw new Error("샘플 종목이 없습니다.");
  const view = buildComparison(
    sample.points,
    ECB_RATES,
    resolvePeriodRange(period, DATA_RANGE.end),
  );
  return buildBreakdownDisplay({ symbol: sample.symbol, period, changes: view?.changes ?? null });
}

describe("buildBreakdownDisplay", () => {
  it("HLVR 1년을 표시하면 시안의 요약과 원화 합을 반환한다", async () => {
    const display = await sampleDisplay("HLVR", "1y");

    expect(display.summary).toMatchObject({
      krwClause: "up",
      fxClause: "added",
      text: "Halvorsen Robotics(HLVR)는 1년 동안 원화로 +28.52% 올랐고, 그중 환율이 +6.52%p를 더했습니다.",
    });
    expect(joinSummaryParts(display)).toBe(display.summary.text);
    expect(display.rows.map(({ value }) => value.text)).toEqual([
      "+22.00%p",
      "+5.34%p",
      "+1.18%p",
      "+28.52%",
    ]);
  });

  it("BRMF 1개월의 몫을 반올림하면 합 줄은 원값 기준 −6.25%를 표시한다", async () => {
    const display = await sampleDisplay("BRMF", "1m");

    expect(display.summary).toMatchObject({
      krwClause: "down",
      fxClause: "deducted",
      text: "Brightmoor Foods(BRMF)는 1개월 동안 원화로 −6.25% 내렸고, 그중 환율이 −4.95%p를 깎았습니다.",
    });
    expect(joinSummaryParts(display)).toBe(display.summary.text);
    expect(display.rows.map(({ value }) => value.text)).toEqual([
      "−1.30%p",
      "−5.01%p",
      "+0.07%p",
      "−6.25%",
    ]);
  });

  it.each([
    [0.01, 0.01496, "up", "added", "원화로 +1.50% 올랐고, 그중 환율이 +0.50%p를 더했습니다."],
    [0.01, 0.01494, "up", "neutral", "원화로 +1.49% 올랐고, 환율 영향은 +0.49%p입니다."],
    [
      -0.01,
      -0.01496,
      "down",
      "deducted",
      "원화로 −1.50% 내렸고, 그중 환율이 −0.50%p를 깎았습니다.",
    ],
    [-0.01, -0.01494, "down", "neutral", "원화로 −1.49% 내렸고, 환율 영향은 −0.49%p입니다."],
    [-0.01, 0.00004, "flat", "neutral", "원화 기준으로 변화가 없었고, 환율 영향은 +1.00%p입니다."],
    [
      0.02,
      0.012,
      "up",
      "reducedGain",
      "원화로 +1.20% 올랐습니다. 환율은 −0.80%p로 상승 폭을 줄였습니다.",
    ],
    [
      -0.02,
      -0.012,
      "down",
      "reducedLoss",
      "원화로 −1.20% 내렸습니다. 환율은 +0.80%p로 하락 폭을 줄였습니다.",
    ],
  ] as const)(
    "주가 %p·원화 %p이면 %s·%s 문구를 반환한다",
    (priceReturn, krwReturn, krwClause, fxClause, text) => {
      const fxReturn = (1 + krwReturn) / (1 + priceReturn) - 1;

      const display = buildBreakdownDisplay({
        symbol: SYMBOL,
        period: "1m",
        changes: { priceReturn, fxReturn, krwReturn },
      });

      expect(display.summary).toMatchObject({
        krwClause,
        fxClause,
        text: `Halvorsen Robotics(HLVR)는 1개월 동안 ${text}`,
      });
      expect(joinSummaryParts(display)).toBe(display.summary.text);
      const values = getBreakdownSummaryParts(display).filter((part) => part.kind === "value");
      expect(values.map(({ key }) => key)).toEqual(krwClause === "flat" ? ["fx"] : ["krw", "fx"]);
    },
  );

  it.each([null, { priceReturn: 0.02, fxReturn: null, krwReturn: null }])(
    "분해에 필요한 값이 없으면 누락 문구와 빈 차트를 반환한다",
    (changes) => {
      const display = buildBreakdownDisplay({ symbol: SYMBOL, period: "1y", changes });

      expect(display.summary).toEqual({
        status: "missing",
        text: "Halvorsen Robotics(HLVR)의 1년 원화 수익률은 환율이 없어 나눌 수 없습니다.",
      });
      expect(joinSummaryParts(display)).toBe(display.summary.text);
      expect(getBreakdownSummaryParts(display).some((part) => part.kind === "value")).toBe(false);
      expect(display.rows.map(({ key }) => key)).toEqual(["price", "rate", "cross", "total"]);
      expect(display.rows.every(({ value }) => value.isMissing)).toBe(true);
      expect(display.rows.slice(0, 2).every(({ detailValue }) => detailValue?.isMissing)).toBe(
        true,
      );
      expect(display.chart).toBeNull();
    },
  );
});
