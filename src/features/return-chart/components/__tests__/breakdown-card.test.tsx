import { act, render, screen, within } from "@testing-library/react";
import { axe } from "jest-axe";

import { buildBreakdownDisplay } from "@/features/return-chart/lib/breakdown-display";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";
import { getSpokenText } from "@/test-utils/spoken-text";

import { BreakdownCard } from "../breakdown-card";

const SYMBOL = { code: "HLVR", name: "Halvorsen Robotics" } as const;
const WINDOW = { start: "2025-07-28", end: "2026-07-28" };
const CHANGES = { priceReturn: 0.22, fxReturn: 0.053412, krwReturn: 0.285163 };
const DISPLAY = buildBreakdownDisplay({ symbol: SYMBOL, period: "1y", changes: CHANGES });
const MISSING = buildBreakdownDisplay({ symbol: SYMBOL, period: "1y", changes: null });

function renderCard(ratesPromise: Promise<RateHistoryResult>, display = DISPLAY) {
  return act(async () =>
    render(
      <BreakdownCard
        summaryId="summary"
        period="1y"
        windowRange={WINDOW}
        ratesPromise={ratesPromise}
        getBreakdown={(result) => (result.status === "success" ? display : MISSING)}
      />,
    ),
  );
}

const READY = Promise.resolve<RateHistoryResult>({
  status: "success",
  points: [{ date: WINDOW.start, rate: 1400 }],
});

function getSummary() {
  const card = screen.getByRole("region", { name: "원화 수익률 분해" });
  const summary = within(card).getByText("Halvorsen Robotics(HLVR)").closest("p");
  if (!summary) throw new Error("카드 요약 문단이 없습니다.");
  return summary;
}

describe("BreakdownCard", () => {
  it("정상 값을 받으면 요약과 네 몫을 표시 모델대로 읽는다", async () => {
    await renderCard(READY);

    const card = screen.getByRole("region", { name: "원화 수익률 분해" });
    const summary = getSummary();
    expect(summary).toHaveAttribute("id", "summary");
    expect(getSpokenText(summary)).toBe(DISPLAY.summary.text);
    expect(within(summary).getAllByText("▲")).toHaveLength(2);
    expect(within(summary).getByText("Halvorsen Robotics(HLVR)")).toHaveAttribute(
      "translate",
      "no",
    );
    const list = within(card).getByRole("list", { name: "원화 수익률 구성" });
    expect(within(list).getAllByRole("listitem").map(getSpokenText)).toEqual([
      "주가 몫 주가 수익률 +22.00% +22.00%p",
      "환율 몫 환율 변동률 +5.34% +5.34%p",
      "교차항 주가 × 환율 +1.18%p",
      "합 = 원화 수익률 원화 환산 주가의 변동률 +28.52%",
    ]);
    expect(card.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(3);
    expect(screen.getByText("30%p").closest('[aria-hidden="true"]')).toBeInTheDocument();
    within(card)
      .getAllByText("▲")
      .forEach((arrow) => expect(arrow).toHaveAttribute("aria-hidden", "true"));
  });

  it.each([
    [0.02, 0.012, "+1.20%", "−0.80%p", "상승 폭"],
    [-0.02, -0.012, "+0.80%p", "−1.20%", "하락 폭"],
  ])(
    "주가 %p·원화 %p이면 요약에서 반대 방향의 두 값을 표시한다",
    async (priceReturn, krwReturn, rise, fall, effect) => {
      const fxReturn = (1 + krwReturn) / (1 + priceReturn) - 1;
      const display = buildBreakdownDisplay({
        symbol: SYMBOL,
        period: "1y",
        changes: { priceReturn, fxReturn, krwReturn },
      });

      await renderCard(READY, display);

      const summary = getSummary();
      expect(within(summary).getByText(rise)).toContainElement(within(summary).getByText("▲"));
      expect(within(summary).getByText(fall)).toContainElement(within(summary).getByText("▼"));
      expect(getSpokenText(summary)).toBe(display.summary.text);
      expect(getSpokenText(summary)).toContain(`${effect}을 줄였습니다.`);
    },
  );

  it("환율을 기다리면 기간과 주석을 유지하고 카드 안에 로딩 상태를 표시한다", async () => {
    await renderCard(new Promise(() => {}));

    const card = screen.getByRole("region", { name: "원화 수익률 분해" });
    expect(within(card).getByText("1년 (2025-07-28 ~ 2026-07-28)")).toBeInTheDocument();
    expect(within(card).getByText(/각 줄은 반올림해 표시/)).toBeInTheDocument();
    const status = within(card).getByRole("status");
    expect(status).toHaveTextContent("환율을 불러오는 중…");
    expect(status.closest('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("환율이 없으면 값 없음을 읽고 키나 차트 눈금은 표시하지 않는다", async () => {
    await renderCard(Promise.resolve({ status: "error", reason: "network" }));

    const card = screen.getByRole("region", { name: "원화 수익률 분해" });
    expect(card).toHaveTextContent(MISSING.summary.text);
    expect(within(card).getAllByText("값 없음")).toHaveLength(6);
    expect(within(card).getAllByRole("listitem")).toHaveLength(4);
    expect(within(card).queryByText("30%p")).not.toBeInTheDocument();
    expect(card.querySelector("svg")).not.toBeInTheDocument();
  });

  it("정상 값을 그리면 접근성 위반이 없다", async () => {
    const { container } = await renderCard(READY);

    expect(await axe(container)).toHaveNoViolations();
  });
});
