import { Suspense } from "react";

import { getRateHistory } from "@/features/return-chart/api/get-rate-history";
import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";

import { ReturnComparison } from "./return-comparison";
import { SourceNotes } from "./source-notes";

const HEADING_ID = "return-chart-heading";

/**
 * F1 영역. 제목·샘플 표시·주석은 서버에서 그려 환율 상태와 상관없이 항상 보인다 (C8, API-7).
 * Promise를 await하지 않고 넘긴다: 값 자리마다 클라이언트가 use()로 읽고(design 3장),
 * 이 컴포넌트는 동기라 Jest에서 렌더할 수 있다 (ADR-0002).
 */
export function ReturnChartSection() {
  const pricesPromise = getSymbolPrices(DATA_RANGE);
  // ADR-0004: 성공하면 빌드 때 정적 셸에 들어가고, 실패하면 요청 시점에 다시 받는다.
  const ratesPromise = getRateHistory();

  return (
    <section aria-labelledby={HEADING_ID} className="mt-10 break-keep">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={HEADING_ID} className="text-base font-semibold text-balance">
          주가·환율·원화 환산 비교
        </h2>
        <p className="border-foreground rounded-xs border-2 px-2 py-0.5 text-sm font-bold">
          샘플 데이터 · 실제 시세 아님
        </p>
      </div>
      {/* 샘플 주가는 I/O가 없어 프리렌더 중에 풀린다. fallback이 보이는 일은 없다. */}
      <Suspense fallback={null}>
        <ReturnComparison pricesPromise={pricesPromise} initialRatesPromise={ratesPromise} />
      </Suspense>
      <SourceNotes />
    </section>
  );
}
