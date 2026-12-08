import { decomposeReturn } from "./breakdown";
import { buildBreakdownChart } from "./breakdown-chart";
import { INSIGHT_THRESHOLD } from "./constants";
import { getPeriodLabel } from "./display";
import { toChangeDisplay, toDisplayedHundredths, toPointChangeDisplay } from "./format";
import type {
  BreakdownDisplay,
  BreakdownSummary,
  ChangeDisplay,
  FxClause,
  Period,
  PeriodChanges,
  ReturnBreakdown,
  StockSymbol,
} from "./types";

const FX_THRESHOLD = toDisplayedHundredths(INSIGHT_THRESHOLD);

type ReadySummaryValues = Omit<Extract<BreakdownSummary, { status: "ready" }>, "text">;
type SummaryPartsInput = Pick<BreakdownDisplay, "symbol" | "periodLabel"> & {
  summary: ReadySummaryValues | { status: "missing" };
};
type SummaryPart =
  | { kind: "symbol" | "text"; text: string }
  | { kind: "value"; key: "krw" | "fx"; change: ChangeDisplay };

function getSummaryValues(breakdown: ReturnBreakdown): ReadySummaryValues {
  const krw = toChangeDisplay(breakdown.krwReturn);
  const fxImpact = toPointChangeDisplay(breakdown.fxImpact);
  const krwClause = krw.direction;
  const impact = toDisplayedHundredths(breakdown.fxImpact);
  let fxClause: FxClause = "neutral";
  if (krwClause !== "flat") {
    if (impact >= FX_THRESHOLD) fxClause = krwClause === "up" ? "added" : "reducedLoss";
    if (impact <= -FX_THRESHOLD) fxClause = krwClause === "down" ? "deducted" : "reducedGain";
  }
  return { status: "ready", krw, krwClause, fxImpact, fxClause };
}

/** RC-8: 문구와 장식할 값을 한곳에서 정해 요약 렌더와 평문이 같은 조각을 쓴다. */
export function getBreakdownSummaryParts({
  symbol,
  periodLabel,
  summary,
}: SummaryPartsInput): SummaryPart[] {
  const subject: SummaryPart = { kind: "symbol", text: `${symbol.name}(${symbol.code})` };
  if (summary.status === "missing") {
    return [
      subject,
      { kind: "text", text: `의 ${periodLabel} 원화 수익률은 환율이 없어 나눌 수 없습니다.` },
    ];
  }

  const { krw, krwClause, fxImpact, fxClause } = summary;
  const parts: SummaryPart[] = [subject, { kind: "text", text: `는 ${periodLabel} 동안 ` }];
  const opposite = fxClause === "reducedGain" || fxClause === "reducedLoss";
  if (krwClause === "flat") {
    parts.push({ kind: "text", text: "원화 기준으로 변화가 없었고, " });
  } else {
    const verb = {
      up: opposite ? "올랐습니다." : "올랐고,",
      down: opposite ? "내렸습니다." : "내렸고,",
    }[krwClause];
    parts.push(
      { kind: "text", text: "원화로 " },
      { kind: "value", key: "krw", change: krw },
      { kind: "text", text: ` ${verb} ` },
    );
  }
  const [beforeFx, afterFx] = {
    added: ["그중 환율이 ", "를 더했습니다."],
    deducted: ["그중 환율이 ", "를 깎았습니다."],
    reducedGain: ["환율은 ", "로 상승 폭을 줄였습니다."],
    reducedLoss: ["환율은 ", "로 하락 폭을 줄였습니다."],
    neutral: ["환율 영향은 ", "입니다."],
  }[fxClause];
  return [
    ...parts,
    { kind: "text", text: beforeFx },
    { kind: "value", key: "fx", change: fxImpact },
    { kind: "text", text: afterFx },
  ];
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
  const summary: SummaryPartsInput["summary"] = breakdown
    ? getSummaryValues(breakdown)
    : { status: "missing" };
  const text = getBreakdownSummaryParts({ symbol, periodLabel, summary })
    .map((part) => (part.kind === "value" ? part.change.text : part.text))
    .join("");
  const price = breakdown?.priceReturn ?? null;
  const rate = breakdown?.fxReturn ?? null;
  return {
    symbol,
    periodLabel,
    summary: { ...summary, text },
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
