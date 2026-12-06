import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";

import { PeriodChips } from "../period-chips";

describe("PeriodChips", () => {
  it("'기간' 그룹에 1개월·3개월·6개월·1년 순서의 전환 버튼을 두고 고른 칩만 눌림이다", () => {
    render(<PeriodChips selected="1y" onSelect={jest.fn()} />);

    const group = screen.getByRole("group", { name: "기간" });
    const buttons = screen.getAllByRole("button");
    expect(group).toContainElement(buttons[0]);
    expect(buttons.map((button) => button.textContent)).toEqual(["1개월", "3개월", "6개월", "1년"]);
    expect(screen.getByRole("button", { name: "1년" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "3개월" })).toHaveAttribute("aria-pressed", "false");
  });

  it("칩을 누르거나 Enter·Space로 고르면 그 기간을 알린다", async () => {
    const user = userEvent.setup();
    const onSelect = jest.fn();
    render(<PeriodChips selected="1y" onSelect={onSelect} />);

    await user.click(screen.getByRole("button", { name: "3개월" }));
    await user.tab();
    await user.keyboard("{Enter}");
    await user.tab();
    await user.keyboard(" ");

    expect(onSelect.mock.calls).toEqual([["3m"], ["6m"], ["1y"]]);
  });

  it("접근성 위반이 없다", async () => {
    const { container } = render(<PeriodChips selected="1y" onSelect={jest.fn()} />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
