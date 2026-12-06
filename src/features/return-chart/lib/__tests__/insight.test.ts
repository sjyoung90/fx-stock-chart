import { INSIGHT_THRESHOLD } from "../constants";
import { classifyInsight } from "../insight";

const MINUS = "−";

function changes(priceReturn: number, fxReturn: number, krwReturn: number) {
  return { priceReturn, fxReturn, krwReturn };
}

describe("classifyInsight", () => {
  // 시안 4절 규칙 표: 10갈래 각각의 라벨과 근거 문구
  it.each([
    ["1", changes(0.1, 0.004, 0.104), "환율 영향 작음", "환율 변동이 ±0.5% 안"],
    [
      "2a",
      changes(0.001, 0.05, 0.051),
      "원화 수익 대부분이 환율에서",
      "달러 주가 +0.10%는 거의 그대로, 환율 +5.00%",
    ],
    [
      "2b",
      changes(-0.004, -0.0501, -0.0539),
      "원화 손실 대부분이 환율에서",
      `달러 주가 ${MINUS}0.40%는 거의 그대로, 환율 ${MINUS}5.01%`,
    ],
    [
      "3a",
      changes(0.008, 0.0534, 0.0618),
      "원화 수익 대부분이 환율에서",
      "환율 +5.34%가 달러 주가 +0.80%보다 크게 움직임",
    ],
    [
      "3b",
      changes(0.22, 0.0534, 0.2852),
      "환율이 수익을 키움",
      "원화 환산 +28.52%가 달러 주가 +22.00%보다 높음",
    ],
    [
      "4a",
      changes(0.052, -0.0118, 0.0396),
      "환율이 수익을 깎음",
      "원화 환산 +3.96%가 달러 주가 +5.20%보다 낮음",
    ],
    [
      "4b",
      changes(0.018, -0.0501, -0.033),
      "환율이 수익을 손실로 바꿈",
      `달러 주가는 +1.80%, 원화 환산은 ${MINUS}3.30%`,
    ],
    [
      "5a",
      changes(-0.12, 0.0534, -0.073),
      "환율이 손실을 줄임",
      `원화 환산 ${MINUS}7.30%가 달러 주가 ${MINUS}12.00%보다 덜 내림`,
    ],
    [
      "5b",
      changes(-0.006, 0.0214, 0.0153),
      "환율이 손실을 수익으로 바꿈",
      `달러 주가는 ${MINUS}0.60%, 원화 환산은 +1.53%`,
    ],
    [
      "6",
      changes(-0.013, -0.0501, -0.0625),
      "환율이 손실을 키움",
      `원화 환산 ${MINUS}6.25%가 달러 주가 ${MINUS}1.30%보다 더 내림`,
    ],
  ])("규칙 %s의 라벨과 근거 문구를 돌려준다", (rule, input, label, reason) => {
    expect(classifyInsight(input)).toEqual({ rule, label, reason });
  });

  describe("경계", () => {
    it("환율 변동이 −ε보다 크고 0보다 작아도 규칙 1이다", () => {
      expect(classifyInsight(changes(-0.2, -0.0049, -0.204))?.rule).toBe("1");
    });

    it("환율 변동의 크기가 ε와 같으면 규칙 1이 아니다 (|r| < ε)", () => {
      expect(classifyInsight(changes(0.1, INSIGHT_THRESHOLD, 0.1055))?.rule).toBe("3b");
      expect(classifyInsight(changes(0.1, -INSIGHT_THRESHOLD, 0.0945))?.rule).toBe("4a");
    });

    it("주가 변동의 크기가 ε와 같으면 규칙 2가 아니다 (|s| < ε)", () => {
      expect(classifyInsight(changes(INSIGHT_THRESHOLD, 0.05, 0.055))?.rule).toBe("3a");
      expect(classifyInsight(changes(-INSIGHT_THRESHOLD, 0.05, 0.045))?.rule).toBe("5b");
    });

    it("주가와 환율이 거의 그대로면 규칙 1이 먼저다", () => {
      expect(classifyInsight(changes(0.001, 0.001, 0.002))?.rule).toBe("1");
    });

    it("주가가 거의 그대로이고 원화 환산이 0이면 2a다 (k ≥ 0)", () => {
      expect(classifyInsight(changes(0.001, 0.05, 0))?.rule).toBe("2a");
    });

    it("둘 다 오르고 환율과 주가 변동이 같으면 3b다 (3a는 r > s)", () => {
      expect(classifyInsight(changes(0.05, 0.05, 0.1025))?.rule).toBe("3b");
    });

    it("주가는 오르고 환율은 내려 원화 환산이 0이면 4b다 (k > 0일 때만 4a)", () => {
      expect(classifyInsight(changes(0.05, -0.05, 0))?.rule).toBe("4b");
    });

    it("주가는 내리고 환율은 올라 원화 환산이 0이면 5b다 (k < 0일 때만 5a)", () => {
      expect(classifyInsight(changes(-0.05, 0.05, 0))?.rule).toBe("5b");
    });
  });

  // PR 2 리뷰 ❓2 (개발자 결정 2026-12-06): 모든 판정은 화면 표시값(formatPercent와 같은 반올림) 기준이다.
  describe("화면 표시값 기준 판정", () => {
    it("환율이 +0.50%로 보이면 계산값이 ε보다 조금 작아도 규칙 1이 아니다", () => {
      const r = 1407 / 1400 - 1; // 0.004999…

      expect(classifyInsight(changes(0.1, r, 0.1055))?.rule).toBe("3b");
    });

    it("환율이 +0.49%로 보이면 규칙 1이다", () => {
      expect(classifyInsight(changes(0.1, 0.0049, 0.1054))?.rule).toBe("1");
    });

    it("주가가 −0.50%로 보이면 규칙 2가 아니다", () => {
      expect(classifyInsight(changes(-0.004996, 0.05, 0.045))?.rule).toBe("5b");
    });

    it("환율과 주가가 같은 숫자로 보이면 r = s로 보고 3b다", () => {
      expect(classifyInsight(changes(0.05001, 0.04999, 0.1025))?.rule).toBe("3b");
    });

    it("환율이 주가보다 0.01%p라도 크게 보이면 3a다", () => {
      expect(classifyInsight(changes(0.05, 0.0501, 0.1035))?.rule).toBe("3a");
    });

    it("원화 환산이 0.00%로 보이면 계산값이 음수여도 0으로 본다 (2a·5b)", () => {
      expect(classifyInsight(changes(0.001, -0.05, -0.00004))?.rule).toBe("2a");
      expect(classifyInsight(changes(-0.05, 0.05, -0.00004))?.rule).toBe("5b");
    });

    it("원화 환산이 0.00%로 보이면 계산값이 양수여도 0으로 본다 (4b)", () => {
      expect(classifyInsight(changes(0.05, -0.05, 0.00004))?.rule).toBe("4b");
    });
  });

  it.each([
    ["주가", { priceReturn: null, fxReturn: 0.05, krwReturn: 0.05 }],
    ["환율", { priceReturn: 0.05, fxReturn: null, krwReturn: 0.05 }],
    ["원화 환산", { priceReturn: 0.05, fxReturn: 0.05, krwReturn: null }],
  ])("%s 변동률이 없으면 null을 돌려준다 (M6)", (_, input) => {
    expect(classifyInsight(input)).toBeNull();
  });
});
