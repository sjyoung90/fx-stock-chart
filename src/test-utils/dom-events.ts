import { fireEvent } from "@testing-library/react";

/**
 * TEST-6 예외 도우미: userEvent로 만들 수 없는 이벤트를 여기서 보낸다.
 * jsdom 26에는 PointerEvent가 없어 MouseEvent에 포인터 속성을 붙여 보낸다(userEvent도 같은 방식이다).
 */
type PointerInit = { clientX?: number; buttons?: number };

function dispatchPointer(
  element: Element,
  type: string,
  pointerType: "pen" | "touch",
  { clientX = 0, buttons = 0 }: PointerInit = {},
) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, buttons });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  fireEvent(element, event);
}

/** 펜으로 누른다. userEvent의 포인터 장치는 마우스·터치뿐이라 pointerType "pen"을 만들 수 없다. */
export function pressPen(element: Element, clientX: number) {
  dispatchPointer(element, "pointerdown", "pen", { clientX, buttons: 1 });
}

/** 펜을 띄운 채 움직인다(호버). 이유는 pressPen과 같다. */
export function hoverPen(element: Element, clientX: number) {
  dispatchPointer(element, "pointermove", "pen", { clientX, buttons: 0 });
}

/**
 * 브라우저가 포인터를 가져간다(예: 세로 스크롤이 시작됨). userEvent에는 pointercancel을 보내는 동작이 없다.
 */
export function cancelPointer(element: Element, pointerType: "pen" | "touch") {
  dispatchPointer(element, "pointercancel", pointerType);
}

/** jsdom에서는 scrollTop을 바꿔도 브라우저처럼 scroll 이벤트가 오지 않는다. */
export function scrollElement(element: HTMLElement, scrollTop: number) {
  element.scrollTop = scrollTop;
  fireEvent.scroll(element);
}
