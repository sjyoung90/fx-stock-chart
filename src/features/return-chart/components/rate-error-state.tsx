type RateErrorStateProps = { onRetry: () => void };

/** 판 안 실패 (C7, API-4). 네트워크·HTTP·형식 오류 모두 같은 문구다 (E5). */
export function RateErrorState({ onRetry }: RateErrorStateProps) {
  return (
    <div
      role="alert"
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
          <line x1="12" y1="7" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12" y2="17" />
        </svg>
        환율을 불러오지 못했습니다
      </p>
      <p className="text-muted max-w-[44ch] text-sm/[22px] text-pretty">
        환율 서버에 연결하지 못했거나 응답이 올바르지 않습니다. 잠시 뒤 다시 시도하세요.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="bg-foreground text-surface focus-visible:outline-foreground mt-2 min-h-11 touch-manipulation rounded-md px-5 text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        다시 시도
      </button>
    </div>
  );
}
