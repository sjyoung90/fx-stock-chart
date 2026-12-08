import type {
  IsoDate,
  PriceAnchor,
  StockSymbol,
  SymbolCode,
} from "@/features/return-chart/lib/types";

// PRD 6장·API-7: 실제 종목이 아닌 가상 회사다. 화면에는 "샘플 데이터 · 실제 시세 아님"을 항상 둔다.
export const SAMPLE_SYMBOLS: readonly StockSymbol[] = [
  { code: "HLVR", name: "Halvorsen Robotics" },
  { code: "BRMF", name: "Brightmoor Foods" },
  { code: "CRVN", name: "Corvane Logistics" },
];

// 앵커는 시안 스크립트 값 그대로다. 기간 시작 거래일(1M 2026-06-26, 3M 04-28, 6M 01-28, 1Y 2025-07-28)과
// 끝 2026-07-28 값이 달러 주가 변동률을 정하고(design 9-4), 나머지 앵커는 경로 모양용이다.
export const SAMPLE_SERIES_SPEC: Record<
  SymbolCode,
  { anchors: PriceAnchor[]; volatility: number; seed: number }
> = {
  // 1Y 3b 꾸준한 상승
  HLVR: {
    anchors: [
      { date: "2025-07-28", price: 150 },
      { date: "2026-01-28", price: 165.61 },
      { date: "2026-04-28", price: 173.95 },
      { date: "2026-06-26", price: 179.76 },
      { date: "2026-07-28", price: 183 },
    ],
    volatility: 0.008,
    // 1년 경로가 시작가·고점 대비 4% 넘게 내려가지 않는 시드 (PR 1 리뷰 ❓2, 첫 화면이 "꾸준한 상승").
    // 시작가 아래로 내려가지 않고, 고점 대비 최대 낙폭 −3.40%. 앵커가 그대로라 design 9-4 결과는 같다.
    seed: 1677,
  },
  // 1Y 5a 손실 일부 방어
  BRMF: {
    anchors: [
      { date: "2025-07-28", price: 210 },
      { date: "2025-11-03", price: 222 },
      { date: "2026-01-28", price: 199.57 },
      { date: "2026-04-28", price: 191.7 },
      { date: "2026-06-26", price: 187.23 },
      { date: "2026-07-28", price: 184.8 },
    ],
    volatility: 0.011,
    seed: 23,
  },
  // 1Y 3a 원화 수익 대부분이 환율
  CRVN: {
    anchors: [
      { date: "2025-07-28", price: 95 },
      { date: "2025-10-15", price: 98 },
      { date: "2026-01-28", price: 96.34 },
      { date: "2026-03-10", price: 93.2 },
      { date: "2026-04-28", price: 94.91 },
      { date: "2026-06-26", price: 96.14 },
      { date: "2026-07-28", price: 95.76 },
    ],
    volatility: 0.007,
    seed: 37,
  },
};

// 거래일 달력은 샘플 출처만 필요하다. 실제 API로 바꾸면 응답 날짜가 곧 거래일이다 (API-6).
// 2026-04-03 Good Friday, 2026-07-03 독립기념일 대체 휴장.
export const US_MARKET_HOLIDAYS: ReadonlySet<IsoDate> = new Set([
  "2025-09-01",
  "2025-11-27",
  "2025-12-25",
  "2026-01-01",
  "2026-01-19",
  "2026-02-16",
  "2026-04-03",
  "2026-05-25",
  "2026-06-19",
  "2026-07-03",
]);
