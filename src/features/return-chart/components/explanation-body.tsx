import { useStickToBottom } from "@/features/return-chart/hooks/use-stick-to-bottom";
import { describeExplanationEnd } from "@/features/return-chart/lib/explanation-view";
import type { ExplanationState } from "@/features/return-chart/lib/types";

import { ExplanationIcon } from "./explanation-icon";

export function ExplanationBody({ state }: { state: ExplanationState }) {
  const { bodyRef, isPinned, handleScroll, scrollToBottom } = useStickToBottom(state.text.length);
  const end = describeExplanationEnd(state);
  const loading = state.phase === "loading";
  const streaming = state.phase === "streaming";
  // 조각은 마지막 문단에 이어 붙고 새 문단은 끝에만 생기므로 문단 순번이 유지된다.
  const paragraphs = state.text ? state.text.split("\n\n") : [];

  return (
    <div className="border-line relative mt-3 min-h-0 flex-1 border-t">
      <div
        ref={bodyRef}
        role="region"
        aria-label="AI 해설 본문"
        aria-live="off"
        aria-busy={loading || streaming}
        tabIndex={0}
        onScroll={handleScroll}
        className="focus-visible:outline-foreground h-full [scrollbar-width:thin] space-y-3 overflow-y-auto overscroll-contain rounded-xs px-2 py-3 text-[15px]/[26px] focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        {loading && (
          <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
            <div className="bg-skeleton h-3.5 w-[94%] rounded-xs" />
            <div className="bg-skeleton h-3.5 w-[88%] rounded-xs" />
            <div className="bg-skeleton h-3.5 w-[60%] rounded-xs" />
          </div>
        )}
        {paragraphs.map((text, index) => (
          <p key={index} className="wrap-anywhere whitespace-pre-wrap">
            {text}
            {streaming && index === paragraphs.length - 1 && (
              <span
                aria-hidden="true"
                className="bg-foreground ml-0.5 inline-block h-[1em] w-0.5 align-middle"
              />
            )}
          </p>
        ))}
        {end && (
          <p className="text-muted flex items-start gap-2 text-sm/[22px] font-semibold">
            <ExplanationIcon name={end.kind === "error" ? "warning" : "info"} />
            {end.text}
          </p>
        )}
      </div>
      {streaming && !isPinned && (
        <button
          type="button"
          onClick={() => {
            bodyRef.current?.focus({ preventScroll: true });
            scrollToBottom();
          }}
          className="bg-foreground text-surface hover:bg-muted focus-visible:outline-foreground absolute right-2 bottom-2 flex h-11 touch-manipulation items-center gap-2 rounded-[22px] px-4 text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <ExplanationIcon name="down" />맨 아래로
        </button>
      )}
    </div>
  );
}
