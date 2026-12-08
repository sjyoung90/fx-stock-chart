import { INITIAL_EXPLANATION_STATE, reduceExplanation } from "../explanation-state";
import type { ExplanationAction, ExplanationPhase, ExplanationState } from "../types";

const ACTIONS: ExplanationAction[] = [
  { type: "start" },
  { type: "open", mode: "mock" },
  { type: "delta", text: " 뒤" },
  { type: "done", isMock: false, isTruncated: true },
  { type: "fail", code: "timeout" },
  { type: "cancel" },
];
const PHASES: [ExplanationPhase, (ExplanationPhase | null)[]][] = [
  ["idle", ["loading", null, null, null, null, null]],
  ["loading", [null, "loading", "streaming", "completed", "error", "cancelled"]],
  ["streaming", [null, "streaming", "streaming", "completed", "error", "cancelled"]],
  ["completed", ["loading", null, null, null, null, null]],
  ["error", ["loading", null, null, null, null, null]],
  ["cancelled", ["loading", null, null, null, null, null]],
];

describe("reduceExplanation", () => {
  const cases = PHASES.flatMap(([phase, expectations]) =>
    ACTIONS.map((action, index) => ({ phase, action, expected: expectations[index] })),
  );
  it.each(cases)(
    "$phase 상태에서 $action.type을 받으면 전이표를 따른다",
    ({ phase, action, expected }) => {
      const state: ExplanationState = {
        ...INITIAL_EXPLANATION_STATE,
        phase,
        text: "앞",
        mode: "mock",
      };

      const next = reduceExplanation(state, action);

      if (expected) expect(next.phase).toBe(expected);
      else expect(next).toBe(state);
    },
  );

  it("재생성을 시작하면 모드를 유지하고 텍스트·오류·잘림만 초기화한다", () => {
    const state: ExplanationState = {
      phase: "error",
      text: "이전",
      mode: "mock",
      isTruncated: true,
      errorCode: "timeout",
    };

    const next = reduceExplanation(state, { type: "start" });

    expect(next).toEqual({
      phase: "loading",
      text: "",
      mode: "mock",
      isTruncated: false,
      errorCode: null,
    });
  });

  it.each([false, true])(
    "모드를 모를 때 done.isMock이 %p이면 완료 이벤트에서 모드를 결정한다",
    (isMock) => {
      const state: ExplanationState = { ...INITIAL_EXPLANATION_STATE, phase: "loading" };

      const next = reduceExplanation(state, { type: "done", isMock, isTruncated: true });

      expect(next).toMatchObject({
        phase: "completed",
        mode: isMock ? "mock" : "openai",
        isTruncated: true,
        text: "",
      });
    },
  );

  it("응답 중 오류·취소·완료가 오면 받은 텍스트와 헤더 모드를 유지한다", () => {
    const state: ExplanationState = {
      ...INITIAL_EXPLANATION_STATE,
      phase: "streaming",
      text: "앞",
      mode: "mock",
    };
    const append = reduceExplanation(state, { type: "delta", text: " 뒤" });

    expect(append.text).toBe("앞 뒤");
    expect(reduceExplanation(append, { type: "fail", code: "timeout" })).toMatchObject({
      text: "앞 뒤",
      mode: "mock",
      errorCode: "timeout",
    });
    expect(reduceExplanation(append, { type: "cancel" })).toMatchObject({
      text: "앞 뒤",
      mode: "mock",
    });
    expect(
      reduceExplanation(append, { type: "done", isMock: false, isTruncated: false }),
    ).toMatchObject({ text: "앞 뒤", mode: "mock" });
  });
});
