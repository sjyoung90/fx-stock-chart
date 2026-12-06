"use client";

import { use, useId, useState } from "react";

import { deriveComparisonState } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE, DEFAULT_PERIOD, DEFAULT_SYMBOL } from "@/features/return-chart/lib/constants";
import { resolvePeriodRange, selectWindow } from "@/features/return-chart/lib/period-window";
import type {
  Period,
  RateHistoryResult,
  SymbolCode,
  SymbolPrices,
} from "@/features/return-chart/lib/types";

import { InsightLabel } from "./insight-label";
import { PeriodChips } from "./period-chips";
import { SummarySentence } from "./summary-sentence";
import { SymbolCards } from "./symbol-cards";

type ReturnComparisonProps = {
  pricesPromise: Promise<SymbolPrices[]>;
  initialRatesPromise: Promise<RateHistoryResult>; // RC-10: 마운트 때만 쓴다
};

/**
 * 종목·기간 상태를 들고 카드·첫 문장·칩·해석·판을 조합한다 (design 3장).
 * 종목·기간을 바꾸면 요청 없이 받은 환율로 다시 계산한다.
 */
export function ReturnComparison({ pricesPromise, initialRatesPromise }: ReturnComparisonProps) {
  const symbols = use(pricesPromise);
  const [symbol, setSymbol] = useState<SymbolCode>(DEFAULT_SYMBOL);
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  // RC-10: 마운트 때 값만 쓴다. "다시 시도"(브라우저 재요청)는 판 안 상태와 함께 다음 PR에서 더한다.
  const [ratesPromise] = useState(initialRatesPromise);
  const summaryId = useId();
  const insightId = useId();

  // 선택 값은 symbols의 코드에서만 나오므로 항상 찾는다. 첫 항목은 타입을 위한 대체값이다.
  const { points } = symbols.find((item) => item.symbol.code === symbol) ?? symbols[0];
  const range = resolvePeriodRange(period, DATA_RANGE.end);
  // 첫 문장 날짜 괄호는 환율 없이 주가 거래일로 정한다 (E3). 창이 없으면 달력 범위를 보인다.
  const windowPoints = selectWindow(points, range);
  const windowRange = windowPoints
    ? { start: windowPoints[0].date, end: windowPoints[windowPoints.length - 1].date }
    : range;

  const getChanges = (result: RateHistoryResult) => {
    const state = deriveComparisonState(result, points, range);
    return state.status === "success" ? state.view.changes : null;
  };

  return (
    <>
      <SymbolCards
        symbols={symbols}
        selected={symbol}
        period={period}
        ratesPromise={ratesPromise}
        onSelect={setSymbol}
      />
      <SummarySentence
        id={summaryId}
        period={period}
        windowRange={windowRange}
        ratesPromise={ratesPromise}
        getChanges={getChanges}
      />
      <div className="border-line bg-surface -mx-4 mt-6 border-y px-4 py-1 lg:mx-0 lg:rounded-[10px] lg:border-x lg:px-5 lg:pb-2">
        <div className="pb-3 lg:flex lg:min-h-[52px] lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-6 lg:gap-y-1 lg:pb-2">
          <PeriodChips selected={period} onSelect={setPeriod} />
          <InsightLabel id={insightId} ratesPromise={ratesPromise} getChanges={getChanges} />
        </div>
        {/* TODO(#2): 판 안(로딩·실패·데이터 없음, 정상 차트)은 다음 PR들이 채운다. 지금은 같은 높이의 빈 자리 */}
        <div className="h-[340px] lg:h-[388px]" />
      </div>
    </>
  );
}
