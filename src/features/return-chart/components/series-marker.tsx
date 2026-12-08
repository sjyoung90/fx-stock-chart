import type { SeriesKey } from "@/features/return-chart/lib/types";

// 시안 2절 "선 위계": 굵기·점선·끝 표식 모양으로 색 없이도 구분한다 (UI-3).
export const SERIES_STYLE: Record<
  SeriesKey,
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

type SeriesMarkerProps = {
  series: SeriesKey;
  cx: number;
  cy: number;
  ringClassName: string; // 표식 둘레 2px. 놓인 바탕색과 같게 해 선과 떨어져 보이게 한다
};

/** 끝 표식: 원 r4 · 사각 8 · 마름모 대각 10 (시안 2절). 문장 안 키·값 줄·차트가 함께 쓴다. */
export function SeriesMarker({ series, cx, cy, ringClassName }: SeriesMarkerProps) {
  const className = `${SERIES_STYLE[series].fillClassName} ${ringClassName}`;
  switch (series) {
    case "price":
      return <circle cx={cx} cy={cy} r="4" strokeWidth="2" className={className} />;
    case "rate":
      return (
        <rect x={cx - 4} y={cy - 4} width="8" height="8" strokeWidth="2" className={className} />
      );
    case "krw":
      return (
        <path
          d={`M${cx} ${cy - 5}L${cx + 5} ${cy}L${cx} ${cy + 5}L${cx - 5} ${cy}Z`}
          strokeWidth="2"
          className={className}
        />
      );
    default:
      return series satisfies never;
  }
}
