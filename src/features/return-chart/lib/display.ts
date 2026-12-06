import { PERIOD_OPTIONS, SERIES_META } from "./constants";
import {
  formatDateWithWeekday,
  formatIndex,
  formatKrw,
  formatMonthDay,
  formatRate,
  formatSpokenDate,
  formatUsd,
  toChangeDisplay,
} from "./format";
import type {
  ChangeDisplay,
  ComparisonRow,
  IsoDate,
  Period,
  PeriodChanges,
  SeriesKey,
} from "./types";

export type SummaryItem = { key: SeriesKey; subject: string; change: ChangeDisplay };

export type ReadoutCell = { key: SeriesKey; name: string; valueText: string; indexText: string };
export type Readout = {
  dateText: string;
  cells: ReadoutCell[];
  carryNote: string | null; // 이전 날짜 환율을 썼을 때만 (시안 3절 "값 줄")
  announcement: string; // 시안 6절 "값 줄" 스크린리더 문구
};

export type TableRow = {
  date: IsoDate;
  price: string;
  rate: string;
  carryLabel: string | null; // "12-24 환율"
  krwPrice: string;
};

const CHANGE_FIELD: Record<SeriesKey, keyof PeriodChanges> = {
  price: "priceReturn",
  rate: "fxReturn",
  krw: "krwReturn",
};

/** 1개월 · 3개월 · 6개월 · 1년 */
export function getPeriodLabel(period: Period): string {
  const option = PERIOD_OPTIONS.find((item) => item.period === period);
  if (!option) throw new Error(`기간 목록에 없는 기간이다: ${period}`);
  return option.label;
}

/** 첫 문장의 계열 3개. 변동률이 없으면(실패·데이터 없음) 세 값 모두 값 없음 (M6). */
export function buildSummaryItems(changes: PeriodChanges | null): SummaryItem[] {
  return SERIES_META.map(({ key, subject }) => ({
    key,
    subject,
    change: toChangeDisplay(changes ? changes[CHANGE_FIELD[key]] : null),
  }));
}

function describeSeriesValue(row: ComparisonRow, key: SeriesKey) {
  switch (key) {
    case "price":
      return { valueText: formatUsd(row.price), index: row.priceIndex };
    case "rate":
      return { valueText: `${formatRate(row.rate)}원`, index: row.rateIndex };
    case "krw":
      return { valueText: `${formatKrw(row.krwPrice)}원`, index: row.krwIndex };
  }
}

function hasCarriedRate(row: ComparisonRow) {
  return row.rateDate !== row.date;
}

/** 차트 값 줄: 고른 날짜의 실제 값과 지수 (C2). */
export function buildReadout(row: ComparisonRow): Readout {
  const cells = SERIES_META.map(({ key, name }) => {
    const { valueText, index } = describeSeriesValue(row, key);
    return { key, name, valueText, indexText: `지수 ${formatIndex(index)}` };
  });
  const spokenCells = cells.map((cell) => `${cell.name} ${cell.valueText} ${cell.indexText}`);

  return {
    dateText: formatDateWithWeekday(row.date),
    cells,
    carryNote: hasCarriedRate(row) ? `환율은 ${row.rateDate} 값 (그날 환율 없음)` : null,
    announcement: [formatSpokenDate(row.date), ...spokenCells].join(", "),
  };
}

/** 날짜별 값 표 한 행. 단위는 열 머리에 있다. */
export function toTableRow(row: ComparisonRow): TableRow {
  return {
    date: row.date,
    price: formatUsd(row.price),
    rate: formatRate(row.rate),
    carryLabel: hasCarriedRate(row) ? `${formatMonthDay(row.rateDate)} 환율` : null,
    krwPrice: formatKrw(row.krwPrice),
  };
}
