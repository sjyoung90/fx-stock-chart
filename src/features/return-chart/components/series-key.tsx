import type { SeriesKey as SeriesKeyName } from "@/features/return-chart/lib/types";

import { SERIES_STYLE, SeriesMarker } from "./series-marker";

type SeriesKeyProps = { series: SeriesKeyName };

/** 첫 문장 안 범례 키: 선 + 끝 표식 (시안 2절 "문장 안 범례 키"). 장식이라 숨긴다. */
export function SeriesKey({ series }: SeriesKeyProps) {
  const { strokeClassName, width, dash } = SERIES_STYLE[series];
  return (
    <svg
      width="28"
      height="14"
      aria-hidden="true"
      className="mr-1.5 mb-1 ml-0.5 inline-block align-middle"
    >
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
      <SeriesMarker series={series} cx={14} cy={7} ringClassName="stroke-background" />
    </svg>
  );
}
