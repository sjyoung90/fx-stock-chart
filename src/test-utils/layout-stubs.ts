/**
 * jsdom은 레이아웃을 계산하지 않고 ResizeObserver·matchMedia가 없다. 차트가 쓰는 브라우저 API의 대역이다.
 * 각 함수는 원래대로 되돌리는 함수를 돌려준다. afterEach에서 부른다.
 */

/**
 * 모든 요소의 크기를 width × height로 보이게 하고, ResizeObserver가 관찰을 시작하자마자 한 번 알린다.
 * isObserverSilent면 알리지 않는다(브라우저에서 알림이 칠하기 뒤로 밀리는 경우를 흉내 낸다).
 */
export function stubElementSize(
  width: number,
  height = 0,
  { isObserverSilent = false } = {},
): () => void {
  const originalObserver = window.ResizeObserver;
  const rectSpy = jest
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, width, height));

  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe() {
      // 브라우저도 관찰을 시작하면 현재 크기로 한 번 알린다. 훅은 항목 대신 요소 크기를 읽는다.
      if (!isObserverSilent) this.callback([], this);
    }
    unobserve() {}
    disconnect() {}
  }
  window.ResizeObserver = ResizeObserverStub;

  return () => {
    window.ResizeObserver = originalObserver;
    rectSpy.mockRestore();
  };
}

/** 모든 미디어 쿼리가 matches를 돌려준다(PC 배치 = true). */
export function stubMediaQuery(matches: boolean): () => void {
  const original = window.matchMedia;
  window.matchMedia = (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });

  return () => {
    window.matchMedia = original;
  };
}
