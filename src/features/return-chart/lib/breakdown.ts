import type { PeriodChanges, ReturnBreakdown } from "./types";

export function decomposeReturn(changes: PeriodChanges): ReturnBreakdown | null {
  const { priceReturn, fxReturn, krwReturn } = changes;
  if (priceReturn === null || fxReturn === null || krwReturn === null) return null;

  // PRD Q1·Q6: 원화 수익률은 비교 뷰의 원값을 쓰고 환율 영향은 원화와 주가의 차이를 쓴다.
  const crossTerm = priceReturn * fxReturn;
  return { priceReturn, fxReturn, crossTerm, krwReturn, fxImpact: krwReturn - priceReturn };
}
