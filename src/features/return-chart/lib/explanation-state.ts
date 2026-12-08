import type { ExplanationAction, ExplanationState } from "./types";

export const INITIAL_EXPLANATION_STATE: ExplanationState = {
  phase: "idle",
  text: "",
  mode: null,
  isTruncated: false,
  errorCode: null,
};

export function reduceExplanation(
  state: ExplanationState,
  action: ExplanationAction,
): ExplanationState {
  const isActive = state.phase === "loading" || state.phase === "streaming";
  if (action.type === "start") {
    return isActive ? state : { ...INITIAL_EXPLANATION_STATE, phase: "loading", mode: state.mode };
  }
  if (!isActive) return state;

  switch (action.type) {
    case "open":
      return { ...state, mode: action.mode };
    case "delta":
      return { ...state, phase: "streaming", text: state.text + action.text };
    case "done":
      return {
        ...state,
        phase: "completed",
        mode: state.mode ?? (action.isMock ? "mock" : "openai"),
        isTruncated: action.isTruncated,
      };
    case "fail":
      return { ...state, phase: "error", errorCode: action.code };
    case "cancel":
      return { ...state, phase: "cancelled" };
  }
}
