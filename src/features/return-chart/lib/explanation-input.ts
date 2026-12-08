import type { BreakdownDisplay, DateRange, ExplanationInput } from "./types";

export function buildExplanationInput(
  display: BreakdownDisplay,
  window: DateRange,
): ExplanationInput | null {
  const { summary, symbol, periodLabel, rows } = display;
  if (
    summary.status === "missing" ||
    rows.some(({ value, detailValue }) => value.isMissing || detailValue?.isMissing)
  )
    return null;
  const [price, rate, cross, total] = rows;
  if (!price?.detailValue || !rate?.detailValue || !cross || !total) return null;

  return {
    symbolName: symbol.name,
    symbolCode: symbol.code,
    periodLabel,
    window,
    priceReturn: price.detailValue.text,
    fxReturn: rate.detailValue.text,
    krwReturn: total.value.text,
    pricePart: price.value.text,
    fxPart: rate.value.text,
    crossTerm: cross.value.text,
    fxImpact: summary.fxImpact.text,
    summary: summary.text,
  };
}
