import type { DateRange, IsoDate } from "./types";

// DATE-1: 문자열을 Date로 파싱하지 않는다. 연·월·일을 정수로 꺼내 계산하고, 요일·월 길이만 Date.UTC로 구한다.
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseParts(date: IsoDate) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
}

function formatParts(year: number, month: number, day: number): IsoDate {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getDaysInMonth(year: number, month: number) {
  // 다음 달 0일 = 이번 달 마지막 날
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== "string") return false;
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= getDaysInMonth(year, month);
}

/** 일이 대상 월에 없으면 그 달 마지막 날로 자른다 (07-31 − 1개월 → 06-30). */
export function subtractMonths(date: IsoDate, months: number): IsoDate {
  const { year, month, day } = parseParts(date);
  const monthIndex = year * 12 + (month - 1) - months;
  const targetYear = Math.floor(monthIndex / 12);
  const targetMonth = (monthIndex % 12) + 1;
  return formatParts(
    targetYear,
    targetMonth,
    Math.min(day, getDaysInMonth(targetYear, targetMonth)),
  );
}

/** 0(일) ~ 6(토) */
export function getWeekday(date: IsoDate): number {
  const { year, month, day } = parseParts(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function addOneDay(date: IsoDate) {
  const { year, month, day } = parseParts(date);
  if (day < getDaysInMonth(year, month)) return formatParts(year, month, day + 1);
  if (month < 12) return formatParts(year, month + 1, 1);
  return formatParts(year + 1, 1, 1);
}

/** 범위 양 끝 포함, 토·일과 휴일을 뺀 날짜를 오름차순으로 돌려준다. */
export function listWeekdays(range: DateRange, holidays: ReadonlySet<IsoDate>): IsoDate[] {
  const weekdays: IsoDate[] = [];
  // DATE-2: YYYY-MM-DD는 문자열 비교가 날짜 순서와 같다.
  for (let date = range.start; date <= range.end; date = addOneDay(date)) {
    const weekday = getWeekday(date);
    if (weekday !== 0 && weekday !== 6 && !holidays.has(date)) weekdays.push(date);
  }
  return weekdays;
}
