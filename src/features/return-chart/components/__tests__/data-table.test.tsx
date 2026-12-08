import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";

import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import { buildComparison } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { resolvePeriodRange } from "@/features/return-chart/lib/period-window";
import type { ComparisonView, SymbolPrices } from "@/features/return-chart/lib/types";

import { DataTable } from "../data-table";

let hlvr: SymbolPrices;
let view: ComparisonView;

beforeAll(async () => {
  [hlvr] = await getSymbolPrices(DATA_RANGE);
  const built = buildComparison(hlvr.points, ECB_RATES, resolvePeriodRange("1y", DATA_RANGE.end));
  if (!built) throw new Error("고정 환율로 1년 창을 만들 수 있어야 한다");
  view = built;
});

function renderTable() {
  return render(<DataTable symbol={hlvr.symbol} period="1y" rows={view.rows} />);
}

describe("DataTable", () => {
  it("처음에는 접혀 있고 날짜 행을 그리지 않는다 (design 6-1)", () => {
    renderTable();

    expect(screen.getByText("날짜별 값 표 보기 (252일)")).toBeInTheDocument();
    expect(screen.queryAllByRole("rowheader")).toHaveLength(0);
  });

  it("펼치면 캡션·열 머리 4개·날짜 행 252개를 그리고 표 상자에 Tab으로 들어간다 (C6)", async () => {
    const user = userEvent.setup();
    renderTable();

    // Enter·Space 펼치기는 summary의 브라우저 기본 동작이라 jsdom이 흉내 내지 않는다. 브라우저에서 확인한다.
    await user.click(screen.getByText("날짜별 값 표 보기 (252일)"));

    const table = screen.getByRole("table", {
      name: "Halvorsen Robotics (HLVR) · 1년 날짜별 값",
    });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual(["날짜", "달러 주가", "환율(원/달러)", "원화 환산 주가(원)"]);
    expect(within(table).getAllByRole("rowheader")).toHaveLength(252);
    await user.tab();
    expect(
      screen.getByRole("region", { name: "Halvorsen Robotics (HLVR) · 1년 날짜별 값" }),
    ).toHaveFocus();
  });

  it("이전 날짜 환율을 쓴 날은 환율 칸에 '12-24 환율'을 붙인다 (C5)", async () => {
    const user = userEvent.setup();
    renderTable();

    await user.click(screen.getByText("날짜별 값 표 보기 (252일)"));

    const row = screen.getByRole("rowheader", { name: "2025-12-26" }).closest("tr");
    expect(row).toHaveTextContent("1,448.2412-24 환율");
    expect(screen.getByRole("rowheader", { name: "2026-07-28" }).closest("tr")).toHaveTextContent(
      /^2026-07-28\$183\.001,459\.45267,079$/,
    );
  });

  it("다시 누르면 접고 행을 지운다", async () => {
    const user = userEvent.setup();
    renderTable();
    const summary = screen.getByText("날짜별 값 표 보기 (252일)");
    await user.click(summary);

    await user.click(summary);

    expect(screen.queryAllByRole("rowheader")).toHaveLength(0);
  });

  it("접힌 상태와 펼친 상태 모두 접근성 위반이 없다", async () => {
    const user = userEvent.setup();
    const { container } = renderTable();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByText("날짜별 값 표 보기 (252일)"));

    expect(await axe(container)).toHaveNoViolations();
  });
});
