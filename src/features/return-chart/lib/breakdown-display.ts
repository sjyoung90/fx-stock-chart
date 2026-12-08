import { decomposeReturn } from "./breakdown";
import { buildBreakdownChart } from "./breakdown-chart";
import { INSIGHT_THRESHOLD } from "./constants";
import { getPeriodLabel } from "./display";
import { toChangeDisplay, toDisplayedHundredths, toPointChangeDisplay } from "./format";
import type {
  BreakdownDisplay,
  BreakdownSummary,
  FxClause,
  Period,
  PeriodChanges,
  ReturnBreakdown,
  StockSymbol,
} from "./types";

const FX_THRESHOLD = toDisplayedHundredths(INSIGHT_THRESHOLD);

function buildSummary(breakdown: ReturnBreakdown, subject: string): BreakdownSummary {
  const krw = toChangeDisplay(breakdown.krwReturn);
  const fxImpact = toPointChangeDisplay(breakdown.fxImpact);
  const krwClause = krw.direction;
  const impact = toDisplayedHundredths(breakdown.fxImpact);
  let fxClause: FxClause = "neutral";
  if (krwClause !== "flat") {
    if (impact >= FX_THRESHOLD) fxClause = krwClause === "up" ? "added" : "reducedLoss";
    if (impact <= -FX_THRESHOLD) fxClause = krwClause === "down" ? "deducted" : "reducedGain";
  }

  const opposite = fxClause === "reducedGain" || fxClause === "reducedLoss";
  const krwText = {
    up: `원화로 ${krw.text} ${opposite ? "올랐습니다." : "올랐고,"}`,
    down: `원화로 ${krw.text} ${opposite ? "내렸습니다." : "내렸고,"}`,
    flat: "원화 기준으로 변화가 없었고,",
  }[krwClause];
  const fxText = {
    added: `그중 환율이 ${fxImpact.text}를 더했습니다.`,
    deducted: `그중 환율이 ${fxImpact.text}를 깎았습니다.`,
    reducedGain: `환율은 ${fxImpact.text}로 상승 폭을 줄였습니다.`,
    reducedLoss: `환율은 ${fxImpact.text}로 하락 폭을 줄였습니다.`,
    neutral: `환율 영향은 ${fxImpact.text}입니다.`,
  }[fxClause];
  return {
    status: "ready",
    krw,
    krwClause,
    fxImpact,
    fxClause,
    text: `${subject} ${krwText} ${fxText}`,
  };
}

export function buildBreakdownDisplay({
  symbol,
  period,
  changes,
}: {
  symbol: StockSymbol;
  period: Period;
  changes: PeriodChanges | null;
}): BreakdownDisplay {
  const breakdown = changes && decomposeReturn(changes);
  const periodLabel = getPeriodLabel(period);
  const name = `${symbol.name}(${symbol.code})`;
  const price = breakdown?.priceReturn ?? null;
  const rate = breakdown?.fxReturn ?? null;
  return {
    symbol,
    periodLabel,
    summary: breakdown
      ? buildSummary(breakdown, `${name}는 ${periodLabel} 동안`)
      : {
          status: "missing",
          text: `${name}의 ${periodLabel} 원화 수익률은 환율이 없어 나눌 수 없습니다.`,
        },
    rows: [
      {
        key: "price",
        name: "주가 몫",
        detailLabel: "주가 수익률",
        detailValue: toChangeDisplay(price),
        value: toPointChangeDisplay(price),
      },
      {
        key: "rate",
        name: "환율 몫",
        detailLabel: "환율 변동률",
        detailValue: toChangeDisplay(rate),
        value: toPointChangeDisplay(rate),
      },
      {
        key: "cross",
        name: "교차항",
        detailLabel: "주가 × 환율",
        detailValue: null,
        value: toPointChangeDisplay(breakdown?.crossTerm ?? null),
      },
      // A2: 각 줄을 별도로 반올림하므로 표시된 세 몫을 더하면 합 줄과 다를 수 있다.
      {
        key: "total",
        name: "합 = 원화 수익률",
        detailLabel: "원화 환산 주가의 변동률",
        detailValue: null,
        value: toChangeDisplay(breakdown?.krwReturn ?? null),
      },
    ],
    chart: breakdown && buildBreakdownChart(breakdown),
  };
}
