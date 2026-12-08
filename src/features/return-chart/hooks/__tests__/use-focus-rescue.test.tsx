import { render } from "@testing-library/react";
import { useRef } from "react";

import { useFocusRescue } from "../use-focus-rescue";

function Control({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useFocusRescue(ref, enabled);
  return <button ref={ref}>다시 시도</button>;
}

describe("useFocusRescue", () => {
  it("포커스가 본문에 있으면 마운트 때 버튼으로 옮긴다", () => {
    const { getByRole } = render(<Control enabled />);

    expect(getByRole("button")).toHaveFocus();
  });

  it("다른 요소에 포커스가 있으면 그대로 둔다", () => {
    const { getByRole } = render(<button>다른 버튼</button>);
    const previous = getByRole("button");
    previous.focus();

    render(<Control enabled />);

    expect(previous).toHaveFocus();
  });

  it("첫 마운트에서 비활성이면 활성으로 다시 렌더해도 포커스를 옮기지 않는다", () => {
    const { rerender } = render(<Control enabled={false} />);
    expect(document.body).toHaveFocus();

    rerender(<Control enabled />);

    expect(document.body).toHaveFocus();
  });
});
