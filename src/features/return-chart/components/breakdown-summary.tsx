import type { BreakdownDisplay, RateHistoryResult } from "@/features/return-chart/lib/types";

import { ChangeValue } from "./change-value";
import { RatesSlot } from "./rates-slot";

type BreakdownSummaryProps = {
  id: string;
  ratesPromise: Promise<RateHistoryResult>;
  getBreakdown: (result: RateHistoryResult) => BreakdownDisplay;
};

export function BreakdownSummary({ id, ratesPromise, getBreakdown }: BreakdownSummaryProps) {
  return (
    <p
      id={id}
      className="mt-2 min-h-[78px] max-w-[30em] text-[17px]/[26px] font-semibold tracking-[-0.01em] text-pretty lg:min-h-[60px] lg:text-xl/[30px]"
    >
      <RatesSlot
        ratesPromise={ratesPromise}
        fallback={
          <span aria-hidden="true" className="block space-y-3 py-1.5 motion-safe:animate-pulse">
            <span className="bg-skeleton block h-3.5 w-full rounded" />
            <span className="bg-skeleton block h-3.5 w-4/5 rounded" />
          </span>
        }
      >
        {(result) => {
          const { symbol, summary } = getBreakdown(result);
          const name = `${symbol.name}(${symbol.code})`;
          const sentence = summary.text.slice(name.length);
          const changes = summary.status === "ready" ? [summary.krw, summary.fxImpact] : [];
          return (
            <>
              <span translate="no">{name}</span>
              {/* 문구는 표시 모델에서만 정하고, 여기서는 값에 색과 기호만 더한다. */}
              {sentence.split(/([+−]?[\d,]+\.\d{2}%p?)/).map((part) => {
                const change = changes.find(({ text }) => text === part);
                return change ? <ChangeValue key={part} change={change} /> : part;
              })}
            </>
          );
        }}
      </RatesSlot>
    </p>
  );
}
