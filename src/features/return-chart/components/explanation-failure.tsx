import { useRef } from "react";

import { useFocusRescue } from "@/features/return-chart/hooks/use-focus-rescue";
import { describeExplanationFailure } from "@/features/return-chart/lib/explanation-view";
import type { ExplanationErrorCode } from "@/features/return-chart/lib/types";

import { explanationPrimaryButton } from "./explanation-controls";
import { ExplanationIcon } from "./explanation-icon";

export function ExplanationFailure({
  code,
  onRetry,
}: {
  code: ExplanationErrorCode;
  onRetry: () => void;
}) {
  const retryRef = useRef<HTMLButtonElement>(null);
  useFocusRescue(retryRef, true);

  return (
    <div className="border-line mt-3 flex flex-1 flex-col items-start justify-center gap-2 border-t px-2 py-3">
      <p role="status" className="flex items-center gap-2 text-lg/[26px] font-bold">
        <ExplanationIcon name="warning" size={20} />
        해설을 만들지 못했습니다
      </p>
      <p className="text-muted text-sm/[22px]">{describeExplanationFailure(code)}</p>
      <button
        ref={retryRef}
        type="button"
        onClick={onRetry}
        className={`${explanationPrimaryButton} mt-2`}
      >
        <ExplanationIcon name="retry" />
        다시 시도
      </button>
    </div>
  );
}
