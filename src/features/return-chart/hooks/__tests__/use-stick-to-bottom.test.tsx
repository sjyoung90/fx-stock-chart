import { act, renderHook } from "@testing-library/react";

import { STICK_THRESHOLD_PX, useStickToBottom } from "../use-stick-to-bottom";

function setup() {
  const hook = renderHook(({ length }) => useStickToBottom(length), {
    initialProps: { length: 1 },
  });
  const body = document.createElement("div");
  Object.defineProperties(body, {
    scrollHeight: { value: 300 },
    clientHeight: { value: 100 },
  });
  hook.result.current.bodyRef.current = body;
  return { ...hook, body };
}

describe("useStickToBottom", () => {
  it("끝에서 8px 이내이면 새 내용에 맞춰 맨 아래로 스크롤한다", () => {
    const { result, rerender, body } = setup();
    expect(STICK_THRESHOLD_PX).toBe(8);
    body.scrollTop = 192;

    act(() => result.current.handleScroll());
    rerender({ length: 2 });

    expect(result.current.isPinned).toBe(true);
    expect(body.scrollTop).toBe(300);
  });

  it("끝에서 8px보다 위로 올리면 새 내용이 와도 스크롤 위치를 유지한다", () => {
    const { result, rerender, body } = setup();
    body.scrollTop = 191;

    act(() => result.current.handleScroll());
    rerender({ length: 2 });

    expect(result.current.isPinned).toBe(false);
    expect(body.scrollTop).toBe(191);
  });

  it.each(["직접 스크롤", "맨 아래로 버튼"])(
    "%s로 맨 아래에 가면 자동 스크롤을 재개한다",
    (method) => {
      const { result, body } = setup();
      act(() => result.current.handleScroll());
      expect(result.current.isPinned).toBe(false);

      if (method === "직접 스크롤") {
        body.scrollTop = 200;
        act(() => result.current.handleScroll());
      } else {
        act(() => result.current.scrollToBottom());
        expect(body.scrollTop).toBe(300);
      }

      expect(result.current.isPinned).toBe(true);
    },
  );
});
