import { parseExplanationEvent } from "../explanation-events";

describe("parseExplanationEvent", () => {
  it.each([
    { type: "delta", text: " \n " },
    { type: "done", isMock: false, isTruncated: true },
    { type: "error", code: "timeout", message: "시간 초과", isRetryable: true },
  ])("정상 %p를 받으면 앱 이벤트로 변환한다", ({ type, ...data }) => {
    const parsed = parseExplanationEvent({ event: type, data: JSON.stringify(data) });

    expect(parsed).toEqual({ status: "event", event: { type, ...data } });
  });

  it("알 수 없는 이벤트를 받으면 JSON 해석 전에 건너뛴다", () => {
    expect(parseExplanationEvent({ event: "future", data: "{" })).toEqual({ status: "ignored" });
  });

  it.each([
    ["delta", "{"],
    ["delta", "null"],
    ["delta", "[]"],
    ["delta", "1"],
    ["delta", '{"text":""}'],
    ["delta", '{"text":42}'],
    ["done", '{"isMock":true}'],
    ["done", '{"isMock":"true","isTruncated":false}'],
    ["error", '{"isRetryable":true}'],
    ["error", '{"code":"timeout","isRetryable":true}'],
    ["error", '{"code":"timeout","message":"시간 초과","isRetryable":"true"}'],
  ])("%s의 데이터가 %s이면 계약 오류를 반환한다", (event, data) => {
    expect(parseExplanationEvent({ event, data })).toEqual({ status: "malformed" });
  });

  it("오류 코드가 허용 목록에 없으면 internal로 바꾼다", () => {
    const parsed = parseExplanationEvent({
      event: "error",
      data: '{"code":"__proto__","message":"새 오류","isRetryable":false}',
    });

    expect(parsed).toEqual({
      status: "event",
      event: { type: "error", code: "internal", message: "새 오류", isRetryable: false },
    });
  });
});
