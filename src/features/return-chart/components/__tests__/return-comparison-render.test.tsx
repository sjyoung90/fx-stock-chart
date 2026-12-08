import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { requestExplanation } from "@/features/return-chart/api/request-explanation";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";
import { createExplanationChannel } from "@/test-utils/explanation-channel";
import { stubElementSize, stubMediaQuery } from "@/test-utils/layout-stubs";

import { BreakdownCard } from "../breakdown-card";
import { ChartBoard } from "../chart-board";
import { ReturnComparison } from "../return-comparison";
import { SymbolCards } from "../symbol-cards";

jest.mock("@/features/return-chart/api/request-explanation", () => ({
  requestExplanation: jest.fn(),
}));
jest.mock("../breakdown-card", () => ({
  BreakdownCard: jest.fn(
    jest.requireActual<typeof import("../breakdown-card")>("../breakdown-card").BreakdownCard,
  ),
}));
jest.mock("../chart-board", () => ({
  ChartBoard: jest.fn(
    jest.requireActual<typeof import("../chart-board")>("../chart-board").ChartBoard,
  ),
}));
jest.mock("../symbol-cards", () => ({
  SymbolCards: jest.fn(
    jest.requireActual<typeof import("../symbol-cards")>("../symbol-cards").SymbolCards,
  ),
}));

const rates: RateHistoryResult = { status: "success", points: ECB_RATES };
const restores: (() => void)[] = [];

beforeEach(() => {
  jest.clearAllMocks();
  restores.push(stubElementSize(800, 300), stubMediaQuery(true));
});

afterEach(() => restores.splice(0).forEach((restore) => restore()));

async function setup() {
  const channel = createExplanationChannel();
  jest
    .mocked(requestExplanation)
    .mockImplementationOnce(async (_selection, { signal }) => channel.stream(signal));
  await act(async () =>
    render(
      <ReturnComparison
        pricesPromise={getSymbolPrices(DATA_RANGE)}
        initialRatesPromise={Promise.resolve(rates)}
      />,
    ),
  );
  return { channel, user: userEvent.setup() };
}

function renderCounts() {
  return [
    jest.mocked(BreakdownCard).mock.calls.length,
    jest.mocked(ChartBoard).mock.calls.length,
    jest.mocked(SymbolCards).mock.calls.length,
  ];
}

describe("ReturnComparison과 AI 해설", () => {
  it("스트리밍하고 완료해도 분해 카드·차트·종목 카드를 다시 렌더하지 않는다", async () => {
    const { user, channel } = await setup();
    const before = renderCounts();
    expect(before.every((count) => count > 0)).toBe(true);

    await user.click(screen.getByRole("button", { name: "AI 해설 생성" }));
    await act(async () => channel.push({ type: "delta", text: "받은 해설" }));

    expect(screen.getByText("받은 해설")).toBeInTheDocument();
    expect(renderCounts()).toEqual(before);

    await act(async () => channel.push({ type: "done", isMock: true, isTruncated: false }));

    expect(screen.getByRole("status")).toHaveTextContent("해설 생성이 끝났습니다");
    expect(renderCounts()).toEqual(before);
  });

  it.each(["종목", "기간"])(
    "스트리밍 중 %s을 바꾸면 요청과 이미 받은 해설을 폐기한다",
    async (change) => {
      const { user, channel } = await setup();
      await user.click(screen.getByRole("button", { name: "AI 해설 생성" }));
      await act(async () => channel.push({ type: "delta", text: "이전 해설" }));

      const selection =
        change === "종목"
          ? screen.getByRole("radio", { name: /BRMF/ })
          : screen.getByRole("button", { name: "3개월" });
      await user.click(selection);

      expect(channel.lastSignal()?.aborted).toBe(true);
      expect(selection).toHaveFocus();
      const panel = within(screen.getByRole("region", { name: "AI 해설" }));
      expect(panel.getByRole("button", { name: "AI 해설 생성" })).toBeEnabled();
      expect(panel.queryByText("이전 해설")).not.toBeInTheDocument();
    },
  );
});
