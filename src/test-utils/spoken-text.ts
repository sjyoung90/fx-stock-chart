/**
 * 스크린리더가 읽는 글자: aria-hidden 부분(▲/▼, 키, 막대)을 빼고 숨긴 글자(sr-only)는 남긴다.
 * 문단(p)처럼 접근 이름이 없는 요소의 읽기 문구를 시안 6절 예와 비교할 때 쓴다.
 */
export function getSpokenText(element: HTMLElement): string {
  const clone = element.cloneNode(true);
  if (!(clone instanceof HTMLElement)) throw new Error("요소가 아니다");
  clone.querySelectorAll('[aria-hidden="true"]').forEach((node) => node.remove());
  return (clone.textContent ?? "").replace(/\s+/g, " ").trim();
}
