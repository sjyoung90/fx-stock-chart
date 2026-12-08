import {
  useEffect,
  useEffectEvent,
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { useElementWidth } from "@/features/return-chart/hooks/use-element-width";
import { useMediaQuery } from "@/features/return-chart/hooks/use-media-query";
import { findNearestIndex } from "@/features/return-chart/lib/chart-geometry";
import type { ComparisonRow, Period } from "@/features/return-chart/lib/types";

import { CHART_LAYOUT, ChartPlot } from "./chart-plot";

export type SelectionSource = "mouse" | "touch" | "pen" | "keyboard";

// Tailwind lg와 같은 중단점. CSS 배치와 차트 배치가 같은 순간에 바뀐다 (design 질문 3).
const WIDE_QUERY = "(min-width: 64rem)";

function toSource(pointerType: string): SelectionSource {
  return pointerType === "touch" || pointerType === "pen" ? pointerType : "mouse";
}

function getKeyTarget(key: string, current: number, last: number) {
  switch (key) {
    case "ArrowLeft":
      return Math.max(0, current - 1);
    case "ArrowRight":
      return Math.min(last, current + 1);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

type ComparisonChartProps = {
  rows: ComparisonRow[];
  period: Period;
  selectedIndex: number | null;
  announcement: string;
  describedBy: string;
  onSelect: (index: number, source: SelectionSource) => void;
  onClear: () => void;
};

/**
 * 세 계열 지수 차트의 조작 래퍼 (C1·C2). 열기·이동·닫기·취소는 design 6-3 상호작용 표를 따른다.
 * 포커스는 이 래퍼 하나만 받고 그림은 숨긴다. 고른 날짜는 숨긴 live 영역이 읽는다 (시안 6절).
 */
export function ComparisonChart({
  rows,
  period,
  selectedIndex,
  announcement,
  describedBy,
  onSelect,
  onClear,
}: ComparisonChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const isWide = useMediaQuery(WIDE_QUERY);
  const last = rows.length - 1;

  // 터치·펜은 차트 밖을 누르면 닫는다. 고른 날짜가 있을 때만 구독한다.
  const isOpen = selectedIndex !== null;
  const clearFromOutside = useEffectEvent((event: PointerEvent) => {
    if (event.target instanceof Node && ref.current?.contains(event.target)) return;
    onClear();
  });
  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener("pointerdown", clearFromOutside);
    return () => document.removeEventListener("pointerdown", clearFromOutside);
  }, [isOpen]);

  function selectAt(event: ReactPointerEvent<HTMLDivElement>) {
    // 폭은 칠하기 전에 재므로 보통 여기서 null이 아니다. 그래도 모르면 0번 날짜로 짐작하지 않는다.
    if (width === null) return;
    const { left, right } = isWide ? CHART_LAYOUT.wide : CHART_LAYOUT.compact;
    const offsetX = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const index = findNearestIndex(offsetX, left, width - left - right, rows.length);
    onSelect(index, toSource(event.pointerType));
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    // 마우스는 올리기만 해도, 터치·펜은 누른 채 끌 때만 따라간다(펜 호버는 열지 않음).
    if (event.pointerType === "mouse" || event.buttons > 0) selectAt(event);
  }

  function handlePointerLeave(event: ReactPointerEvent<HTMLDivElement>) {
    // 키보드로 보던 중일 수 있어 포커스가 있으면 둔다. 터치·펜은 떼거나 취소돼도 고른 날짜를 둔다.
    if (event.pointerType === "mouse" && document.activeElement !== ref.current) onClear();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      onClear(); // 끝 날짜로 돌리고 포커스는 둔다 (시안 7절)
      return;
    }
    const target = getKeyTarget(event.key, selectedIndex ?? last, last);
    if (target === null) return;
    event.preventDefault();
    onSelect(target, "keyboard");
  }

  return (
    <div
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label="비교 차트, 좌우 화살표로 날짜 이동"
      aria-describedby={describedBy}
      onPointerDown={selectAt}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onKeyDown={handleKeyDown}
      onBlur={onClear}
      // 포커스 링은 안쪽: 값 줄 아래선·판 테두리와 겹치지 않게 (시안 7절). 끌 때 축 글자가 선택되지 않게 한다
      className="focus-visible:outline-foreground relative h-[220px] touch-pan-y rounded-xs select-none focus-visible:outline-2 focus-visible:-outline-offset-2 lg:h-[300px]"
    >
      {/* 폭을 재기 전(서버 렌더)에는 같은 높이의 빈 자리만 둔다 (design 5-8, CLS 없음) */}
      {width !== null && (
        <ChartPlot
          rows={rows}
          period={period}
          selectedIndex={selectedIndex}
          width={width}
          isWide={isWide}
        />
      )}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
