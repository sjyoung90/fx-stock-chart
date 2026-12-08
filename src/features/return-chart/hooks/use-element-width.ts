import { useEffect, useState, type RefObject } from "react";

/**
 * 요소의 현재 폭. 측정 전(서버·첫 렌더)은 null이라 차트는 같은 높이의 빈 자리만 그린다 (design 5-8).
 * 브라우저 API와 동기화하는 effect다 (RC-5).
 */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number | null {
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.getBoundingClientRect().width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
