type LoadingValueProps = { barClassNames: string[] };

/** 값 자리 로딩 막대(장식)와 숨긴 "불러오는 중". 막대 크기는 쓰는 곳이 정한다 (시안 2절 "로딩"). */
export function LoadingValue({ barClassNames }: LoadingValueProps) {
  return (
    <>
      {barClassNames.map((barClassName) => (
        <span
          key={barClassName}
          aria-hidden="true"
          className={`bg-skeleton inline-block rounded motion-safe:animate-pulse ${barClassName}`}
        />
      ))}
      <span className="sr-only">불러오는 중</span>
    </>
  );
}
