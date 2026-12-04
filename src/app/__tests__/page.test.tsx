import { render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import Home from "../page";

describe("Home", () => {
  it("서비스 이름을 제목으로 보여 준다", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { level: 1, name: "FX Stock Chart" })).toBeInTheDocument();
  });

  it("접근성 위반이 없다", async () => {
    const { container } = render(<Home />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
