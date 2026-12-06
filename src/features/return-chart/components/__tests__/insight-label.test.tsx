import { act, render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import type { PeriodChanges, RateHistoryResult } from "@/features/return-chart/lib/types";
import { getSpokenText } from "@/test-utils/spoken-text";

import { InsightLabel } from "../insight-label";

const CHANGES: PeriodChanges = { priceReturn: 0.22, fxReturn: 0.0534, krwReturn: 0.2852 };
const RESOLVED: Promise<RateHistoryResult> = Promise.resolve({ status: "empty" });

function renderLabel(
  ratesPromise: Promise<RateHistoryResult>,
  changes: PeriodChanges | null = CHANGES,
) {
  // use()가 풀린 뒤까지 기다린다. act 밖에서 풀리면 React가 다시 그리지 않는다.
  return act(async () =>
    render(<InsightLabel id="insight" ratesPromise={ratesPromise} getChanges={() => changes} />),
  );
}

describe("InsightLabel", () => {
  it("이름표·라벨·근거가 한 문장으로 읽힌다 (D13)", async () => {
    const { container } = await renderLabel(RESOLVED);
    await screen.findByText(/환율이 수익을 키움/);

    expect(getSpokenText(container)).toBe(
      "그래프 해석: 환율이 수익을 키움. 원화 환산 +28.52%가 달러 주가 +22.00%보다 높음",
    );
  });

  it("환율을 받는 중이면 '그래프 해석: 불러오는 중'으로 읽힌다", async () => {
    const { container } = await renderLabel(new Promise(() => {}));

    expect(getSpokenText(container)).toBe("그래프 해석: 불러오는 중");
  });

  it("변동률이 없으면 이름표는 남기고 라벨 자리가 '값 없음'이다 (M6)", async () => {
    const { container } = await renderLabel(RESOLVED, null);
    await screen.findByText("값 없음");

    expect(getSpokenText(container)).toBe("그래프 해석: 값 없음");
  });

  it("세 값 중 하나라도 없으면 해석하지 않는다", async () => {
    const { container } = await renderLabel(RESOLVED, { ...CHANGES, fxReturn: null });
    await screen.findByText("값 없음");

    expect(getSpokenText(container)).toBe("그래프 해석: 값 없음");
  });

  it("접근성 위반이 없다", async () => {
    const { container } = await renderLabel(RESOLVED);
    await screen.findByText(/환율이 수익을 키움/);

    expect(await axe(container)).toHaveNoViolations();
  });
});
