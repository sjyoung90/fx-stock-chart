import type { IsoDate, PriceAnchor, PricePoint } from "./types";

// PRD 6장 "매번 같은 값": Math.exp·log·cos는 정밀도가 엔진에 맡겨져(implementation-approximated)
// 마지막 자리가 달라질 수 있다. 그래서 정수 비트 연산과 사칙연산만 쓴다.

/** mulberry32. 반환값은 [0, 1) */
export function createSeededRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 균등 난수 12개의 합 − 6: 평균 0, 분산 1인 근사 정규 난수 (어림 중심극한)
function drawStep(random: () => number) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += random();
  return sum - 6;
}

function roundToCents(value: number) {
  return Math.round(value * 100) / 100;
}

function findAnchorIndexes(dates: IsoDate[], anchors: PriceAnchor[]) {
  if (anchors.length < 2) throw new Error("앵커는 2개 이상이어야 한다");
  const indexes = anchors.map((anchor) => dates.indexOf(anchor.date));
  if (indexes.some((index) => index < 0)) throw new Error("앵커 날짜가 날짜 목록에 없다");
  if (indexes.some((index, i) => i > 0 && index <= indexes[i - 1])) {
    throw new Error("앵커 날짜는 오름차순이고 중복이 없어야 한다");
  }
  if (indexes[0] !== 0 || indexes[indexes.length - 1] !== dates.length - 1) {
    throw new Error("첫·끝 앵커는 날짜 목록의 첫·끝 날짜여야 한다");
  }
  return indexes;
}

/**
 * 앵커 사이를 "선형 보간 + 양 끝이 0인 무작위 걸음"(브라운 다리)으로 잇는다.
 * 앵커 날짜 값은 앵커 값 그대로라 기간 시작·끝 변동률은 앵커가 정한다.
 */
export function buildBridgeSeries(
  dates: IsoDate[],
  anchors: PriceAnchor[],
  options: { volatility: number; seed: number },
): PricePoint[] {
  const anchorIndexes = findAnchorIndexes(dates, anchors);
  const random = createSeededRandom(options.seed);
  const prices: number[] = [anchors[0].price];

  for (let a = 0; a < anchors.length - 1; a++) {
    const startIndex = anchorIndexes[a];
    const length = anchorIndexes[a + 1] - startIndex;
    const startPrice = anchors[a].price;
    const endPrice = anchors[a + 1].price;
    const stepSize = options.volatility * startPrice;

    const walk = [0];
    for (let k = 1; k <= length; k++) walk.push(walk[k - 1] + drawStep(random) * stepSize);

    for (let k = 1; k < length; k++) {
      const progress = k / length;
      const linear = startPrice + (endPrice - startPrice) * progress;
      prices.push(roundToCents(linear + walk[k] - progress * walk[length]));
    }
    prices.push(endPrice);
  }

  return dates.map((date, i) => ({ date, price: prices[i] }));
}
