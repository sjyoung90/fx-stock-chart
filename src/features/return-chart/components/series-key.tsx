import type { SeriesKey as SeriesKeyName } from "@/features/return-chart/lib/types";

import { SERIES_STYLE, SeriesMarker } from "./series-marker";

type SeriesKeyProps = { series: SeriesKeyName };

/** 분해 카드·값 줄의 범례 키. 표식 둘레는 판의 바탕색이다. */
export function SeriesKey({ series }: SeriesKeyProps) {
  const { strokeClassName, width, dash } = SERIES_STYLE[series];
  return (
    <svg width="28" height="14" aria-hidden="true" className="block shrink-0">
      <line
        x1="1"
        y1="7"
        x2="27"
        y2="7"
        strokeWidth={width}
        strokeDasharray={dash}
        strokeLinecap="round"
        className={strokeClassName}
      />
      <SeriesMarker series={series} cx={14} cy={7} ringClassName="stroke-surface" />
    </svg>
  );
}
