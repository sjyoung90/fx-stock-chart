import type { DateRange, Period, SeriesKey, SymbolCode } from "./types";

// E2: 고정 범위 하나. 기준일(M1)도 end다. 기간 창은 end에서 거꾸로 잡는다.
export const DATA_RANGE: DateRange = { start: "2025-07-28", end: "2026-07-28" };

export const DEFAULT_SYMBOL: SymbolCode = "HLVR"; // D11
export const DEFAULT_PERIOD: Period = "1y"; // PRD Q4

// 기간마다 개월 수·라벨. Record라 Period를 더하고 여기에 빠뜨리면 타입 오류가 난다.
export const PERIOD_DETAILS: Readonly<Record<Period, { months: number; label: string }>> = {
  "1m": { months: 1, label: "1개월" },
  "3m": { months: 3, label: "3개월" },
  "6m": { months: 6, label: "6개월" },
  "1y": { months: 12, label: "1년" },
};

// M4: 기간 칩 순서
const PERIOD_ORDER: readonly Period[] = ["1m", "3m", "6m", "1y"];

export const PERIOD_OPTIONS: readonly { period: Period; months: number; label: string }[] =
  PERIOD_ORDER.map((period) => ({ period, ...PERIOD_DETAILS[period] }));

// 시안 3절 문구. 배열 순서가 문장·값 줄 순서이고, 차트는 이 순서로 그려 원화 환산이 맨 위에 온다(시안 2절).
export const SERIES_META: readonly {
  key: SeriesKey;
  name: string; // 값 줄
  subject: string; // 첫 문장 주어 + 조사. 조사는 주어 받침에 따라 정해져 주어와 함께 둔다
  shortName: string; // 선 끝 이름표
}[] = [
  { key: "price", name: "달러 주가", subject: "달러 주가는", shortName: "달러 주가" },
  { key: "rate", name: "USD/KRW 환율", subject: "환율은", shortName: "환율" },
  { key: "krw", name: "원화 환산 주가", subject: "원화 환산 주가는", shortName: "원화 환산" },
];

// D13 ε: 이보다 작은 변동률은 "거의 그대로"로 본다.
export const INSIGHT_THRESHOLD = 0.005;
