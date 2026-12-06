import { act, render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import { getRateHistory } from "@/features/return-chart/api/get-rate-history";

import Home from "../page";

// TEST-7: 서버 전용 캐시 함수(next/cache)를 api 모듈 단위로 모킹한다.
jest.mock("@/features/return-chart/api/get-rate-history", () => ({ getRateHistory: jest.fn() }));

function renderHome() {
  jest.mocked(getRateHistory).mockResolvedValue({ status: "empty" });
  return act(async () => render(<Home />));
}

describe("Home", () => {
  it("서비스 이름을 제목으로 보여 주고 F1 영역을 그린다", async () => {
    await renderHome();

    expect(screen.getByRole("heading", { level: 1, name: "FX Stock Chart" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "주가·환율·원화 환산 비교" }),
    ).toBeInTheDocument();
  });

  it("접근성 위반이 없다", async () => {
    const { container } = await renderHome();

    expect(await axe(container)).toHaveNoViolations();
  });
});
