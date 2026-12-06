import type { ChangeDisplay, Direction } from "@/features/return-chart/lib/types";

const DIRECTION_STYLE: Record<Direction, { arrow: string | null; className: string }> = {
  up: { arrow: "▲", className: "text-rise" },
  down: { arrow: "▼", className: "text-fall" },
  flat: { arrow: null, className: "text-muted" },
};

type ChangeValueProps = { change: ChangeDisplay; className?: string };

/** 변동률 하나. 색 + ▲/▼ + 부호 숫자 (UI-3). 값이 없으면 "–"와 숨긴 "값 없음" (M6). */
export function ChangeValue({ change, className = "" }: ChangeValueProps) {
  if (change.isMissing) {
    return (
      <span className={`text-muted ${className}`}>
        <span aria-hidden="true">{change.text}</span>
        <span className="sr-only">값 없음</span>
      </span>
    );
  }

  const { arrow, className: colorClassName } = DIRECTION_STYLE[change.direction];
  return (
    <span className={`${colorClassName} ${className}`}>
      {arrow && (
        // UI-5. line-height 0: 작은 기호가 줄 상자를 키우지 않게 (로딩·실패와 높이가 같다)
        <span aria-hidden="true" className="mr-0.5 align-[0.2em] text-[0.6em] leading-[0]">
          {arrow}
        </span>
      )}
      {change.text}
    </span>
  );
}
