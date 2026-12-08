import { INITIAL_EXPLANATION_STATE } from "../explanation-state";
import {
  describeExplanationEnd,
  describeExplanationFailure,
  getExplanationControl,
} from "../explanation-view";
import type { ExplanationPhase, ExplanationState } from "../types";

function state(phase: ExplanationPhase, rest: Partial<ExplanationState> = {}): ExplanationState {
  return { ...INITIAL_EXPLANATION_STATE, phase, ...rest };
}

describe("해설 표시 모델", () => {
  it.each([
    ["idle", "", null, "AI 해설 생성", "start", "primary"],
    ["loading", "해설을 준비하는 중…", "spinner", "중단", "cancel", "secondary"],
    ["streaming", "해설을 생성하는 중…", "spinner", "중단", "cancel", "secondary"],
    ["completed", "해설 생성이 끝났습니다", "check", "다시 생성", "start", "secondary"],
    ["error", "오류로 일부만 생성되었습니다", "warning", "다시 시도", "start", "secondary"],
    ["cancelled", "중단됨", "stop", "다시 생성", "start", "secondary"],
  ] as const)(
    "%s 상태이면 시안의 상태 문장과 버튼을 반환한다",
    (phase, statusText, icon, buttonLabel, action, buttonVariant) => {
      expect(getExplanationControl(state(phase, { text: "받은 내용" }))).toEqual({
        statusText,
        icon,
        buttonLabel,
        action,
        buttonVariant,
      });
    },
  );

  it("오류 전에 받은 내용이 없으면 실패 칸만 사용한다", () => {
    const failure = state("error", { errorCode: "auth" });

    expect(getExplanationControl(failure)).toBeNull();
    expect(describeExplanationEnd(failure)).toBeNull();
    expect(describeExplanationFailure("auth")).toBe("해설 서버 설정에 문제가 있습니다.");
    expect(describeExplanationFailure("timeout")).toBe(
      "해설 서버의 응답이 제때 오지 않았습니다. 잠시 뒤 다시 시도하세요.",
    );
  });

  it("잘림·부분 실패·중단이 발생하면 해당 끝 줄을 반환한다", () => {
    expect(describeExplanationEnd(state("completed", { isTruncated: true }))).toEqual({
      kind: "truncated",
      text: "길이 제한으로 잘렸을 수 있습니다.",
    });
    expect(
      describeExplanationEnd(state("error", { text: "부분", errorCode: "stream_interrupted" })),
    ).toEqual({
      kind: "error",
      text: "연결이 끊겨 해설이 중간에 멈췄습니다. 받은 부분까지만 보입니다.",
    });
    expect(describeExplanationEnd(state("cancelled"))).toEqual({
      kind: "cancelled",
      text: "생성을 중단했습니다. 받은 부분까지만 보입니다.",
    });
    expect(describeExplanationEnd(state("completed"))).toBeNull();
    expect(describeExplanationEnd(state("loading"))).toBeNull();
  });
});
