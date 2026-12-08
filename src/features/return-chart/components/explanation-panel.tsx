import { useId } from "react";

import { useExplanation } from "@/features/return-chart/hooks/use-explanation";
import { decomposeReturn } from "@/features/return-chart/lib/breakdown";
import { deriveComparisonState } from "@/features/return-chart/lib/comparison";
import { getExplanationControl } from "@/features/return-chart/lib/explanation-view";
import type {
  DateRange,
  ExplanationRequest,
  PricePoint,
  RateHistoryResult,
} from "@/features/return-chart/lib/types";

import { ExplanationBody } from "./explanation-body";
import { ExplanationControls } from "./explanation-controls";
import { ExplanationFailure } from "./explanation-failure";
import { ExplanationIcon } from "./explanation-icon";
import { RatesSlot } from "./rates-slot";

type ExplanationPanelProps = {
  selection: ExplanationRequest;
  points: PricePoint[];
  range: DateRange;
  ratesPromise: Promise<RateHistoryResult>;
};

function canExplain(result: RateHistoryResult, points: PricePoint[], range: DateRange) {
  const comparison = deriveComparisonState(result, points, range);
  return comparison.status === "success" && decomposeReturn(comparison.view.changes) !== null;
}

export function ExplanationPanel({
  selection,
  points,
  range,
  ratesPromise,
}: ExplanationPanelProps) {
  const { state, start, cancel } = useExplanation(selection);
  const headingId = useId();
  const control = getExplanationControl(state);
  const idle = state.phase === "idle";
  const showMock = !idle && state.mode === "mock";
  const onAction = control?.action === "cancel" ? cancel : start;

  return (
    <section
      aria-labelledby={headingId}
      className={`border-line bg-surface flex min-w-0 flex-col rounded-[10px] border p-4 lg:absolute lg:inset-0 lg:h-auto lg:p-5 ${idle ? "" : "h-[380px]"}`}
    >
      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2">
        <h3
          id={headingId}
          className={`text-muted flex h-6 items-center text-sm/5 font-semibold ${idle ? "lg:col-span-2" : showMock ? "" : "col-span-2"}`}
        >
          AI 해설
        </h3>
        {showMock && (
          <span className="border-muted text-muted justify-self-end rounded-sm border px-1.5 py-px text-[13px]/[18px] font-semibold">
            예시 응답(Mock)
          </span>
        )}
        {idle && (
          <div className="text-muted col-span-2 hidden max-w-[44ch] space-y-1 text-sm/[22px] lg:block">
            <p>
              분해 값을 바탕으로, 원화 수익률이 이렇게 나온 이유와 읽는 법을 설명합니다. 버튼을
              눌러야 생성합니다.
            </p>
            <p>샘플 주가와 ECB 기준환율로 앱이 계산한 값만 씁니다.</p>
          </div>
        )}
        {control && (
          <RatesSlot
            ratesPromise={ratesPromise}
            fallback={
              <ExplanationControls
                control={control}
                disabledReason="환율을 불러오면 쓸 수 있습니다."
                onAction={onAction}
              />
            }
          >
            {(result) => (
              <ExplanationControls
                control={control}
                disabledReason={
                  idle && !canExplain(result, points, range)
                    ? "환율을 불러오지 못해 쓸 수 없습니다."
                    : undefined
                }
                onAction={onAction}
              />
            )}
          </RatesSlot>
        )}
      </div>
      {!idle &&
        (control ? (
          <ExplanationBody state={state} />
        ) : (
          <ExplanationFailure code={state.errorCode ?? "internal"} onRetry={start} />
        ))}
      <p className="text-muted mt-2.5 flex shrink-0 items-start gap-2 text-[13px]/5">
        <ExplanationIcon name="info" size={14} />
        AI 생성 · 샘플 주가와 ECB 기준환율 기반 · 투자 조언 아님
      </p>
    </section>
  );
}
