import type { SeriesKey as SeriesKeyName } from "@/features/return-chart/lib/types";

// 시안 2절 "선 위계": 굵기·점선·끝 표식 모양으로 색 없이도 구분한다 (UI-3).
const SERIES_STYLE: Record<
  SeriesKeyName,
  { strokeClassName: string; fillClassName: string; width: number; dash?: string }
> = {
  price: { strokeClassName: "stroke-series-price", fillClassName: "fill-series-price", width: 2 },
  rate: {
    strokeClassName: "stroke-series-rate",
    fillClassName: "fill-series-rate",
    width: 2,
    dash: "6 4",
  },
  krw: { strokeClassName: "stroke-series-krw", fillClassName: "fill-series-krw", width: 3 },
};

const MARKER_CLASS_NAME = "stroke-background";

function SeriesMarker({ series }: { series: SeriesKeyName }) {
  const className = `${SERIES_STYLE[series].fillClassName} ${MARKER_CLASS_NAME}`;
  switch (series) {
    case "price":
      return <circle cx="14" cy="7" r="4" strokeWidth="2" className={className} />;
    case "rate":
      return <rect x="10" y="3" width="8" height="8" strokeWidth="2" className={className} />;
    case "krw":
      return <path d="M14 2L19 7L14 12L9 7Z" strokeWidth="2" className={className} />;
    default:
      return series satisfies never;
  }
}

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
      <SeriesMarker series={series} />
    </svg>
  );
}
