import { Suspense, use, type ReactNode } from "react";

import type { RateHistoryResult } from "@/features/return-chart/lib/types";

type RatesSlotProps = {
  ratesPromise: Promise<RateHistoryResult>;
  fallback: ReactNode;
  children: (result: RateHistoryResult) => ReactNode;
};

/**
 * 환율이 필요한 자리 하나만 Suspense로 감싼다. 카드·칩·문장 틀은 경계 밖에 남아
 * 로딩 중에도 누를 수 있고(M5), 결과가 와도 포커스·선택이 유지된다 (design 10절).
 */
export function RatesSlot({ ratesPromise, fallback, children }: RatesSlotProps) {
  return (
    <Suspense fallback={fallback}>
      <RatesReader ratesPromise={ratesPromise}>{children}</RatesReader>
    </Suspense>
  );
}

function RatesReader({ ratesPromise, children }: Omit<RatesSlotProps, "fallback">) {
  return children(use(ratesPromise));
}
