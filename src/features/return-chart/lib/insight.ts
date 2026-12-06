import { INSIGHT_THRESHOLD } from "./constants";
import { formatPercent } from "./format";
import type { Insight, PeriodChanges } from "./types";

/**
 * 그래프 해석 (D13, 시안 4절). 세 변동률만으로 위에서부터 처음 맞는 규칙을 고른다.
 * NUM-1: 비교는 반올림 전 값으로 한다. 문구의 숫자만 formatPercent로 보인다.
 * 하나라도 값이 없으면 null (화면 "–", M6).
 */
export function classifyInsight(changes: PeriodChanges): Insight | null {
  const { priceReturn: s, fxReturn: r, krwReturn: k } = changes;
  if (s === null || r === null || k === null) return null;

  const sText = formatPercent(s);
  const rText = formatPercent(r);
  const kText = formatPercent(k);

  if (Math.abs(r) < INSIGHT_THRESHOLD) {
    return { rule: "1", label: "환율 영향 작음", reason: "환율 변동이 ±0.5% 안" };
  }
  if (Math.abs(s) < INSIGHT_THRESHOLD) {
    const reason = `달러 주가 ${sText}는 거의 그대로, 환율 ${rText}`;
    return k >= 0
      ? { rule: "2a", label: "원화 수익 대부분이 환율에서", reason }
      : { rule: "2b", label: "원화 손실 대부분이 환율에서", reason };
  }

  // 여기부터 |s|, |r| ≥ ε라 둘 다 0이 아니다.
  if (s > 0 && r > 0) {
    return r >= s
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
