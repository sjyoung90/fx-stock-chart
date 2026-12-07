import { useId } from "react";

import { deriveComparisonState } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { getPeriodLabel } from "@/features/return-chart/lib/display";
import { toChangeDisplay } from "@/features/return-chart/lib/format";
import { resolvePeriodRange } from "@/features/return-chart/lib/period-window";
import type {
  Period,
  RateHistoryResult,
  SymbolCode,
  SymbolPrices,
} from "@/features/return-chart/lib/types";

import { ChangeValue } from "./change-value";
import { LoadingValue } from "./loading-value";
import { RatesSlot } from "./rates-slot";

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="text-foreground invisible flex-none group-has-checked:visible"
    >
      <path
        d="M3 8.5l3.2 3L13 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type SymbolCardsProps = {
  symbols: SymbolPrices[];
  selected: SymbolCode;
  period: Period;
  ratesPromise: Promise<RateHistoryResult>;
  onSelect: (code: SymbolCode) => void;
};

/**
 * 종목 라디오 카드 (D12). 네이티브 라디오라 Tab 한 번으로 들어와 화살표로 고른다.
 * 로딩·실패에도 고를 수 있다 (M5).
 */
export function SymbolCards({
  symbols,
  selected,
  period,
  ratesPromise,
  onSelect,
}: SymbolCardsProps) {
  const labelId = useId();
  const name = useId();
  const range = resolvePeriodRange(period, DATA_RANGE.end);

  return (
    <div role="radiogroup" aria-labelledby={labelId} className="mt-4">
      <span id={labelId} className="text-muted block text-sm">
        종목 · {getPeriodLabel(period)} 원화 환산 수익률
      </span>
      <div className="mt-1.5 grid grid-cols-3 gap-2 lg:grid-cols-[repeat(3,208px)] lg:gap-3">
        {symbols.map(({ symbol, points }) => (
          // 선택 = 실제 2px 테두리, 안쪽 여백을 1px 줄여 카드 크기를 유지한다(시안 2절). 비선택을 투명 2px로
          // 두거나 그림자로 굵기를 만들면 forced-colors에서 둘 다 같은 굵기가 되어 굵기 단서가 사라진다.
          <label
            key={symbol.code}
            className="group border-line bg-surface has-checked:border-foreground has-focus-visible:outline-foreground not-has-checked:hover:border-muted relative block touch-manipulation rounded-lg border p-2 [-webkit-tap-highlight-color:transparent] has-checked:border-2 has-checked:p-[7px] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 lg:px-3 lg:py-2.5 lg:has-checked:px-[11px] lg:has-checked:py-[9px]"
          >
            <input
              type="radio"
              name={name}
              value={symbol.code}
              checked={symbol.code === selected}
              onChange={() => onSelect(symbol.code)}
              className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
            />
            <span translate="no" className="block text-sm/[18px] font-semibold lg:text-[15px]/5">
              {symbol.name}
            </span>
            <span className="text-muted flex items-center justify-between text-xs tracking-[0.04em] lg:text-[13px]/[18px]">
              <span translate="no">{symbol.code}</span>
              <CheckIcon />
            </span>
            <span className="mt-1 block text-[15px]/5 font-bold tabular-nums lg:mt-1.5 lg:text-lg/6">
              <RatesSlot
                ratesPromise={ratesPromise}
                fallback={
                  <LoadingValue
                    bars={[
                      { id: "krw-return", className: "h-3 w-16 align-[-1px] lg:h-3.5 lg:w-[84px]" },
                    ]}
                  />
                }
              >
                {(result) => {
                  const state = deriveComparisonState(result, points, range);
                  const krwReturn =
                    state.status === "success" ? state.view.changes.krwReturn : null;
                  return <ChangeValue change={toChangeDisplay(krwReturn)} />;
                }}
              </RatesSlot>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
