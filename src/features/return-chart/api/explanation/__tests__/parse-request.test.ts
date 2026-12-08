import { parseExplanationRequest } from "../parse-request";

describe("parseExplanationRequest", () => {
  it.each([
    { symbol: "HLVR", period: "1m" },
    { symbol: "BRMF", period: "3m" },
    { symbol: "CRVN", period: "6m" },
    { symbol: "HLVR", period: "1y" },
  ])("허용 목록의 종목·기간을 받으면 두 키를 반환한다", (body) => {
    expect(parseExplanationRequest(body)).toEqual(body);
  });

  it.each([
    null,
    false,
    [],
    {},
    { symbol: "HLVR" },
    { symbol: "HLVR", other: "1y" },
    { symbol: "HLVR", period: "1y", krwReturn: 0.12 },
    { symbol: "UNKNOWN", period: "1y" },
    { symbol: "HLVR", period: "2y" },
    { symbol: "HLVR", period: 12 },
    { symbol: "HLVR", period: "constructor" },
    JSON.parse('{"symbol":"HLVR","period":"1y","__proto__":{}}'),
  ])("형식이나 허용 목록을 벗어난 %p를 받으면 거부한다", (body) => {
    expect(parseExplanationRequest(body)).toBeNull();
  });
});
