import { DATA_RANGE } from "@/features/return-chart/lib/constants";

/** 판 안 데이터 없음 (C7, E5). 다시 받아도 같은 응답이라 버튼이 없다. */
export function RateEmptyState() {
  return (
    <div
      role="status"
      className="flex h-[340px] flex-col items-start justify-center gap-2 py-4 lg:h-[388px]"
    >
      <p className="flex items-center gap-2 text-lg/[26px] font-bold text-balance">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          aria-hidden="true"
          className="flex-none"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
        표시할 환율 데이터가 없습니다
      </p>
      <p className="text-muted max-w-[44ch] text-sm/[22px] text-pretty">
        응답은 받았지만 {DATA_RANGE.start} ~ {DATA_RANGE.end} 범위에 맞출 환율이 없어 차트와 표를
        그릴 수 없습니다.
      </p>
    </div>
  );
}
