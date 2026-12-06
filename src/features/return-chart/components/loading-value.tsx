// id는 막대가 무엇의 자리인지 나타내는 고정 값이다. 같은 크기 막대를 여러 개 넘겨도 key가 겹치지 않는다 (RC-7).
type LoadingBar = { id: string; className: string };
type LoadingValueProps = { bars: LoadingBar[] };

/** 값 자리 로딩 막대(장식)와 숨긴 "불러오는 중". 막대 크기는 쓰는 곳이 정한다 (시안 2절 "로딩"). */
export function LoadingValue({ bars }: LoadingValueProps) {
  return (
    <>
      {bars.map(({ id, className }) => (
        <span
          key={id}
          aria-hidden="true"
          className={`bg-skeleton inline-block rounded motion-safe:animate-pulse ${className}`}
        />
      ))}
      <span className="sr-only">불러오는 중</span>
    </>
  );
}
