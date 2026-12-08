import { getWeekday } from "./date";
import type { ChangeDisplay, Direction, IsoDate } from "./types";

// NUM-2: 숫자 표시는 이 파일의 Intl 포맷터로만 한다.
const percentFormatter = new Intl.NumberFormat("ko-KR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const usdFormatter = new Intl.NumberFormat("ko-KR", {
  style: "currency",
  currency: "USD",
  currencyDisplay: "narrowSymbol",
});
const rateFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const krwFormatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });
const indexFormatter = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const axisTickFormatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

// 문서·시안 문구와 같은 음수 부호. Intl 기본값은 하이픈(U+002D)이다 (design 질문 4).
const MINUS_SIGN = "−";
const MISSING_TEXT = "–";

const WEEKDAY_SHORT = ["일", "월", "화", "수", "목", "금", "토"];

/**
 * 부호·방향을 반올림된 표시 결과 하나에서 함께 정한다 (NUM-5).
 * 반올림 뒤 0이면 Intl이 부호 조각을 만들지 않으므로 "0.00%"와 보합이 같이 나온다.
 */
function formatPercentWithDirection(ratio: number): { text: string; direction: Direction } {
  const parts = percentFormatter.formatToParts(ratio);
  const hasPart = (type: Intl.NumberFormatPartTypes) => parts.some((part) => part.type === type);
  return {
    text: parts.map((part) => (part.type === "minusSign" ? MINUS_SIGN : part.value)).join(""),
    direction: hasPart("plusSign") ? "up" : hasPart("minusSign") ? "down" : "flat",
  };
}

/** +28.52%, −7.30%, 0.00% */
export function formatPercent(ratio: number): string {
  return formatPercentWithDirection(ratio).text;
}

/**
 * formatPercent와 같은 반올림 결과를 0.01% 단위 정수로 돌려준다 (+0.50% → 50, −7.30% → −730).
 * 그래프 해석이 화면에 보이는 숫자로 판정하게 한다(PR 2 리뷰 ❓2). 반올림을 Intl 한 곳에서만 한다 (NUM-5).
 */
export function toDisplayedHundredths(ratio: number): number {
  const parts = percentFormatter.formatToParts(ratio);
  const digits = parts
    .filter((part) => part.type === "integer" || part.type === "fraction")
    .map((part) => part.value)
    .join("");
  const magnitude = Number(digits);
  return parts.some((part) => part.type === "minusSign") ? -magnitude : magnitude;
}

/** 변동률 하나의 화면 표시. 값이 없으면(NUM-4) 대시와 isMissing (M6). */
export function toChangeDisplay(ratio: number | null): ChangeDisplay {
  if (ratio === null) return { text: MISSING_TEXT, direction: "flat", isMissing: true };
  return { ...formatPercentWithDirection(ratio), isMissing: false };
}

export function toPointChangeDisplay(ratio: number | null): ChangeDisplay {
  const change = toChangeDisplay(ratio);
  return change.isMissing ? change : { ...change, text: `${change.text}p` };
}

export function formatPointTick(value: number): string {
  return formatAxisTick(value).replace("-", MINUS_SIGN);
}

/** $183.00 */
export function formatUsd(value: number): string {
  return usdFormatter.format(value);
}

/** 1,459.45. 단위 "원"은 쓰는 곳에서 붙인다. */
export function formatRate(value: number): string {
  return rateFormatter.format(value);
}

/** 266,997 */
export function formatKrw(value: number): string {
  return krwFormatter.format(value);
}

/** 122.0 */
export function formatIndex(value: number): string {
  return indexFormatter.format(value);
}

/** 지수 축 눈금 100. 눈금 간격이 정수라 소수가 없다 (chart-geometry buildYAxis). */
export function formatAxisTick(value: number): string {
  return axisTickFormatter.format(value);
}

/** 2026-07-28 (화) */
export function formatDateWithWeekday(date: IsoDate): string {
  return `${date} (${WEEKDAY_SHORT[getWeekday(date)]})`;
}

/** 2026-07-28 화요일 (스크린리더 문구) */
export function formatSpokenDate(date: IsoDate): string {
  return `${date} ${WEEKDAY_SHORT[getWeekday(date)]}요일`;
}

/** 12-24 */
export function formatMonthDay(date: IsoDate): string {
  return date.slice(5);
}
