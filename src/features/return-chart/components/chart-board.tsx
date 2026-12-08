import { useState } from "react";

import { buildReadout } from "@/features/return-chart/lib/display";
import type { ComparisonView, Period } from "@/features/return-chart/lib/types";

import { ComparisonChart, type SelectionSource } from "./comparison-chart";
import { ValueReadout } from "./value-readout";

type Selection = { index: number; source: SelectionSource };

type ChartBoardProps = { view: ComparisonView; period: Period; describedBy: string };

/**
 * 값 줄 + 차트. 고른 날짜를 둘이 함께 읽는다. 고른 날짜가 없으면 끝 날짜를 보인다.
 * 종목·기간이 바뀌면 부모가 key로 새로 그려 끝 날짜로 돌아간다 (design 6-1, RC-5).
 */
export function ChartBoard({ view, period, describedBy }: ChartBoardProps) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const { rows } = view;
  const readout = buildReadout(rows[selection?.index ?? rows.length - 1]);
  // 마우스 이동마다 읽으면 시끄럽다. 키보드·터치·펜으로 고를 때만 읽는다 (시안 6절 "값 줄").
  const announcement = selection && selection.source !== "mouse" ? readout.announcement : "";

  function handleSelect(index: number, source: SelectionSource) {
    // 같은 날짜 위에서 움직이면 상태를 그대로 둬 다시 그리지 않는다.
    setSelection((current) =>
      current?.index === index && current.source === source ? current : { index, source },
    );
  }

  return (
    <>
      <ValueReadout readout={readout} />
      <ComparisonChart
        rows={rows}
        period={period}
        selectedIndex={selection?.index ?? null}
        announcement={announcement}
        describedBy={describedBy}
        onSelect={handleSelect}
        onClear={() => setSelection(null)}
      />
    </>
  );
}
