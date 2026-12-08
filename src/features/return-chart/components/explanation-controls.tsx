import { useId, useRef } from "react";

import { useFocusRescue } from "@/features/return-chart/hooks/use-focus-rescue";
import type { ExplanationControl } from "@/features/return-chart/lib/explanation-view";

import { ExplanationIcon } from "./explanation-icon";

const buttonClass =
  "focus-visible:outline-foreground inline-flex h-11 touch-manipulation items-center gap-2 rounded-md text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2";
export const explanationPrimaryButton = `${buttonClass} bg-foreground text-surface px-[18px] enabled:hover:bg-muted disabled:bg-skeleton disabled:text-muted`;
const secondaryButton = `${buttonClass} border-foreground border-[1.5px] px-4 hover:bg-skeleton`;

type ExplanationControlsProps = {
  control: ExplanationControl;
  disabledReason?: string;
  onAction: () => void;
};

export function ExplanationControls({
  control,
  disabledReason,
  onAction,
}: ExplanationControlsProps) {
  const reasonId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const idle = !control.statusText;
  useFocusRescue(buttonRef, !idle);
  const variant = control.buttonVariant === "primary" ? explanationPrimaryButton : secondaryButton;
  const buttonIcon = idle ? "sparkle" : control.action === "cancel" ? "stop" : "retry";

  return (
    <>
      <p
        role="status"
        className={idle ? "sr-only" : "flex items-center gap-2 text-sm/5 font-semibold"}
      >
        {control.icon && <ExplanationIcon name={control.icon} />}
        {control.statusText}
      </p>
      <button
        ref={buttonRef}
        type="button"
        className={`${variant} ${idle ? "justify-self-start lg:col-span-2" : "justify-self-end"}`}
        disabled={Boolean(disabledReason)}
        aria-describedby={disabledReason ? reasonId : undefined}
        onClick={onAction}
      >
        <ExplanationIcon name={buttonIcon} />
        {control.buttonLabel}
      </button>
      {disabledReason && (
        <p id={reasonId} className="text-muted col-span-2 text-sm/[22px]">
          {disabledReason}
        </p>
      )}
    </>
  );
}
