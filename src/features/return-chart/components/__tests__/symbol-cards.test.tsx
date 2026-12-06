import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";

import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { Period, RateHistoryResult, SymbolCode } from "@/features/return-chart/lib/types";

import { SymbolCards } from "../symbol-cards";

const SUCCESS: RateHistoryResult = { status: "success", points: ECB_RATES };

async function renderCards(options: {
  ratesPromise: Promise<RateHistoryResult>;
  selected?: SymbolCode;
  period?: Period;
  onSelect?: (code: SymbolCode) => void;
}) {
  const symbols = await getSymbolPrices(DATA_RANGE);
  // use()가 풀린 뒤까지 기다린다. act 밖에서 풀리면 React가 다시 그리지 않는다.
  return act(async () =>
    render(
      <SymbolCards
        symbols={symbols}
        selected={options.selected ?? "HLVR"}
        period={options.period ?? "1y"}
        ratesPromise={options.ratesPromise}
        onSelect={options.onSelect ?? jest.fn()}
      />,
    ),
  );
}

describe("SymbolCards", () => {
  it("머리줄 이름의 라디오 그룹에 회사명·티커·기간 원화 환산 수익률 카드 3개를 보인다", async () => {
    await renderCards({ ratesPromise: Promise.resolve(SUCCESS) });

    expect(
      await screen.findByRole("radio", { name: "Halvorsen Robotics HLVR +28.52%" }),
    ).toBeChecked();
    expect(
      screen.getByRole("radiogroup", { name: "종목 · 1년 원화 환산 수익률" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Brightmoor Foods BRMF −7.30%" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Corvane Logistics CRVN +6.18%" })).not.toBeChecked();
  });

  it("기간을 바꾸면 머리줄과 카드 수익률이 그 기간 값이 된다", async () => {
    await renderCards({ ratesPromise: Promise.resolve(SUCCESS), period: "3m" });

    expect(
      await screen.findByRole("radio", { name: "Halvorsen Robotics HLVR +3.96%" }),
    ).toBeChecked();
    expect(
      screen.getByRole("radiogroup", { name: "종목 · 3개월 원화 환산 수익률" }),
    ).toBeInTheDocument();
  });

  it("카드를 누르거나 화살표로 옮기면 그 종목을 고른다", async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();
    await renderCards({ ratesPromise: Promise.resolve(SUCCESS), onSelect });

    await user.click(await screen.findByRole("radio", { name: /Brightmoor Foods/ }));
    await user.keyboard("{ArrowRight}");

    expect(onSelect).toHaveBeenNthCalledWith(1, "BRMF");
    expect(onSelect).toHaveBeenNthCalledWith(2, "CRVN");
  });

  it("환율을 받는 중이면 수익률 자리가 '불러오는 중'으로 읽힌다", async () => {
    await renderCards({ ratesPromise: new Promise(() => {}) });

    expect(
      await screen.findByRole("radio", { name: "Halvorsen Robotics HLVR 불러오는 중" }),
    ).toBeChecked();
  });

  it("환율을 받지 못했으면 수익률 자리가 '값 없음'으로 읽힌다 (M6)", async () => {
    await renderCards({ ratesPromise: Promise.resolve({ status: "error", reason: "network" }) });

    expect(
      await screen.findByRole("radio", { name: "Brightmoor Foods BRMF 값 없음" }),
    ).toBeInTheDocument();
  });

  it("회사명·티커는 자동 번역하지 않는다", async () => {
    await renderCards({ ratesPromise: Promise.resolve(SUCCESS) });

    expect(await screen.findByText("Halvorsen Robotics")).toHaveAttribute("translate", "no");
    expect(screen.getByText("HLVR")).toHaveAttribute("translate", "no");
  });

  it("접근성 위반이 없다", async () => {
    const { container } = await renderCards({ ratesPromise: Promise.resolve(SUCCESS) });
    await screen.findByRole("radio", { name: /\+28\.52%/ });

    expect(await axe(container)).toHaveNoViolations();
  });
});
