import { getWeekday } from "./date";
import type { IsoDate, Period } from "./types";

// 시안 2절 "Y축 눈금". 2.5는 "112.5"가 모바일 왼쪽 여백 36px를 넘어 뺐다.
const Y_STEPS = [1, 2, 5, 10, 20, 50];
const MIN_Y_TICKS = 4;
const MAX_Y_TICKS = 6;
const BASELINE = 100;

// 시안 2절 "X축 눈금": 모바일은 눈금을 몇 개마다 하나씩 남긴다. PC는 모두 남긴다.
const COMPACT_TICK_EVERY: Record<Period, number> = { "1m": 2, "3m": 1, "6m": 2, "1y": 3 };

export type YAxis = { min: number; max: number; ticks: number[] };
export type XTick = { index: number; label: string };
export type Point = { x: number; y: number };

/** 지수 축: 깔끔한 간격으로 눈금 4~6개, 기준선 100은 항상 포함한다. */
export function buildYAxis(values: number[]): YAxis {
  const all = [...values, BASELINE];
  const low = Math.min(...all);
  const high = Math.max(...all);

  let step = Y_STEPS[Y_STEPS.length - 1];
  let min = 0;
  let max = 0;
  for (const candidate of Y_STEPS) {
    step = candidate;
    min = Math.floor(low / step) * step;
    // 가장 작은 값이 눈금에 딱 맞으면 선이 그림 바닥에 붙는다. 한 칸 아래를 더 둔다.
    if (min === low) min -= step;
    max = Math.ceil(high / step) * step;
    if (countTicks(min, max, step) <= MAX_Y_TICKS) break;
  }
  // 범위가 좁으면(보합 포함) 위·아래로 번갈아 늘려 100 위아래에 칸을 둔다.
  for (let isAbove = true; countTicks(min, max, step) < MIN_Y_TICKS; isAbove = !isAbove) {
    if (isAbove) max += step;
    else min -= step;
  }

  const ticks = Array.from({ length: countTicks(min, max, step) }, (_, i) => min + i * step);
  return { min, max, ticks };
}

function countTicks(min: number, max: number, step: number) {
  return Math.round((max - min) / step) + 1;
}

/**
 * 날짜 축 눈금. 1개월은 주마다(그 주 첫 거래일, "7/6"), 나머지는 달마다(그 달 첫 거래일, "25.08").
 * 창의 첫 날짜는 Y축 눈금 글자와 겹치므로 눈금을 두지 않는다.
 */
export function buildXTicks(dates: IsoDate[], period: Period, isCompact: boolean): XTick[] {
  const isWeekly = period === "1m";
  const ticks: XTick[] = [];
  for (let i = 1; i < dates.length; i++) {
    const date = dates[i];
    const previous = dates[i - 1];
    if (isWeekly ? startsNewWeek(previous, date) : startsNewMonth(previous, date)) {
      ticks.push({ index: i, label: isWeekly ? formatWeekLabel(date) : formatMonthLabel(date) });
    }
  }
  const every = isCompact ? COMPACT_TICK_EVERY[period] : 1;
  return ticks.filter((_, k) => k % every === 0);
}

function startsNewMonth(previous: IsoDate, date: IsoDate) {
  return previous.slice(0, 7) !== date.slice(0, 7);
}

// 거래일은 많아야 며칠씩 건너뛰므로, 요일이 되돌아가면(금 → 월, 목 → 화) 새 주다.
function startsNewWeek(previous: IsoDate, date: IsoDate) {
  return getWeekday(date) <= getWeekday(previous);
}

function formatMonthLabel(date: IsoDate) {
  return `${date.slice(2, 4)}.${date.slice(5, 7)}`;
}

function formatWeekLabel(date: IsoDate) {
  const dropLeadingZero = (part: string) => part.replace(/^0/, "");
  return `${dropLeadingZero(date.slice(5, 7))}/${dropLeadingZero(date.slice(8, 10))}`;
}

/** 도메인 → 화면 좌표. 도메인 폭이 0이면 범위 가운데에 놓는다. */
export function createLinearScale(
  domain: [number, number],
  range: [number, number],
): (value: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  if (d0 === d1) return () => (r0 + r1) / 2;
  return (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);
}

/** SVG 선 경로. 좌표는 소수 첫째 자리면 화면에서 충분하고 HTML이 짧아진다. */
export function buildLinePath(points: Point[]): string {
  const round = (value: number) => Math.round(value * 10) / 10;
  return points.map(({ x, y }, i) => `${i === 0 ? "M" : "L"}${round(x)} ${round(y)}`).join("");
}

/**
 * PC 선 끝 이름표의 세로 위치 (시안 2절). 위에서부터 간격이 minGap보다 좁으면 아래로 밀고,
 * 맨 아래가 maxY를 넘으면 위로 되민다. 결과는 입력 순서다.
 */
export function layoutEndLabels(ys: number[], minGap: number, maxY: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const placed = order.map((i) => ys[i]);
  for (let k = 1; k < placed.length; k++) {
    placed[k] = Math.max(placed[k], placed[k - 1] + minGap);
  }
  const last = placed.length - 1;
  if (placed[last] > maxY) {
    placed[last] = maxY;
    for (let k = last - 1; k >= 0; k--) {
      placed[k] = Math.min(placed[k], placed[k + 1] - minGap);
    }
  }

  const result = [...ys];
  order.forEach((inputIndex, k) => {
    result[inputIndex] = placed[k];
  });
  return result;
}

/** 포인터 x 위치에서 가장 가까운 날짜 인덱스. 그림 영역 밖이면 처음·끝으로 자른다. */
export function findNearestIndex(
  offsetX: number,
  plotLeft: number,
  plotWidth: number,
  count: number,
): number {
  if (count <= 1 || plotWidth <= 0) return 0;
  const index = Math.round(((offsetX - plotLeft) / plotWidth) * (count - 1));
  return Math.min(count - 1, Math.max(0, index));
}
