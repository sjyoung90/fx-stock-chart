import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";

import { getSymbolPrices } from "@/features/return-chart/api/price-source";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";
import { buildComparison } from "@/features/return-chart/lib/comparison";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import { resolvePeriodRange } from "@/features/return-chart/lib/period-window";
import type { ComparisonView } from "@/features/return-chart/lib/types";
import { cancelPointer, hoverPen, pressPen } from "@/test-utils/dom-events";
import { stubElementSize, stubMediaQuery } from "@/test-utils/layout-stubs";

import { ChartBoard } from "../chart-board";

// PC 배치: 폭 800px, 여백 왼쪽 40·오른쪽 88 → 그림 폭 672px (시안 2절 "차트")
const WIDTH = 800;
const PLOT_LEFT = 40;
const PLOT_WIDTH = WIDTH - PLOT_LEFT - 88;
const CARRY_NOTE = "환율은 2025-12-24 값 (그날 환율 없음)";

let view: ComparisonView;
const restores: (() => void)[] = [];

beforeAll(async () => {
  const [hlvr] = await getSymbolPrices(DATA_RANGE);
  const built = buildComparison(hlvr.points, ECB_RATES, resolvePeriodRange("1y", DATA_RANGE.end));
  if (!built) throw new Error("고정 환율로 1년 창을 만들 수 있어야 한다");
  view = built;
});

beforeEach(() => {
  restores.push(stubElementSize(WIDTH, 300), stubMediaQuery(true));
});

afterEach(() => {
  restores
    .splice(0)
    .reverse()
    .forEach((restore) => restore());
});

function xOf(date: string) {
  const index = view.rows.findIndex((row) => row.date === date);
  return PLOT_LEFT + (index / (view.rows.length - 1)) * PLOT_WIDTH;
}

function renderBoard() {
  const result = render(
    <>
      <p id="summary">요약 문장</p>
      <p id="insight">그래프 해석</p>
      <ChartBoard view={view} period="1y" describedBy="summary insight" />
      <p>차트 밖</p>
    </>,
  );
  const chart = screen.getByRole("group", { name: "비교 차트, 좌우 화살표로 날짜 이동" });
  // 숨긴 live 영역은 역할·이름이 없어 속성으로 찾는다
  const live = chart.querySelector('[aria-live="polite"]');
  if (!live) throw new Error("live 영역이 있어야 한다");
  return { ...result, chart, live };
}

function expectReadoutDate(text: string) {
  expect(screen.getByText(text)).toBeInTheDocument();
}

describe("ChartBoard", () => {
  describe("그림 (C1)", () => {
    it("세 선과 끝 표식 3개를 그리고 SVG는 스크린리더에서 숨긴다", () => {
      const { chart } = renderBoard();
      const svg = chart.querySelector("svg");

      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg?.querySelectorAll('path[fill="none"]')).toHaveLength(3);
      expect(svg?.querySelectorAll("circle, rect, path:not([fill])")).toHaveLength(3);
    });

    it("PC는 선 끝 이름표와 매월 눈금을, 모바일은 이름표 없이 3개월마다 눈금을 둔다", () => {
      const { chart, unmount } = renderBoard();
      expect(chart).toHaveTextContent(/달러 주가.*환율.*원화 환산/);
      expect(chart).toHaveTextContent("25.09");
      unmount();
      restores.push(stubMediaQuery(false));

      const { chart: compact } = renderBoard();

      expect(compact).not.toHaveTextContent("원화 환산");
      expect(compact).toHaveTextContent("25.11");
      expect(compact).not.toHaveTextContent("25.09");
    });

    it("ResizeObserver가 알리기 전에도 마운트 직후 그림을 그린다 (종목·기간 전환 때 빈 프레임 없음)", () => {
      restores
        .splice(0)
        .reverse()
        .forEach((restore) => restore());
      restores.push(stubElementSize(WIDTH, 300, { isObserverSilent: true }), stubMediaQuery(true));

      const { chart } = renderBoard();

      expect(chart.querySelector("svg")).toHaveAttribute("width", String(WIDTH));
    });

    it("모바일 여백(왼쪽 36·오른쪽 16)으로 탭한 자리의 날짜를 고른다", async () => {
      restores.push(stubMediaQuery(false));
      const user = userEvent.setup();
      const { chart } = renderBoard();
      const index = view.rows.findIndex((row) => row.date === "2026-03-16");
      const clientX = 36 + (index / (view.rows.length - 1)) * (WIDTH - 36 - 16);

      await user.pointer({ keys: "[TouchA]", target: chart, coords: { clientX } });

      expectReadoutDate("2026-03-16 (월)");
    });

    it("차트 설명은 첫 문장과 그래프 해석이다 (design 8장)", () => {
      const { chart } = renderBoard();

      expect(chart).toHaveAccessibleDescription("요약 문장 그래프 해석");
    });

    it("접근성 위반이 없다", async () => {
      const { container } = renderBoard();

      expect(await axe(container)).toHaveNoViolations();
    });
  });

  describe("마우스 (C2)", () => {
    it("움직이면 값 줄이 그 날짜 값으로 바뀌고 읽지 않으며, 차트 밖으로 나가면 끝 날짜로 돌아간다", async () => {
      const user = userEvent.setup();
      const { chart, live } = renderBoard();
      expectReadoutDate("2026-07-28 (화)");

      await user.pointer({ target: chart, coords: { clientX: xOf("2025-12-26") } });

      expectReadoutDate("2025-12-26 (금)");
      expect(screen.getByText("1,448.24원")).toBeInTheDocument();
      expect(screen.getByText(CARRY_NOTE)).toBeInTheDocument();
      expect(live).toBeEmptyDOMElement();

      await user.pointer({ target: screen.getByText("차트 밖") });

      expectReadoutDate("2026-07-28 (화)");
    });

    it("차트에 포커스가 있으면 마우스가 나가도 고른 날짜를 유지한다", async () => {
      const user = userEvent.setup();
      const { chart } = renderBoard();
      await user.tab();
      await user.pointer({ target: chart, coords: { clientX: xOf("2026-03-16") } });

      await user.pointer({ target: screen.getByText("차트 밖") });

      expectReadoutDate("2026-03-16 (월)");
    });
  });

  describe("키보드 (C2)", () => {
    it("Tab으로 들어오기만 하면 끝 날짜 그대로이고 읽지 않는다", async () => {
      const user = userEvent.setup();
      const { chart, live } = renderBoard();

      await user.tab();

      expect(chart).toHaveFocus();
      expectReadoutDate("2026-07-28 (화)");
      expect(live).toBeEmptyDOMElement();
    });

    it("← → Home End로 하루씩·처음·끝으로 옮기고 양 끝에서 더 가지 않으며, live 영역이 읽는다", async () => {
      const user = userEvent.setup();
      const { live } = renderBoard();
      await user.tab();

      await user.keyboard("{ArrowRight}");
      expect(live).toHaveTextContent(/^2026-07-28 화요일, 달러 주가 \$183\.00 지수 122\.0/);

      await user.keyboard("{ArrowLeft}");
      expectReadoutDate("2026-07-27 (월)");
      expect(live).toHaveTextContent(/^2026-07-27 월요일, /);

      await user.keyboard("{Home}{ArrowLeft}");
      expectReadoutDate("2025-07-28 (월)");

      await user.keyboard("{End}{ArrowRight}");
      expectReadoutDate("2026-07-28 (화)");
      expect(live).toHaveTextContent(/^2026-07-28 화요일, /);
    });

    it("Esc는 끝 날짜로 돌리고 포커스는 차트에 남는다", async () => {
      const user = userEvent.setup();
      const { chart, live } = renderBoard();
      await user.tab();
      await user.keyboard("{Home}");

      await user.keyboard("{Escape}");

      expectReadoutDate("2026-07-28 (화)");
      expect(chart).toHaveFocus();
      expect(live).toBeEmptyDOMElement();
    });

    it("Tab으로 나가면 끝 날짜로 돌아간다", async () => {
      const user = userEvent.setup();
      renderBoard();
      await user.tab();
      await user.keyboard("{Home}");

      await user.tab();

      expectReadoutDate("2026-07-28 (화)");
    });
  });

  describe("터치·펜 (C2)", () => {
    it("탭한 날짜를 열고 live 영역이 이전 날짜 환율 주석까지 읽는다", async () => {
      const user = userEvent.setup();
      const { chart, live } = renderBoard();

      await user.pointer({
        keys: "[TouchA]",
        target: chart,
        coords: { clientX: xOf("2025-12-26") },
      });

      expectReadoutDate("2025-12-26 (금)");
      expect(screen.getByText(CARRY_NOTE)).toBeInTheDocument();
      expect(live).toHaveTextContent(
        new RegExp(`^2025-12-26 금요일, .*, ${CARRY_NOTE.replace(/[()]/g, "\\$&")}$`),
      );
    });

    it("누른 채 가로로 끌면 따라가고, 차트 밖을 탭하면 끝 날짜로 돌아간다", async () => {
      const user = userEvent.setup();
      const { chart } = renderBoard();

      await user.pointer([
        { keys: "[TouchA>]", target: chart, coords: { clientX: xOf("2026-01-02") } },
        { pointerName: "TouchA", target: chart, coords: { clientX: xOf("2026-03-16") } },
        { keys: "[/TouchA]", target: chart },
      ]);
      expectReadoutDate("2026-03-16 (월)");

      await user.pointer({ keys: "[TouchA]", target: screen.getByText("차트 밖") });

      expectReadoutDate("2026-07-28 (화)");
    });

    it("펜으로 누르면 열고, 차트 밖을 누르면 닫는다 (포커스가 없어도)", async () => {
      const user = userEvent.setup();
      const { chart, live } = renderBoard();

      pressPen(chart, xOf("2026-03-16"));
      expectReadoutDate("2026-03-16 (월)");
      expect(live).not.toBeEmptyDOMElement();
      pressPen(chart, xOf("2026-01-02"));
      expectReadoutDate("2026-01-02 (금)");

      await user.pointer({ keys: "[MouseLeft]", target: screen.getByText("차트 밖") });

      expectReadoutDate("2026-07-28 (화)");
    });

    it("펜을 띄운 채 움직이면(호버) 열지 않는다", () => {
      const { chart } = renderBoard();

      hoverPen(chart, xOf("2026-03-16"));

      expectReadoutDate("2026-07-28 (화)");
    });

    it("pointercancel(세로 스크롤 시작)이 와도 고른 날짜를 유지한다", async () => {
      const user = userEvent.setup();
      const { chart } = renderBoard();
      await user.pointer({
        keys: "[TouchA>]",
        target: chart,
        coords: { clientX: xOf("2026-03-16") },
      });

      cancelPointer(chart, "touch");

      expectReadoutDate("2026-03-16 (월)");
    });
  });
});
