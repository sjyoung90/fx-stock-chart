import { buildBreakdownDisplay } from "../breakdown-display";
import { buildExplanationInput } from "../explanation-input";
import {
  buildExplanationPrompt,
  buildPromptInput,
  EXPLANATION_INSTRUCTIONS,
} from "../explanation-prompt";

describe("buildExplanationPrompt", () => {
  it("고정 지침에 예측·추천·원인 추측·실제 정보와 마크다운 금지를 명시한다", () => {
    expect(EXPLANATION_INSTRUCTIONS).toContain("다음은 쓰지 않는다:");
    for (const rule of [
      "미래 주가·환율 예측",
      "매수·매도·환전 추천이나 권유",
      "뉴스·금리·경제 상황 같은 원인 추측",
      "실제 기업이나 실제 시세 정보",
      "그대로 옮긴다",
      "마크다운을 쓰지 않는다",
    ]) {
      expect(EXPLANATION_INSTRUCTIONS).toContain(rule);
    }
  });

  it("화면과 같은 분해 문자열을 고정 순서로 넣고 지침에 섞지 않는다", () => {
    const display = buildBreakdownDisplay({
      symbol: { code: "BRMF", name: "Brightmoor Foods" },
      period: "1m",
      changes: { priceReturn: -0.012979, fxReturn: -0.050128, krwReturn: -0.062456 },
    });
    const input = buildExplanationInput(display, { start: "2026-06-26", end: "2026-07-28" });
    if (!input) throw new Error("분해 표시 값이 없습니다.");

    const prompt = buildExplanationPrompt(input);

    expect(prompt.instructions).toBe(EXPLANATION_INSTRUCTIONS);
    expect(prompt.input).toBe(buildPromptInput(input));
    expect(prompt.input.split("\n")).toEqual([
      "<data>",
      "종목: Brightmoor Foods (BRMF), 가상 회사",
      "기간: 1개월 (2026-06-26 ~ 2026-07-28)",
      "주가 수익률(달러 기준): −1.30%",
      "환율 변동률(USD/KRW): −5.01%",
      "원화 수익률: −6.25%",
      "주가 몫: −1.30%p",
      "환율 몫: −5.01%p",
      "교차항(주가 수익률 × 환율 변동률): +0.07%p",
      "환율 영향(환율 몫 + 교차항 = 원화 수익률 − 주가 수익률): −4.95%p",
      `요약: ${display.summary.text}`,
      "</data>",
    ]);
    expect(prompt.instructions).not.toMatch(
      /BRMF|2026-06-26|−1\.30%|−5\.01%|−6\.25%|\+0\.07%p|−4\.95%p/,
    );
  });
});
