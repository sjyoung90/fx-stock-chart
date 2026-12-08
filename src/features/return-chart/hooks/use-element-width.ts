import { useLayoutEffect, useState, type RefObject } from "react";

/**
 * 요소의 현재 폭. 측정 전(서버 렌더)은 null이라 차트는 같은 높이의 빈 자리만 그린다 (design 5-8).
 * 첫 폭은 칠하기 전에 바로 잰다. ResizeObserver 알림만 기다리면 종목·기간 전환으로 차트가 다시
 * 마운트될 때 그림이 한 프레임 빈다(PR 4 리뷰 ❓2). 그 뒤 크기 변화는 ResizeObserver로 따른다 (RC-5).
 */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number | null {
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setWidth(element.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
