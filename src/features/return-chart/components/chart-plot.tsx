import {
  buildLinePath,
  buildXTicks,
  buildYAxis,
  createLinearScale,
  layoutEndLabels,
} from "@/features/return-chart/lib/chart-geometry";
import { SERIES_META } from "@/features/return-chart/lib/constants";
import { formatAxisTick } from "@/features/return-chart/lib/format";
import type { ComparisonRow, Period, SeriesKey } from "@/features/return-chart/lib/types";

import { SERIES_STYLE, SeriesMarker } from "./series-marker";

// 시안 2절 "차트": 높이와 여백. PC 오른쪽 88px는 선 끝 이름표 자리다.
export const CHART_LAYOUT = {
  wide: { height: 300, top: 24, right: 88, bottom: 28, left: 40 },
  compact: { height: 220, top: 24, right: 16, bottom: 28, left: 36 },
};
const END_LABEL_GAP = 16;
const BASELINE = 100;

const INDEX_FIELD: Record<SeriesKey, "priceIndex" | "rateIndex" | "krwIndex"> = {
  price: "priceIndex",
  rate: "rateIndex",
  krw: "krwIndex",
};

type ChartPlotProps = {
  rows: ComparisonRow[];
  period: Period;
  selectedIndex: number | null;
  width: number;
  isWide: boolean;
};

/** 차트 그림(장식). 눈금·100 기준선·세 선·끝 표식·PC 선 끝 이름표·십자선 (시안 2절). */
export function ChartPlot({ rows, period, selectedIndex, width, isWide }: ChartPlotProps) {
  const { height, top, right, bottom, left } = isWide ? CHART_LAYOUT.wide : CHART_LAYOUT.compact;
  const last = rows.length - 1;
  const yAxis = buildYAxis(rows.flatMap((row) => [row.priceIndex, row.rateIndex, row.krwIndex]));
  const toX = createLinearScale([0, last], [left, width - right]);
  const toY = createLinearScale([yAxis.min, yAxis.max], [height - bottom, top]);
  const xTicks = buildXTicks(
    rows.map((row) => row.date),
    period,
    !isWide,
  );
  const endYs = SERIES_META.map(({ key }) => toY(rows[last][INDEX_FIELD[key]]));
  const labelYs = layoutEndLabels(endYs, END_LABEL_GAP, height - bottom - 4);

  return (
    <svg width={width} height={height} aria-hidden="true" className="block text-xs tabular-nums">
      <text x={4} y={14} className="fill-muted">
        지수 (시작일 = 100)
      </text>
      {yAxis.ticks.map((tick) => (
        <g key={tick}>
          {tick !== BASELINE && (
            <line
              x1={left}
              x2={width - right}
              y1={toY(tick)}
              y2={toY(tick)}
              className="stroke-line"
            />
          )}
          <text
            x={left - 6}
            y={toY(tick) + 4}
            textAnchor="end"
            className={tick === BASELINE ? "fill-foreground font-bold" : "fill-muted"}
          >
            {formatAxisTick(tick)}
          </text>
        </g>
      ))}
      <line
        x1={left}
        x2={width - right}
        y1={toY(BASELINE)}
        y2={toY(BASELINE)}
        strokeWidth={1.5}
        className="stroke-foreground"
      />
      {xTicks.map(({ index, label }) => (
        <text key={index} x={toX(index)} y={height - 8} textAnchor="middle" className="fill-muted">
          {label}
        </text>
      ))}
      {/* SERIES_META 순서로 그려 원화 환산이 맨 위에 온다 (시안 2절 "선 위계") */}
      {SERIES_META.map(({ key }, i) => {
        const { strokeClassName, width: strokeWidth, dash } = SERIES_STYLE[key];
        const points = rows.map((row, index) => ({ x: toX(index), y: toY(row[INDEX_FIELD[key]]) }));
        return (
          <g key={key}>
            <path
              d={buildLinePath(points)}
              fill="none"
              strokeWidth={strokeWidth}
              strokeDasharray={dash}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={strokeClassName}
            />
            <SeriesMarker
              series={key}
              cx={toX(last)}
              cy={endYs[i]}
              ringClassName="stroke-surface"
            />
          </g>
        );
      })}
      {isWide &&
        SERIES_META.map(({ key, shortName }, i) => (
          <text
            key={key}
            x={toX(last) + 10}
            y={labelYs[i] + 4}
            className="fill-foreground font-semibold"
          >
            {shortName}
          </text>
        ))}
      {selectedIndex !== null && (
        <g>
          <line
            x1={toX(selectedIndex)}
            x2={toX(selectedIndex)}
            y1={top}
            y2={height - bottom}
            className="stroke-muted"
          />
          {SERIES_META.map(({ key }) => (
            <SeriesMarker
              key={key}
              series={key}
              cx={toX(selectedIndex)}
              cy={toY(rows[selectedIndex][INDEX_FIELD[key]])}
              ringClassName="stroke-surface"
            />
          ))}
        </g>
      )}
    </svg>
  );
}
