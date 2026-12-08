import { formatPointTick } from "./format";
import type { BreakdownChart, BreakdownRowKey, ReturnBreakdown } from "./types";

function getTickBounds(min: number, max: number) {
  for (let magnitude = 1; ; magnitude *= 10) {
    for (const unit of [1, 2, 5]) {
      const step = unit * magnitude;
      const first = Math.floor(min / step);
      const last = Math.ceil(max / step);
      if (last - first < 6) return { step, first, last };
    }
  }
}

export function buildBreakdownChart(breakdown: ReturnBreakdown): BreakdownChart {
  const { priceReturn, fxReturn, crossTerm, krwReturn } = breakdown;
  const afterFx = priceReturn + fxReturn;
  const afterCross = afterFx + crossTerm;
  const ends = [0, priceReturn, afterFx, afterCross, krwReturn];
  const min = Math.min(...ends) * 100;
  const max = Math.max(...ends) * 100;
  const { step, first, last } = getTickBounds(min, max === min ? 1 : max);
  const position = (points: number) => ((points / step - first) / (last - first)) * 100;
  const ticks = Array.from({ length: last - first + 1 }, (_, index) => {
    const value = (first + index) * step;
    return {
      value,
      label: formatPointTick(value) + (first + index === last ? "%p" : ""),
      positionPct: position(value),
    };
  });
  const segments: [BreakdownRowKey, number, number][] = [
    ["price", 0, priceReturn],
    ["rate", priceReturn, afterFx],
    ["cross", afterFx, afterCross],
    ["total", 0, krwReturn],
  ];
  const bars = segments.map(([key, from, to]) => {
    const start = position(from * 100);
    const end = position(to * 100);
    return { key, startPct: Math.min(start, end), widthPct: Math.abs(end - start) };
  });
  return { ticks, zeroPct: position(0), bars };
}
