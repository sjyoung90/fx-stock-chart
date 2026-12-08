import { EXPLANATION_ERRORS, isExplanationErrorCode, toErrorEvent } from "../explanation-errors";
import type { ExplanationErrorCode } from "../types";

const EXPECTED: Record<ExplanationErrorCode, [number | null, boolean]> = {
  invalid_request: [400, false],
  no_data: [422, false],
  rates_unavailable: [502, true],
  upstream_error: [null, true],
  rate_limited: [null, true],
  auth: [null, false],
  timeout: [null, true],
  incomplete: [null, true],
  internal: [500, true],
  network: [null, true],
  stream_interrupted: [null, true],
};

describe("해설 오류 계약", () => {
  it("정의된 코드를 받으면 오류 표의 상태와 앱 문구를 사용한다", () => {
    const codes = Object.keys(EXPECTED).filter(isExplanationErrorCode);

    expect(codes).toHaveLength(11);
    for (const code of codes) {
      const [httpStatus, isRetryable] = EXPECTED[code];
      const entry = EXPLANATION_ERRORS[code];
      expect(entry).toMatchObject({ httpStatus, isRetryable });
      expect(entry.cause).toMatch(/[가-힣]/);
      expect(toErrorEvent(code)).toEqual({
        type: "error",
        code,
        message: entry.cause,
        isRetryable,
      });
    }
  });

  it.each([null, 400, "toString", "__proto__", "unknown"])(
    "등록되지 않은 %p를 받으면 거부한다",
    (value) => {
      expect(isExplanationErrorCode(value)).toBe(false);
    },
  );
});
