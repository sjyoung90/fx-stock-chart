import { useId, useState } from "react";

import { getPeriodLabel, toTableRow } from "@/features/return-chart/lib/display";
import type { ComparisonRow, Period, StockSymbol } from "@/features/return-chart/lib/types";

const COLUMNS = ["날짜", "달러 주가", "환율(원/달러)", "원화 환산 주가(원)"];

type DataTableProps = { symbol: StockSymbol; period: Period; rows: ComparisonRow[] };

/**
 * 날짜별 값 표 (C6, UI-8). 기본 접힘(M2)이고 펼칠 때만 행을 그린다: 1년 252행을 첫 HTML·DOM에서 뺀다
 * (design 10절). 접힌 내용은 원래 읽히지 않아 접근성 손실이 없다.
 */
export function DataTable({ symbol, period, rows }: DataTableProps) {
  const [isOpen, setIsOpen] = useState(false);
  const captionId = useId();

  return (
    <details onToggle={(event) => setIsOpen(event.currentTarget.open)} className="group/table mt-3">
      <summary className="focus-visible:outline-foreground inline-flex min-h-11 cursor-pointer touch-manipulation list-none items-center gap-2 rounded-xs text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="flex-none rounded-xs border-[1.5px] border-current p-1"
        >
          <path d="M1 10h18" stroke="currentColor" strokeWidth="3" />
          <path
            d="M10 1v18"
            stroke="currentColor"
            strokeWidth="3"
            className="group-open/table:hidden"
          />
        </svg>
        날짜별 값 표 보기 ({rows.length}일)
      </summary>
      {/* 스크롤 상자에 Tab으로 들어와 화살표로 스크롤한다. 이름은 캡션 (시안 6절) */}
      <div
        role="region"
        tabIndex={0}
        aria-labelledby={captionId}
        className="border-line bg-surface focus-visible:outline-foreground max-h-[360px] overflow-auto rounded-[10px] border focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <table className="w-full text-sm tabular-nums">
          <caption id={captionId} className="px-3 py-2 text-left font-semibold">
            <span translate="no">
              {symbol.name} ({symbol.code})
            </span>{" "}
            · {getPeriodLabel(period)} 날짜별 값
          </caption>
          <thead>
            <tr>
              {COLUMNS.map((column, i) => (
                <th
                  key={column}
                  scope="col"
                  className={`border-line bg-surface text-muted sticky top-0 border-b px-1.5 py-1.5 align-bottom font-semibold lg:px-3 lg:whitespace-nowrap ${
                    i === 0 ? "text-left font-normal" : "text-right"
                  }`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isOpen &&
              rows.map(toTableRow).map((row) => (
                <tr key={row.date} className="border-line border-b">
                  <th
                    scope="row"
                    className="px-1.5 py-1.5 text-left font-normal whitespace-nowrap lg:px-3"
                  >
                    {row.date}
                  </th>
                  <td className="px-1.5 py-1.5 text-right whitespace-nowrap lg:px-3">
                    {row.price}
                  </td>
                  <td className="px-1.5 py-1.5 text-right whitespace-nowrap lg:px-3">
                    {row.rate}
                    {row.carryLabel && (
                      <span className="text-muted block text-xs">{row.carryLabel}</span>
                    )}
                  </td>
                  <td className="px-1.5 py-1.5 text-right whitespace-nowrap lg:px-3">
                    {row.krwPrice}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
