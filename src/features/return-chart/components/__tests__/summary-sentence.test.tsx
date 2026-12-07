import { act, render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import type { PeriodChanges, RateHistoryResult } from "@/features/return-chart/lib/types";
import { getSpokenText } from "@/test-utils/spoken-text";

import { SummarySentence } from "../summary-sentence";

const CHANGES: PeriodChanges = { priceReturn: 0.22, fxReturn: 0.0534, krwReturn: 0.2852 };
const WINDOW = { start: "2025-07-28", end: "2026-07-28" };

function renderSentence(
  ratesPromise: Promise<RateHistoryResult>,
  changes: PeriodChanges | null = CHANGES,
) {
  // use()가 풀린 뒤까지 기다린다. act 밖에서 풀리면 React가 다시 그리지 않는다.
  return act(async () =>
    render(
      <SummarySentence
        id="summary"
        period="1y"
        windowRange={WINDOW}
        ratesPromise={ratesPromise}
        getChanges={() => changes}
      />,
    ),
  );
}

describe("SummarySentence", () => {
  it("기간·날짜와 세 변동률을 시안 6절 문장 그대로 읽힌다 (C6)", async () => {
    const { container } = await renderSentence(Promise.resolve({ status: "empty" }));
    await screen.findByText("+28.52%");

    expect(getSpokenText(container)).toBe(
      "1년간 (2025-07-28 ~ 2026-07-28) 달러 주가는 +22.00%, 환율은 +5.34%, 원화 환산 주가는 +28.52% 움직였습니다.",
    );
  });

  it("범례 키와 ▲는 장식이라 스크린리더에서 숨긴다 (UI-5)", async () => {
    const { container } = await renderSentence(Promise.resolve({ status: "empty" }));
    await screen.findByText("+28.52%");

    expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(3);
    screen
      .getAllByText("▲")
      .forEach((arrow) => expect(arrow).toHaveAttribute("aria-hidden", "true"));
  });

  it("환율을 받는 중이면 숫자 자리 세 곳이 '불러오는 중'으로 읽힌다", async () => {
    const { container } = await renderSentence(new Promise(() => {}));

    expect(getSpokenText(container)).toBe(
      "1년간 (2025-07-28 ~ 2026-07-28) 달러 주가는 불러오는 중, 환율은 불러오는 중, 원화 환산 주가는 불러오는 중 움직였습니다.",
    );
  });

  it("변동률이 없으면(실패·데이터 없음) 세 곳 모두 '값 없음'으로 읽힌다 (M6)", async () => {
    const { container } = await renderSentence(Promise.resolve({ status: "empty" }), null);

    expect(await screen.findAllByText("값 없음")).toHaveLength(3);
    expect(getSpokenText(container)).toContain("달러 주가는 값 없음, 환율은 값 없음");
  });

  it("접근성 위반이 없다", async () => {
    const { container } = await renderSentence(Promise.resolve({ status: "empty" }));
    await screen.findByText("+28.52%");

    expect(await axe(container)).toHaveNoViolations();
  });
});
