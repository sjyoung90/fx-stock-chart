import type { Readout } from "@/features/return-chart/lib/display";

import { SeriesKey } from "./series-key";

type ValueReadoutProps = { readout: Readout };

/**
 * 툴팁 대신 판 위에 고정된 값 줄 (시안 B1, C2). 마우스 이동마다 읽지 않게 숨기고,
 * 키보드·터치로 고를 때는 차트 안 live 영역이 같은 내용을 읽는다 (시안 6절).
 * 모바일은 계열마다 한 행(키 · 이름 · 값 · 지수), PC는 날짜 칸 + 계열 3칸이다.
 */
export function ValueReadout({ readout }: ValueReadoutProps) {
  return (
    <div
      aria-hidden="true"
      className="border-line grid h-[120px] grid-cols-[28px_1fr_auto_72px] items-center gap-x-1.5 border-b tabular-nums lg:h-[88px] lg:grid-cols-[152px_repeat(3,1fr)] lg:content-start lg:items-stretch lg:gap-x-4"
    >
      <p className="col-span-full text-[15px]/6 font-semibold lg:col-span-1">{readout.dateText}</p>
      {readout.cells.map((cell) => (
        <div
          key={cell.key}
          className="contents lg:grid lg:grid-cols-[28px_1fr] lg:items-center lg:gap-x-1.5"
        >
          <SeriesKey series={cell.key} placement="readout" />
          <span className="text-muted text-sm">{cell.name}</span>
          <span className="text-right text-[15px]/[22px] font-semibold lg:col-start-2 lg:text-left lg:text-lg/6">
            {cell.valueText}
          </span>
          <span className="text-muted text-right text-xs lg:col-start-2 lg:text-left">
            {cell.indexText}
          </span>
        </div>
      ))}
      {/* 이전 날짜 환율 주석은 없을 때도 한 줄 자리를 둔다(값 줄 높이 고정, 시안 2절) */}
      <p className="text-muted col-span-full mt-0.5 min-h-4 text-xs">{readout.carryNote}</p>
    </div>
  );
}
