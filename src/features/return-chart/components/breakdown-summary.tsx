import { getBreakdownSummaryParts } from "@/features/return-chart/lib/breakdown-display";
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
        {(result) =>
          getBreakdownSummaryParts(getBreakdown(result)).map((part) => {
            if (part.kind === "value") return <ChangeValue key={part.key} change={part.change} />;
            if (part.kind === "symbol")
              return (
                <span key="symbol" translate="no">
                  {part.text}
                </span>
              );
            return part.text;
          })
        }
      </RatesSlot>
    </p>
  );
}
