import type { DateRange, Period, SeriesKey, SymbolCode } from "./types";

// E2: 고정 범위 하나. 기준일(M1)도 end다. 기간 창은 end에서 거꾸로 잡는다.
export const DATA_RANGE: DateRange = { start: "2025-07-28", end: "2026-07-28" };

export const DEFAULT_SYMBOL: SymbolCode = "HLVR"; // D11
export const DEFAULT_PERIOD: Period = "1y"; // PRD Q4

export const PERIOD_OPTIONS: readonly { period: Period; months: number; label: string }[] = [
  { period: "1m", months: 1, label: "1개월" },
  { period: "3m", months: 3, label: "3개월" },
  { period: "6m", months: 6, label: "6개월" },
  { period: "1y", months: 12, label: "1년" },
];

// 시안 3절 문구. 배열 순서가 문장·값 줄 순서이고, 차트는 이 순서로 그려 원화 환산이 맨 위에 온다(시안 2절).
export const SERIES_META: readonly {
  key: SeriesKey;
  name: string; // 값 줄
  subject: string; // 첫 문장 주어
  shortName: string; // 선 끝 이름표
}[] = [
  { key: "price", name: "달러 주가", subject: "달러 주가", shortName: "달러 주가" },
  { key: "rate", name: "USD/KRW 환율", subject: "환율", shortName: "환율" },
  { key: "krw", name: "원화 환산 주가", subject: "원화 환산 주가", shortName: "원화 환산" },
];

// D13 ε: 이보다 작은 변동률은 "거의 그대로"로 본다.
export const INSIGHT_THRESHOLD = 0.005;
