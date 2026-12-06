/** YYYY-MM-DD. Date 객체로 바꾸지 않는다 (DATE-1). */
export type IsoDate = string;

export type SymbolCode = "HLVR" | "BRMF" | "CRVN"; // D11
export type Period = "1m" | "3m" | "6m" | "1y";
export type SeriesKey = "price" | "rate" | "krw";

export type DateRange = { start: IsoDate; end: IsoDate };

export type StockSymbol = { code: SymbolCode; name: string };
export type PricePoint = { date: IsoDate; price: number };
export type RatePoint = { date: IsoDate; rate: number };
export type SymbolPrices = { symbol: StockSymbol; points: PricePoint[] };

export type RateFailureReason = "network" | "http" | "format";
export type RateHistoryResult =
  | { status: "success"; points: RatePoint[] } // points는 1개 이상, 날짜 오름차순
  | { status: "empty" } // 200 + [] (E5)
  | { status: "error"; reason: RateFailureReason }; // E5

export type PriceAnchor = { date: IsoDate; price: number };

export type AlignedRate = { rate: number; rateDate: IsoDate };
