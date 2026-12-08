import { useCallback, useSyncExternalStore } from "react";

/** 미디어 쿼리 일치 여부. CSS 중단점과 같은 쿼리를 써 CSS와 차트 배치가 같은 순간에 바뀐다 (design 10절). */
export function useMediaQuery(query: string): boolean {
  // subscribe가 렌더마다 새 함수면 useSyncExternalStore가 매번 구독을 다시 한다(React 문서). query가 같으면 유지한다.
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false, // 서버에는 화면이 없다. 모바일 배치로 그리고 하이드레이션 뒤 맞춘다
  );
}
