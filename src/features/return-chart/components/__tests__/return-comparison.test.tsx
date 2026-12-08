import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";

import { fetchUsdKrwRates } from "@/features/return-chart/api/frankfurter";
import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";
import { stubElementSize, stubMediaQuery } from "@/test-utils/layout-stubs";
import { getSpokenText } from "@/test-utils/spoken-text";

import { ReturnComparison } from "../return-comparison";

// TEST-7: 재시도는 api 모듈 단위로 모킹한다.
jest.mock("@/features/return-chart/api/frankfurter", () => ({ fetchUsdKrwRates: jest.fn() }));

const fetchMock = jest.mocked(fetchUsdKrwRates);
const SUCCESS: RateHistoryResult = { status: "success", points: ECB_RATES };
const ERROR: RateHistoryResult = { status: "error", reason: "network" };
const PENDING = () => new Promise<RateHistoryResult>(() => {});

// 정상 칸은 차트를 그린다. jsdom에 없는 폭 측정·미디어 쿼리를 PC 배치로 대신한다.
const restoreLayout: (() => void)[] = [];
beforeEach(() => {
  restoreLayout.push(stubElementSize(800, 300), stubMediaQuery(true));
});
afterEach(() => {
  restoreLayout.splice(0).forEach((restore) => restore());
});

function renderComparison(ratesPromise: Promise<RateHistoryResult>) {
  // use()가 풀린 뒤까지 기다린다. act 밖에서 풀리면 React가 다시 그리지 않는다.
  return act(async () =>
    render(
      <ReturnComparison
        pricesPromise={getSymbolPrices(DATA_RANGE)}
        initialRatesPromise={ratesPromise}
      />,
    ),
  );
}

function getSummary() {
  return getSpokenText(screen.getByText(/움직였습니다/));
}

function getInsight() {
  return getSpokenText(screen.getByText(/그래프 해석/).closest("p") ?? document.body);
}

describe("ReturnComparison", () => {
  describe("정상", () => {
    it("첫 화면은 HLVR·1년이다 (C3 기본값, D11)", async () => {
      await renderComparison(Promise.resolve(SUCCESS));

      expect(screen.getByRole("button", { name: "1년" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("radio", { name: /HLVR/ })).toBeChecked();
      expect(getSummary()).toBe(
        "1년간 (2025-07-28 ~ 2026-07-28) 달러 주가는 +22.00%, 환율은 +5.34%, 원화 환산 주가는 +28.52% 움직였습니다.",
      );
      expect(getInsight()).toBe(
        "그래프 해석: 환율이 수익을 키움. 원화 환산 +28.52%가 달러 주가 +22.00%보다 높음",
      );
    });

    it("칩 '3개월'을 누르면 머리줄·카드 숫자·첫 문장·해석이 그 기간으로 바뀌고 포커스는 칩에 남는다 (C3)", async () => {
      const user = userEvent.setup();
      await renderComparison(Promise.resolve(SUCCESS));
      const chip = screen.getByRole("button", { name: "3개월" });

      await user.click(chip);

      expect(chip).toHaveAttribute("aria-pressed", "true");
      expect(chip).toHaveFocus();
      expect(
        screen.getByRole("radiogroup", { name: "종목 · 3개월 원화 환산 수익률" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("radio", { name: "Brightmoor Foods BRMF −4.74%" }),
      ).toBeInTheDocument();
      expect(getSummary()).toBe(
        "3개월간 (2026-04-28 ~ 2026-07-28) 달러 주가는 +5.20%, 환율은 −1.18%, 원화 환산 주가는 +3.96% 움직였습니다.",
      );
      expect(getInsight()).toMatch(/^그래프 해석: 환율이 수익을 깎음\./);
    });

    it("1개월 시작이 일요일이면 그 이전 거래일부터 잰다 (E3)", async () => {
      const user = userEvent.setup();
      await renderComparison(Promise.resolve(SUCCESS));

      await user.click(screen.getByRole("button", { name: "1개월" }));

      expect(getSummary()).toMatch(/^1개월간 \(2026-06-26 ~ 2026-07-28\)/);
    });

    it("카드를 고르면 첫 문장·해석이 그 종목으로 바뀌고 카드 숫자·머리줄은 그대로다 (C4)", async () => {
      const user = userEvent.setup();
      await renderComparison(Promise.resolve(SUCCESS));

      await user.click(screen.getByRole("radio", { name: /BRMF/ }));

      expect(screen.getByRole("radio", { name: "Brightmoor Foods BRMF −7.30%" })).toBeChecked();
      expect(
        screen.getByRole("radio", { name: "Halvorsen Robotics HLVR +28.52%" }),
      ).not.toBeChecked();
      expect(getSummary()).toMatch(
        /달러 주가는 −12\.00%, 환율은 \+5\.34%, 원화 환산 주가는 −7\.30%/,
      );
      expect(getInsight()).toMatch(/^그래프 해석: 환율이 손실을 줄임\./);
    });

    it("판 안에 값 줄과 차트를 그리고, 차트 설명으로 첫 문장과 그래프 해석을 읽는다 (C1, design 8장)", async () => {
      await renderComparison(Promise.resolve(SUCCESS));

      const chart = screen.getByRole("group", { name: "비교 차트, 좌우 화살표로 날짜 이동" });
      expect(screen.getByText("2026-07-28 (화)")).toBeInTheDocument();
      // 설명 계산은 인라인 요소 사이에 공백을 넣어 글자 단위 비교 대신 두 문단의 순서를 본다
      expect(chart).toHaveAccessibleDescription(
        /^1년간 \(2025-07-28 ~ 2026-07-28\) .* 움직였습니다\. 그래프 해석 ?: 환율이 수익을 키움/,
      );
    });

    it("판 아래 표가 접힌 채 있고, 종목·기간을 바꾸면 캡션이 따라가며 펼침은 유지된다 (C6, design 6-1)", async () => {
      const user = userEvent.setup();
      await renderComparison(Promise.resolve(SUCCESS));
      await user.click(screen.getByText("날짜별 값 표 보기 (252일)"));

      await user.click(screen.getByRole("radio", { name: /BRMF/ }));
      await user.click(screen.getByRole("button", { name: "3개월" }));

      const table = screen.getByRole("table", {
        name: "Brightmoor Foods (BRMF) · 3개월 날짜별 값",
      });
      expect(within(table).getAllByRole("rowheader").length).toBeGreaterThan(0);
    });

    it("접근성 위반이 없다", async () => {
      const { container } = await renderComparison(Promise.resolve(SUCCESS));

      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("로딩", () => {
    it("값 자리마다 '불러오는 중'이고 판 안은 로딩 상태이며 표는 없다 (C7)", async () => {
      await renderComparison(PENDING());

      expect(getSummary()).toContain("원화 환산 주가는 불러오는 중");
      expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
      expect(screen.getByRole("status")).toHaveTextContent("환율을 불러오는 중…");
      expect(
        screen.getByRole("radio", { name: "Halvorsen Robotics HLVR 불러오는 중" }),
      ).toBeChecked();
      expect(getInsight()).toBe("그래프 해석: 불러오는 중");
      expect(screen.queryByText(/날짜별 값 표 보기/)).not.toBeInTheDocument();
    });

    it("로딩 중에도 카드를 고르면 선택 표시가 바로 바뀐다 (M5)", async () => {
      const user = userEvent.setup();
      await renderComparison(PENDING());

      await act(async () => user.click(screen.getByRole("radio", { name: /CRVN/ })));

      expect(
        screen.getByRole("radio", { name: "Corvane Logistics CRVN 불러오는 중" }),
      ).toBeChecked();
    });

    it("로딩 중에 고른 종목은 환율이 온 뒤에도 선택·포커스가 남고 그 종목 값으로 그린다 (M5)", async () => {
      const user = userEvent.setup();
      let resolveRates: (result: RateHistoryResult) => void = () => {};
      await renderComparison(new Promise((resolve) => (resolveRates = resolve)));
      // 로딩 중 클릭도 값 자리 Suspense를 다시 그리므로 act 안에서 기다린다.
      await act(async () => user.click(screen.getByRole("radio", { name: /CRVN/ })));

      await act(async () => resolveRates(SUCCESS));

      const crvn = screen.getByRole("radio", { name: "Corvane Logistics CRVN +6.18%" });
      expect(crvn).toBeChecked();
      expect(crvn).toHaveFocus();
      expect(
        screen.getByRole("radio", { name: "Halvorsen Robotics HLVR +28.52%" }),
      ).not.toBeChecked();
      expect(getSummary()).toBe(
        "1년간 (2025-07-28 ~ 2026-07-28) 달러 주가는 +0.80%, 환율은 +5.34%, 원화 환산 주가는 +6.18% 움직였습니다.",
      );
      expect(getInsight()).toMatch(/^그래프 해석: 원화 수익 대부분이 환율에서\./);
    });

    it("접근성 위반이 없다", async () => {
      const { container } = await renderComparison(PENDING());

      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("실패", () => {
    it("판 안에 실패 알림과 '다시 시도'가 있고 값 자리는 '값 없음'이며 표는 없다 (C7, M6)", async () => {
      await renderComparison(Promise.resolve(ERROR));

      expect(getSummary()).toContain("달러 주가는 값 없음");
      expect(screen.getByRole("alert")).toHaveTextContent("환율을 불러오지 못했습니다");
      expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Halvorsen Robotics HLVR 값 없음" })).toBeChecked();
      expect(screen.queryByText(/날짜별 값 표 보기/)).not.toBeInTheDocument();
      expect(getInsight()).toBe("그래프 해석: 값 없음");
    });

    it("접근성 위반이 없다", async () => {
      const { container } = await renderComparison(Promise.resolve(ERROR));

      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("데이터 없음", () => {
    it("판 안에 데이터 없음 안내가 있고 버튼·표는 없다 (C7, E5)", async () => {
      await renderComparison(Promise.resolve({ status: "empty" }));

      expect(screen.getByRole("status")).toHaveTextContent("표시할 환율 데이터가 없습니다");
      expect(screen.queryByRole("button", { name: "다시 시도" })).not.toBeInTheDocument();
      expect(getSummary()).toContain("원화 환산 주가는 값 없음");
      expect(screen.queryByText(/날짜별 값 표 보기/)).not.toBeInTheDocument();
      expect(getInsight()).toBe("그래프 해석: 값 없음");
    });

    it("창 첫 거래일에 맞출 환율이 없어도 데이터 없음이다", async () => {
      const lateOnly: RateHistoryResult = {
        status: "success",
        points: [{ date: "2026-07-28", rate: 1459.45 }],
      };

      await renderComparison(Promise.resolve(lateOnly));

      expect(screen.getByRole("status")).toHaveTextContent("표시할 환율 데이터가 없습니다");
      expect(getSummary()).toContain("원화 환산 주가는 값 없음");
    });

    it("접근성 위반이 없다", async () => {
      const { container } = await renderComparison(Promise.resolve({ status: "empty" }));

      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("다시 시도", () => {
    it("누르면 로딩으로 바뀌고 포커스가 판 안으로 옮겨 간 뒤, 성공하면 정상으로 그린다 (C7)", async () => {
      const user = userEvent.setup();
      let resolveRetry: (result: RateHistoryResult) => void = () => {};
      fetchMock.mockReturnValue(new Promise((resolve) => (resolveRetry = resolve)));
      await renderComparison(Promise.resolve(ERROR));

      // 클릭이 Suspense를 다시 걸므로 act 안에서 기다린다.
      await act(async () => user.click(screen.getByRole("button", { name: "다시 시도" })));

      expect(fetchMock).toHaveBeenCalledWith(DATA_RANGE);
      expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
      // 포커스는 로딩 상태를 감싼 판 안에 있다. body는 무엇이든 감싸므로 따로 막는다.
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement).toContainElement(screen.getByRole("status"));

      await act(async () => resolveRetry(SUCCESS));

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "Halvorsen Robotics HLVR +28.52%" })).toBeChecked();
    });

    it("다시 실패하면 실패 알림을 새 요소로 다시 그린다", async () => {
      const user = userEvent.setup();
      let resolveRetry: (result: RateHistoryResult) => void = () => {};
      fetchMock.mockReturnValue(new Promise((resolve) => (resolveRetry = resolve)));
      await renderComparison(Promise.resolve(ERROR));
      const firstAlert = screen.getByRole("alert");
      await act(async () => user.click(screen.getByRole("button", { name: "다시 시도" })));

      await act(async () => resolveRetry({ status: "error", reason: "http" }));

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      // 숨겼던 알림을 다시 보이는 것만으로는 스크린리더가 다시 읽지 않을 수 있다 (PR 3b 리뷰 ❓2)
      expect(firstAlert).not.toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent("환율을 불러오지 못했습니다");
      expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
    });
  });
});
