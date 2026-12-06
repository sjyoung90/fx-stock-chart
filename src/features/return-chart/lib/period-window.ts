import { PERIOD_OPTIONS } from "./constants";
import { subtractMonths } from "./date";
import type { DateRange, IsoDate, Period } from "./types";

/** 끝 날짜에서 기간만큼 거꾸로 잰 달력 날짜 범위. 거래일 보정은 selectWindow가 한다. */
export function resolvePeriodRange(period: Period, end: IsoDate): DateRange {
  const option = PERIOD_OPTIONS.find((item) => item.period === period);
  if (!option) throw new Error(`기간 목록에 없는 기간이다: ${period}`);
  return { start: subtractMonths(end, option.months), end };
}

/** 오름차순 points에서 date 이하인 마지막 점의 위치. 없으면 −1. */
function findLastIndexAtOrBefore(points: { date: IsoDate }[], date: IsoDate) {
  let found = -1;
  // DATE-2: YYYY-MM-DD는 문자열 비교가 날짜 순서와 같다.
  for (let i = 0; i < points.length && points[i].date <= date; i++) found = i;
  return found;
}

/**
 * 날짜 범위에 맞는 거래일 창. points는 날짜 오름차순이다.
 * E3: 시작은 range.start 이하 가장 늦은 날짜(주말·휴장이면 그 이전 거래일), 끝은 range.end 이하 가장 늦은 날짜.
 * 시작보다 이른 데이터가 없거나 시작이 끝보다 늦으면 null. 임의 시작·종료(D14, #3)도 이 함수로 처리한다.
 */
export function selectWindow<T extends { date: IsoDate }>(
  points: T[],
  range: DateRange,
): T[] | null {
  if (range.start > range.end) return null;
  const startIndex = findLastIndexAtOrBefore(points, range.start);
  if (startIndex < 0) return null;
  const endIndex = findLastIndexAtOrBefore(points, range.end);
  return points.slice(startIndex, endIndex + 1);
}
