import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { listWeekdays } from "@/features/return-chart/lib/date";
import { buildBridgeSeries } from "@/features/return-chart/lib/synthetic-series";
import type { DateRange, SymbolPrices } from "@/features/return-chart/lib/types";

import { SAMPLE_SERIES_SPEC, SAMPLE_SYMBOLS, US_MARKET_HOLIDAYS } from "./sample-price-data";

/**
 * 주가 출처 계약 (API-6). 화면과 lib/는 출처를 모른다.
 * 지금은 샘플을 만들어 돌려준다. 실제 API로 바꿔도 같은 도메인 타입을 돌려준다.
 */
export async function getSymbolPrices(range: DateRange): Promise<SymbolPrices[]> {
  const tradingDays = listWeekdays(DATA_RANGE, US_MARKET_HOLIDAYS);

  return SAMPLE_SYMBOLS.map((symbol) => {
    const { anchors, volatility, seed } = SAMPLE_SERIES_SPEC[symbol.code];
    const points = buildBridgeSeries(tradingDays, anchors, { volatility, seed });
    return {
      symbol,
      points: points.filter((point) => point.date >= range.start && point.date <= range.end),
    };
  });
}
