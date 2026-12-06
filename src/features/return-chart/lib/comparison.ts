import { alignRates } from "./align-rates";
import { selectWindow } from "./period-window";
import type {
  AlignedRate,
  ComparisonState,
  ComparisonView,
  DateRange,
  PricePoint,
  RateHistoryResult,
  RatePoint,
} from "./types";

/** 기간 변동률(비율). NUM-1: 반올림하지 않는다. NUM-4: 시작 값이 0이거나 유한수가 아니면 null. */
export function calculateReturn(start: number, end: number): number | null {
  if (start === 0 || !Number.isFinite(start)) return null;
  return end / start - 1;
}

function isPositiveFinite(value: number) {
  return Number.isFinite(value) && value > 0;
}

function toIndex(value: number, start: number) {
  return (value / start) * 100;
}

/**
 * 기간 창의 날짜별 비교 행과 기간 변동률. 창이 없거나, 창 첫 거래일에 맞출 환율이 없거나,
 * 창 첫 주가·환율이 유한 양수가 아니면 null.
 * NUM-3: 원화 환산(price × rate)은 이 함수에서만 한다.
 */
export function buildComparison(
  prices: PricePoint[],
  rates: RatePoint[],
  range: DateRange,
): ComparisonView | null {
  const window = selectWindow(prices, range);
  if (!window) return null;

  const aligned = alignRates(
    window.map((point) => point.date),
    rates,
  );
  // 환율은 앞으로만 이어지므로 첫 거래일에 환율이 있으면 나머지 날도 모두 있다.
  if (!aligned.every((item): item is AlignedRate => item !== null)) return null;

  const first = { price: window[0].price, rate: aligned[0].rate };
  // NUM-4: 첫 값은 모든 지수의 분모다. 유한 양수가 아니면 Infinity·NaN 행 대신 그릴 수 없는 창(→ empty)으로 본다.
  if (!isPositiveFinite(first.price) || !isPositiveFinite(first.rate)) return null;
  const firstKrwPrice = first.price * first.rate;
  const rows = window.map(({ date, price }, i) => {
    const { rate, rateDate } = aligned[i];
    const krwPrice = price * rate;
    return {
      date,
      price,
      rate,
      rateDate,
      krwPrice,
      priceIndex: toIndex(price, first.price),
      rateIndex: toIndex(rate, first.rate),
      krwIndex: toIndex(krwPrice, firstKrwPrice),
    };
  });

  const last = rows[rows.length - 1];
  return {
    window: { start: rows[0].date, end: last.date },
    rows,
    changes: {
      priceReturn: calculateReturn(first.price, last.price),
      fxReturn: calculateReturn(first.rate, last.rate),
      krwReturn: calculateReturn(firstKrwPrice, last.krwPrice),
    },
  };
}

/** 환율 요청 결과와 기간 범위로 화면 상태를 정한다 (E5). */
export function deriveComparisonState(
  result: RateHistoryResult,
  prices: PricePoint[],
  range: DateRange,
): ComparisonState {
  if (result.status !== "success") return { status: result.status };
  const view = buildComparison(prices, result.points, range);
  return view ? { status: "success", view } : { status: "empty" };
}
