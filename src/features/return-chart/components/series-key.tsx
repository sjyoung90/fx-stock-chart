import type { SeriesKey as SeriesKeyName } from "@/features/return-chart/lib/types";

import { SERIES_STYLE, SeriesMarker } from "./series-marker";

// 놓이는 곳마다 바깥 여백과 표식 둘레(바탕색)가 다르다. 문장은 페이지 바탕, 값 줄은 판(surface) 위다.
const PLACEMENT = {
  sentence: {
    className: "mr-1.5 mb-1 ml-0.5 inline-block align-middle",
    ring: "stroke-background",
  },
  readout: { className: "block", ring: "stroke-surface" },
};

type SeriesKeyProps = { series: SeriesKeyName; placement: keyof typeof PLACEMENT };

/** 범례 키: 선 + 끝 표식 (시안 2절 "문장 안 범례 키", "값 줄"). 장식이라 숨긴다. */
export function SeriesKey({ series, placement }: SeriesKeyProps) {
  const { strokeClassName, width, dash } = SERIES_STYLE[series];
  return (
    <svg width="28" height="14" aria-hidden="true" className={PLACEMENT[placement].className}>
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
      <SeriesMarker series={series} cx={14} cy={7} ringClassName={PLACEMENT[placement].ring} />
    </svg>
  );
}
