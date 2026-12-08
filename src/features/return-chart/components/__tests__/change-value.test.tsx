import { render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import { toChangeDisplay } from "@/features/return-chart/lib/format";
import { getSpokenText } from "@/test-utils/spoken-text";

import { ChangeValue } from "../change-value";

describe("ChangeValue", () => {
  it("상승이면 ▲를 스크린리더에서 숨기고 부호 있는 숫자만 읽힌다", () => {
    const { container } = render(<ChangeValue change={toChangeDisplay(0.2852)} />);

    expect(screen.getByText("▲")).toHaveAttribute("aria-hidden", "true");
    expect(getSpokenText(container)).toBe("+28.52%");
  });

  it("하락이면 ▼와 U+2212 부호를 쓴다", () => {
    const { container } = render(<ChangeValue change={toChangeDisplay(-0.073)} />);

    expect(screen.getByText("▼")).toHaveAttribute("aria-hidden", "true");
    expect(getSpokenText(container)).toBe("−7.30%");
  });

  it("표시 자릿수에서 0이면 기호 없이 0.00%를 보인다 (NUM-5)", () => {
    const { container } = render(<ChangeValue change={toChangeDisplay(-0.00001)} />);

    expect(container).toHaveTextContent("0.00%");
    expect(screen.queryByText(/[▲▼]/)).not.toBeInTheDocument();
  });

  it("값이 없으면 보이는 –는 숨기고 '값 없음'으로 읽힌다 (M6)", () => {
    const { container } = render(<ChangeValue change={toChangeDisplay(null)} />);

    expect(screen.getByText("–")).toHaveAttribute("aria-hidden", "true");
    expect(getSpokenText(container)).toBe("값 없음");
  });

  it("접근성 위반이 없다", async () => {
    const { container } = render(<ChangeValue change={toChangeDisplay(0.05)} />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
