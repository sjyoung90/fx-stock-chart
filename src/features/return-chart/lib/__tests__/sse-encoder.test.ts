import { encodeSseEvent } from "../sse-encoder";
import type { ExplanationEvent } from "../types";

describe("encodeSseEvent", () => {
  const cases: [ExplanationEvent, string][] = [
    [
      { type: "delta", text: " 한글\n둘째 줄 " },
      'event: delta\ndata: {"text":" 한글\\n둘째 줄 "}\n\n',
    ],
    [
      { type: "done", isMock: true, isTruncated: false },
      'event: done\ndata: {"isMock":true,"isTruncated":false}\n\n',
    ],
    [
      { type: "error", code: "timeout", message: "시간 초과", isRetryable: true },
      'event: error\ndata: {"code":"timeout","message":"시간 초과","isRetryable":true}\n\n',
    ],
  ];

  it.each(cases)("%p 이벤트를 받으면 한 줄 JSON으로 인코딩한다", (event, wire) => {
    expect(encodeSseEvent(event)).toBe(wire);
  });
});
