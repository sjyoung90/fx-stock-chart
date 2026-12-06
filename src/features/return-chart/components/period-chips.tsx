import { PERIOD_OPTIONS } from "@/features/return-chart/lib/constants";
import type { Period } from "@/features/return-chart/lib/types";

type PeriodChipsProps = { selected: Period; onSelect: (period: Period) => void };

/**
 * 기간 칩 (D12, M4). 같은 화면의 조건을 바꾸는 토글이라 탭이 아니라 aria-pressed 버튼이다.
 * 바로 위 카드가 라디오라 화살표 규칙을 하나만 둔다 (시안 6절).
 */
export function PeriodChips({ selected, onSelect }: PeriodChipsProps) {
  return (
    // 버튼 안쪽 2px만큼 당겨 보이는 알약 왼쪽 끝을 판 안쪽 선에 맞춘다.
    <div role="group" aria-label="기간" className="-ml-0.5 flex flex-none">
      {PERIOD_OPTIONS.map(({ period, label }) => {
        const isSelected = period === selected;
        return (
          <button
            key={period}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(period)}
            className="group focus-visible:outline-foreground inline-flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-full px-0.5 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <span
              className={`block rounded-full px-2.5 py-[5px] text-sm ${
                isSelected
                  ? "bg-foreground text-surface font-bold"
                  : "text-muted group-hover:bg-skeleton group-hover:text-foreground font-medium"
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
