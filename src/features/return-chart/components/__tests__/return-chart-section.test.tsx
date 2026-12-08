import { act, render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import { getRateHistory } from "@/features/return-chart/api/get-rate-history";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";
import { stubElementSize, stubMediaQuery } from "@/test-utils/layout-stubs";

import { ReturnChartSection } from "../return-chart-section";

// TEST-7: 서버 전용 캐시 함수(next/cache)를 api 모듈 단위로 모킹한다.
jest.mock("@/features/return-chart/api/get-rate-history", () => ({ getRateHistory: jest.fn() }));

const getRateHistoryMock = jest.mocked(getRateHistory);

// 정상 칸은 차트를 그린다. jsdom에 없는 폭 측정·미디어 쿼리를 PC 배치로 대신한다.
const restoreLayout: (() => void)[] = [];
beforeEach(() => {
  restoreLayout.push(stubElementSize(800, 300), stubMediaQuery(true));
});
afterEach(() => {
  restoreLayout.splice(0).forEach((restore) => restore());
});

const CASES: { name: string; createPromise: () => Promise<RateHistoryResult> }[] = [
  { name: "성공", createPromise: () => Promise.resolve({ status: "success", points: ECB_RATES }) },
  { name: "빈 배열", createPromise: () => Promise.resolve({ status: "empty" }) },
  { name: "실패", createPromise: () => Promise.resolve({ status: "error", reason: "format" }) },
  { name: "대기", createPromise: () => new Promise(() => {}) },
];

function renderSection(ratesPromise: Promise<RateHistoryResult>) {
  getRateHistoryMock.mockReturnValue(ratesPromise);
  // use()가 풀린 뒤까지 기다린다. act 밖에서 풀리면 React가 다시 그리지 않는다.
  return act(async () => render(<ReturnChartSection />));
}

describe("ReturnChartSection", () => {
  it.each(CASES)(
    "환율이 $name이어도 제목·샘플 표시·출처·기준일·계산 주석이 보인다 (C8)",
    async ({ createPromise }) => {
      await renderSection(createPromise());

      expect(screen.getByRole("region", { name: "주가·환율·원화 환산 비교" })).toBeInTheDocument();
      expect(screen.getByText("샘플 데이터 · 실제 시세 아님")).toBeInTheDocument();
      expect(screen.getByText("ECB 기준환율, Frankfurter 경유")).toBeInTheDocument();
      expect(screen.getByText("2026-07-28")).toBeInTheDocument();
      expect(
        screen.getByText("지수·변동률·분해·그래프 해석은 이 서비스가 계산함"),
      ).toBeInTheDocument();
      expect(screen.getByRole("radiogroup")).toBeInTheDocument();
    },
  );

  it.each(CASES)("환율이 $name일 때 접근성 위반이 없다", async ({ createPromise }) => {
    const { container } = await renderSection(createPromise());

    expect(await axe(container)).toHaveNoViolations();
  });
});
