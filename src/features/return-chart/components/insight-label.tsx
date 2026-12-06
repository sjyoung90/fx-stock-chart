import { classifyInsight } from "@/features/return-chart/lib/insight";
import type { PeriodChanges, RateHistoryResult } from "@/features/return-chart/lib/types";

import { LoadingValue } from "./loading-value";
import { RatesSlot } from "./rates-slot";

function LensIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M1.5 11.5l3-3.5 2.5 2 4.5-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InsightText({ changes }: { changes: PeriodChanges | null }) {
  const insight = changes && classifyInsight(changes);
  if (!insight) {
    // M6: 이름표는 남기고 라벨 자리만 "–"
    return (
      <span className="text-muted font-bold">
        <span aria-hidden="true">–</span>
        <span className="sr-only">값 없음</span>
      </span>
    );
  }
  return (
    <>
      <span className="font-bold">
        {insight.label}
        <span className="sr-only">.</span>
      </span>{" "}
      <span className="text-muted basis-full tabular-nums lg:basis-auto">{insight.reason}</span>
    </>
  );
}

type InsightLabelProps = {
  id: string;
  ratesPromise: Promise<RateHistoryResult>;
  getChanges: (result: RateHistoryResult) => PeriodChanges | null;
};

/**
 * 그래프 해석 (D13). 숨긴 ":"·"."로 한 문장으로 끊어 읽힌다. aria-live는 달지 않는다:
 * 종목·기간을 바꾼 사람은 결과를 기대하고, 칩 다음에 바로 읽힌다 (시안 6절).
 */
export function InsightLabel({ id, ratesPromise, getChanges }: InsightLabelProps) {
  return (
    <p
      id={id}
      className="mt-1 flex min-h-11 flex-wrap content-start items-center gap-x-2 gap-y-0.5 text-sm lg:mt-0 lg:min-h-0"
    >
      <span className="border-line text-muted inline-flex items-center gap-1 rounded border py-px pr-1.5 pl-1 text-[13px]/[18px] font-semibold">
        <LensIcon />
        그래프 해석<span className="sr-only">:</span>
      </span>{" "}
      <RatesSlot
        ratesPromise={ratesPromise}
        fallback={
          <LoadingValue
            bars={[
              { id: "label", className: "h-3 w-[150px] lg:w-[132px]" },
              { id: "reason", className: "h-3 w-[260px] lg:w-[240px]" },
            ]}
          />
        }
      >
        {(result) => <InsightText changes={getChanges(result)} />}
      </RatesSlot>
    </p>
  );
}
