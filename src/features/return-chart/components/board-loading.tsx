// 값 줄 자리 막대: 날짜 칸 하나 + 계열 3칸 (시안 2절 "로딩")
const SERIES_BAR_CLASS_NAME = "w-full lg:mt-[5px] lg:w-[70%]";
const READOUT_BARS = [
  { key: "date", className: "mt-[5px] w-[120px]" },
  { key: "price", className: SERIES_BAR_CLASS_NAME },
  { key: "rate", className: SERIES_BAR_CLASS_NAME },
  { key: "krw", className: SERIES_BAR_CLASS_NAME },
];

/** 판 안 로딩. 값 줄·차트 자리와 같은 높이라 결과가 와도 판이 밀리지 않는다 (시안 2절, CLS). */
export function BoardLoading() {
  return (
    <div role="status" aria-busy="true">
      <div
        aria-hidden="true"
        className="border-line grid h-[120px] content-start gap-y-2.5 border-b lg:h-[88px] lg:grid-cols-[152px_repeat(3,1fr)] lg:gap-x-4 lg:gap-y-0"
      >
        {READOUT_BARS.map(({ key, className }) => (
          <span
            key={key}
            className={`bg-skeleton block h-3.5 rounded motion-safe:animate-pulse ${className}`}
          />
        ))}
      </div>
      <div className="bg-skeleton text-muted flex h-[220px] items-center justify-center rounded-md text-sm motion-safe:animate-pulse lg:h-[300px]">
        환율을 불러오는 중…
      </div>
    </div>
  );
}
