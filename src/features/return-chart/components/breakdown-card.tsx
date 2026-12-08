import { useId } from "react";

import { getPeriodLabel } from "@/features/return-chart/lib/display";
import type {
  BreakdownDisplay,
  DateRange,
  Period,
  RateHistoryResult,
} from "@/features/return-chart/lib/types";

import { BreakdownRows } from "./breakdown-rows";
import { BreakdownSummary } from "./breakdown-summary";
import { RatesSlot } from "./rates-slot";

type BreakdownCardProps = {
  summaryId: string;
  period: Period;
  windowRange: DateRange;
  ratesPromise: Promise<RateHistoryResult>;
  getBreakdown: (result: RateHistoryResult) => BreakdownDisplay;
};

export function BreakdownCard({
  summaryId,
  period,
  windowRange,
  ratesPromise,
  getBreakdown,
}: BreakdownCardProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="border-line bg-surface rounded-[10px] border p-4 lg:p-5"
    >
      <h3 id={headingId} className="text-muted text-sm/5 font-semibold">
        원화 수익률 분해
      </h3>
      <p className="text-muted mt-0.5 text-[13px]/[18px]">
        {getPeriodLabel(period)} ({windowRange.start} ~ {windowRange.end})
      </p>
      <BreakdownSummary id={summaryId} ratesPromise={ratesPromise} getBreakdown={getBreakdown} />
      <RatesSlot ratesPromise={ratesPromise} fallback={<BreakdownRows display={null} />}>
        {(result) => <BreakdownRows display={getBreakdown(result)} />}
      </RatesSlot>
      <p className="text-muted mt-2.5 text-[13px]/5">
        각 줄은 반올림해 표시해 합이 0.01%p 다를 수 있습니다. 환율 영향 = 환율 몫 + 교차항.
      </p>
    </section>
  );
}
