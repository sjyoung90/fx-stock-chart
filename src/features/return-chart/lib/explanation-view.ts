import { EXPLANATION_ERRORS } from "./explanation-errors";
import type { ExplanationErrorCode, ExplanationPhase, ExplanationState } from "./types";

export type ControlIcon = "spinner" | "check" | "warning" | "stop" | null;
export type ExplanationControl = {
  statusText: string;
  icon: ControlIcon;
  buttonLabel: string;
  buttonVariant: "primary" | "secondary";
  action: "start" | "cancel";
};

function control(
  statusText: string,
  icon: ControlIcon,
  buttonLabel: string,
  action: ExplanationControl["action"],
  buttonVariant: ExplanationControl["buttonVariant"] = "secondary",
): ExplanationControl {
  return { statusText, icon, buttonLabel, action, buttonVariant };
}

const CONTROLS: Record<ExplanationPhase, ExplanationControl> = {
  idle: control("", null, "AI 해설 생성", "start", "primary"),
  loading: control("해설을 준비하는 중…", "spinner", "중단", "cancel"),
  streaming: control("해설을 생성하는 중…", "spinner", "중단", "cancel"),
  completed: control("해설 생성이 끝났습니다", "check", "다시 생성", "start"),
  error: control("오류로 일부만 생성되었습니다", "warning", "다시 시도", "start"),
  cancelled: control("중단됨", "stop", "다시 생성", "start"),
};

export function getExplanationControl(state: ExplanationState): ExplanationControl | null {
  return state.phase === "error" && !state.text ? null : CONTROLS[state.phase];
}

export function describeExplanationEnd(
  state: ExplanationState,
): { kind: "truncated" | "error" | "cancelled"; text: string } | null {
  if (state.phase === "completed" && state.isTruncated) {
    return { kind: "truncated", text: "길이 제한으로 잘렸을 수 있습니다." };
  }
  if (state.phase === "error" && state.text) {
    const { cause } = EXPLANATION_ERRORS[state.errorCode ?? "internal"];
    return { kind: "error", text: `${cause} 받은 부분까지만 보입니다.` };
  }
  if (state.phase === "cancelled")
    return { kind: "cancelled", text: "생성을 중단했습니다. 받은 부분까지만 보입니다." };
  return null;
}

export function describeExplanationFailure(code: ExplanationErrorCode): string {
  const { cause, isRetryable } = EXPLANATION_ERRORS[code];
  return isRetryable ? `${cause} 잠시 뒤 다시 시도하세요.` : cause;
}
