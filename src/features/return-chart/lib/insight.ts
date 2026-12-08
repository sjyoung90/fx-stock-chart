import { INSIGHT_THRESHOLD } from "./constants";
import { formatPercent, toDisplayedHundredths } from "./format";
import type { Insight, PeriodChanges } from "./types";

// 0.5% → 50 (0.01% 단위)
const THRESHOLD = toDisplayedHundredths(INSIGHT_THRESHOLD);

/**
 * 그래프 해석 (D13, 시안 4절). 세 변동률만으로 위에서부터 처음 맞는 규칙을 고른다.
 * 모든 판정은 화면에 보이는 값(formatPercent와 같은 반올림)으로 한다. 원값으로 비교하면
 * "+0.50%"가 규칙 1("±0.5% 안")로 가거나 같은 숫자 둘을 "더 크게 움직임"이라고 하는 모순이 생긴다
 * (PR 2 리뷰 ❓2, design 12장). 하나라도 값이 없으면 null (화면 "–", M6).
 */
export function classifyInsight(changes: PeriodChanges): Insight | null {
  const { priceReturn, fxReturn, krwReturn } = changes;
  if (priceReturn === null || fxReturn === null || krwReturn === null) return null;

  const s = toDisplayedHundredths(priceReturn);
  const r = toDisplayedHundredths(fxReturn);
  const k = toDisplayedHundredths(krwReturn);
  const sText = formatPercent(priceReturn);
  const rText = formatPercent(fxReturn);
  const kText = formatPercent(krwReturn);

  if (Math.abs(r) < THRESHOLD) {
    return { rule: "1", label: "환율 영향 작음", reason: "환율 변동이 ±0.5% 안" };
  }
  if (Math.abs(s) < THRESHOLD) {
    const reason = `달러 주가 ${sText}는 거의 그대로, 환율 ${rText}`;
    return k >= 0
      ? { rule: "2a", label: "원화 수익 대부분이 환율에서", reason }
      : { rule: "2b", label: "원화 손실 대부분이 환율에서", reason };
  }

  // 여기부터 |s|, |r| ≥ ε(표시값)라 둘 다 0이 아니다.
  if (s > 0 && r > 0) {
    // r = s는 환율이 "더 크게" 움직인 것이 아니라 3b다 (PR 2 리뷰 ❓2)
    return r > s
      ? {
          rule: "3a",
          label: "원화 수익 대부분이 환율에서",
          reason: `환율 ${rText}가 달러 주가 ${sText}보다 크게 움직임`,
        }
      : {
          rule: "3b",
          label: "환율이 수익을 키움",
          reason: `원화 환산 ${kText}가 달러 주가 ${sText}보다 높음`,
        };
  }
  if (s > 0) {
    return k > 0
      ? {
          rule: "4a",
          label: "환율이 수익을 깎음",
          reason: `원화 환산 ${kText}가 달러 주가 ${sText}보다 낮음`,
        }
      : {
          rule: "4b",
          label: "환율이 수익을 손실로 바꿈",
          reason: `달러 주가는 ${sText}, 원화 환산은 ${kText}`,
        };
  }
  if (r > 0) {
    return k < 0
      ? {
          rule: "5a",
          label: "환율이 손실을 줄임",
          reason: `원화 환산 ${kText}가 달러 주가 ${sText}보다 덜 내림`,
        }
      : {
          rule: "5b",
          label: "환율이 손실을 수익으로 바꿈",
          reason: `달러 주가는 ${sText}, 원화 환산은 ${kText}`,
        };
  }
  return {
    rule: "6",
    label: "환율이 손실을 키움",
    reason: `원화 환산 ${kText}가 달러 주가 ${sText}보다 더 내림`,
  };
}
