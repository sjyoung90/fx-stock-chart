"use client";

import { use, useId, useRef, useState } from "react";

import { useRateHistory } from "@/features/return-chart/hooks/use-rate-history";
import { buildBreakdownDisplay } from "@/features/return-chart/lib/breakdown-display";
import { deriveComparisonState } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE, DEFAULT_PERIOD, DEFAULT_SYMBOL } from "@/features/return-chart/lib/constants";
import { resolvePeriodRange, selectWindow } from "@/features/return-chart/lib/period-window";
import type {
  BreakdownDisplay,
  ComparisonState,
  Period,
  RateHistoryResult,
  SymbolCode,
  SymbolPrices,
} from "@/features/return-chart/lib/types";

import { BoardLoading } from "./board-loading";
import { BreakdownCard } from "./breakdown-card";
import { ChartBoard } from "./chart-board";
import { DataTable } from "./data-table";
import { ExplanationPanel } from "./explanation-panel";
import { InsightLabel } from "./insight-label";
import { PeriodChips } from "./period-chips";
import { RateEmptyState } from "./rate-empty-state";
import { RateErrorState } from "./rate-error-state";
import { RatesSlot } from "./rates-slot";
import { SymbolCards } from "./symbol-cards";

type ReturnComparisonProps = {
  pricesPromise: Promise<SymbolPrices[]>;
  initialRatesPromise: Promise<RateHistoryResult>; // RC-10: 마운트 때만 쓴다
};

/**
 * 종목·기간 상태를 들고 분해 카드·칩·해석·판을 조합한다 (design 3장).
 * 종목·기간을 바꾸면 요청 없이 받은 환율로 다시 계산한다.
 */
export function ReturnComparison({ pricesPromise, initialRatesPromise }: ReturnComparisonProps) {
  const symbols = use(pricesPromise);
  const [symbol, setSymbol] = useState<SymbolCode>(DEFAULT_SYMBOL);
  const [period, setPeriod] = useState<Period>(DEFAULT_PERIOD);
  const { ratesPromise, attempt, retry } = useRateHistory(initialRatesPromise);
  const boardBodyRef = useRef<HTMLDivElement>(null);
  const summaryId = useId();
  const insightId = useId();

  // 선택 값은 symbols의 코드에서만 나오므로 항상 찾는다. 첫 항목은 타입을 위한 대체값이다.
  const selected = symbols.find((item) => item.symbol.code === symbol) ?? symbols[0];
  const { points } = selected;
  const range = resolvePeriodRange(period, DATA_RANGE.end);
  // 분해 카드 날짜는 환율 없이 주가 거래일로 정한다 (E3). 창이 없으면 달력 범위를 보인다.
  const windowPoints = selectWindow(points, range);
  const windowRange = windowPoints
    ? { start: windowPoints[0].date, end: windowPoints[windowPoints.length - 1].date }
    : range;

  const deriveState = (result: RateHistoryResult): ComparisonState =>
    deriveComparisonState(result, points, range);
  const getChanges = (result: RateHistoryResult) => {
    const state = deriveState(result);
    return state.status === "success" ? state.view.changes : null;
  };
  const getBreakdown = (result: RateHistoryResult): BreakdownDisplay =>
    buildBreakdownDisplay({ symbol: selected.symbol, period, changes: getChanges(result) });

  function handleRetry() {
    retry();
    // "다시 시도" 버튼은 로딩으로 바뀌며 사라진다. 포커스를 잃지 않게 판 안으로 옮긴다 (design 8장).
    boardBodyRef.current?.focus();
  }

  return (
    <>
      <SymbolCards
        symbols={symbols}
        selected={symbol}
        period={period}
        ratesPromise={ratesPromise}
        onSelect={setSymbol}
      />
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <BreakdownCard
          summaryId={summaryId}
          period={period}
          windowRange={windowRange}
          ratesPromise={ratesPromise}
          getBreakdown={getBreakdown}
        />
        <div className="relative lg:min-h-[380px]">
          <ExplanationPanel
            key={`${symbol}-${period}-${attempt}`}
            selection={{ symbol, period }}
            points={points}
            range={range}
            ratesPromise={ratesPromise}
          />
        </div>
      </div>
      <div className="border-line bg-surface -mx-4 mt-6 border-y px-4 py-1 lg:mx-0 lg:rounded-[10px] lg:border-x lg:px-5 lg:pb-2">
        <div className="pb-3 lg:flex lg:min-h-[52px] lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-6 lg:gap-y-1 lg:pb-2">
          <PeriodChips selected={period} onSelect={setPeriod} />
          <InsightLabel id={insightId} ratesPromise={ratesPromise} getChanges={getChanges} />
        </div>
        <div
          ref={boardBodyRef}
          tabIndex={-1}
          className="focus-visible:outline-foreground rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <RatesSlot ratesPromise={ratesPromise} fallback={<BoardLoading />}>
            {(result) => {
              const state = deriveState(result);
              switch (state.status) {
                case "success":
                  // 종목·기간이 바뀌면 새로 그려 고른 날짜가 끝 날짜로 돌아간다 (시안 7절)
                  return (
                    <ChartBoard
                      key={`${symbol}-${period}`}
                      view={state.view}
                      period={period}
                      describedBy={`${summaryId} ${insightId}`}
                    />
                  );
                case "error":
                  // 시도마다 새 요소로 그려 다시 실패해도 role="alert"가 새로 들어간다 (design 6-2).
                  return <RateErrorState key={attempt} onRetry={handleRetry} />;
                case "empty":
                  return <RateEmptyState />;
                default:
                  // 상태가 늘면 여기서 타입 오류가 나 판 안이 빈 칸으로 남지 않는다.
                  return state satisfies never;
              }
            }}
          </RatesSlot>
        </div>
      </div>
      {/* 표는 정상에서만 보인다. 로딩·실패·데이터 없음에는 없다 (시안 5절, M2) */}
      <RatesSlot ratesPromise={ratesPromise} fallback={null}>
        {(result) => {
          const state = deriveState(result);
          return (
            state.status === "success" && (
              <DataTable symbol={selected.symbol} period={period} rows={state.view.rows} />
            )
          );
        }}
      </RatesSlot>
    </>
  );
}
