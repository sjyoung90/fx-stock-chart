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

export type ComparisonRow = {
  date: IsoDate;
  price: number;
  rate: number;
  rateDate: IsoDate; // date와 다르면 이전 날짜 환율을 쓴 것 (값 줄 주석, 표 "12-24 환율")
  krwPrice: number;
  priceIndex: number; // 시작 거래일 = 100
  rateIndex: number;
  krwIndex: number;
};

export type PeriodChanges = {
  priceReturn: number | null; // 비율(0.05). NUM-4: 분모가 0·없음이면 null
  fxReturn: number | null;
  krwReturn: number | null;
};

export type ComparisonView = {
  window: DateRange; // 실제 시작 거래일(E3) ~ 끝 거래일
  rows: ComparisonRow[]; // 1행 이상
  changes: PeriodChanges;
};

export type ComparisonState =
  | { status: "success"; view: ComparisonView }
  | { status: "empty" } // 200 [] 또는 창 첫 거래일에 맞출 환율 없음 (E5)
  | { status: "error" };

export type Direction = "up" | "down" | "flat";
export type ChangeDisplay = { text: string; direction: Direction; isMissing: boolean }; // RC-8

export type ReturnBreakdown = {
  priceReturn: number;
  fxReturn: number;
  crossTerm: number;
  krwReturn: number;
  fxImpact: number;
};

export type BreakdownRowKey = "price" | "rate" | "cross" | "total";
export type BreakdownRow = {
  key: BreakdownRowKey;
  name: string;
  detailLabel: string;
  detailValue: ChangeDisplay | null;
  value: ChangeDisplay;
};

export type KrwClause = "up" | "down" | "flat";
export type FxClause = "added" | "deducted" | "reducedGain" | "reducedLoss" | "neutral";
export type BreakdownSummary =
  | {
      status: "ready";
      krw: ChangeDisplay;
      krwClause: KrwClause;
      fxImpact: ChangeDisplay;
      fxClause: FxClause;
      text: string;
    }
  | { status: "missing"; text: string };

export type AxisTick = { value: number; label: string; positionPct: number };
export type BreakdownBar = { key: BreakdownRowKey; startPct: number; widthPct: number };
export type BreakdownChart = { ticks: AxisTick[]; zeroPct: number; bars: BreakdownBar[] };
export type BreakdownDisplay = {
  symbol: StockSymbol;
  periodLabel: string;
  summary: BreakdownSummary;
  rows: BreakdownRow[];
  chart: BreakdownChart | null;
};

// ADR-0006: 서버와 클라이언트가 공유하는 요청·이벤트 계약.
export type LlmMode = "mock" | "openai";
export type MockScenario = "normal" | "slow-start" | "mid-error" | "truncated";
export type ExplanationRequest = { symbol: SymbolCode; period: Period };

export type ExplanationErrorCode =
  | "invalid_request"
  | "no_data"
  | "rates_unavailable"
  | "upstream_error"
  | "rate_limited"
  | "auth"
  | "timeout"
  | "incomplete"
  | "internal"
  | "network"
  | "stream_interrupted";

export type ExplanationEvent =
  | { type: "delta"; text: string }
  | { type: "done"; isMock: boolean; isTruncated: boolean }
  | { type: "error"; code: ExplanationErrorCode; message: string; isRetryable: boolean };

export type ExplanationInput = {
  symbolName: string;
  symbolCode: SymbolCode;
  periodLabel: string;
  window: DateRange;
  priceReturn: string;
  fxReturn: string;
  krwReturn: string;
  pricePart: string;
  fxPart: string;
  crossTerm: string;
  fxImpact: string;
  summary: string;
};
export type ExplanationPrompt = { instructions: string; input: string };

export type ExplanationPhase =
  "idle" | "loading" | "streaming" | "completed" | "error" | "cancelled";
export type ExplanationState = {
  phase: ExplanationPhase;
  text: string;
  mode: LlmMode | null;
  isTruncated: boolean;
  errorCode: ExplanationErrorCode | null;
};
export type ExplanationAction =
  | { type: "start" }
  | { type: "open"; mode: LlmMode | null }
  | { type: "delta"; text: string }
  | { type: "done"; isMock: boolean; isTruncated: boolean }
  | { type: "fail"; code: ExplanationErrorCode }
  | { type: "cancel" };

export type InsightRule = "1" | "2a" | "2b" | "3a" | "3b" | "4a" | "4b" | "5a" | "5b" | "6";
export type Insight = { rule: InsightRule; label: string; reason: string };
