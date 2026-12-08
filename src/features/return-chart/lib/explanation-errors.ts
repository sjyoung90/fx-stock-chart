import type { ExplanationErrorCode, ExplanationEvent } from "./types";

function defineError(cause: string, isRetryable: boolean, httpStatus: number | null = null) {
  return { cause, isRetryable, httpStatus };
}

// 설계 7장: 업스트림 메시지 대신 앱이 정한 오류만 공개한다 (ADR-0006).
export const EXPLANATION_ERRORS: Readonly<
  Record<ExplanationErrorCode, ReturnType<typeof defineError>>
> = {
  invalid_request: defineError("요청 형식이 올바르지 않습니다.", false, 400),
  no_data: defineError("이 종목·기간은 해설할 데이터가 없습니다.", false, 422),
  rates_unavailable: defineError("서버가 환율을 불러오지 못했습니다.", true, 502),
  upstream_error: defineError("해설 서버에서 오류가 났습니다.", true),
  rate_limited: defineError("해설 요청이 많아 지금은 처리하지 못했습니다.", true),
  auth: defineError("해설 서버 설정에 문제가 있습니다.", false),
  timeout: defineError("해설 서버의 응답이 제때 오지 않았습니다.", true),
  incomplete: defineError("해설이 길이 제한에 걸려 내용을 받지 못했습니다.", true),
  internal: defineError("해설을 만드는 중 문제가 생겼습니다.", true, 500),
  network: defineError("해설 서버에 연결하지 못했습니다.", true),
  stream_interrupted: defineError("연결이 끊겨 해설이 중간에 멈췄습니다.", true),
};

export function toErrorEvent(
  code: ExplanationErrorCode,
): Extract<ExplanationEvent, { type: "error" }> {
  const { cause, isRetryable } = EXPLANATION_ERRORS[code];
  return { type: "error", code, message: cause, isRetryable };
}

export function isExplanationErrorCode(value: unknown): value is ExplanationErrorCode {
  return typeof value === "string" && Object.hasOwn(EXPLANATION_ERRORS, value);
}
