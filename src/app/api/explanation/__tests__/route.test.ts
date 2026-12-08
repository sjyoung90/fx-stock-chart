/** @jest-environment node */
import { getRateHistory } from "@/features/return-chart/api/get-rate-history";
import { ECB_RATES } from "@/features/return-chart/lib/__tests__/fixtures/ecb-rates";

import * as route from "../route";

jest.mock("@/features/return-chart/api/get-rate-history", () => ({ getRateHistory: jest.fn() }));

describe("POST /api/explanation", () => {
  it("POST로 허용된 종목과 기간을 보내면 Mock SSE와 done을 반환한다", async () => {
    jest.replaceProperty(process, "env", { ...process.env, LLM_MODE: "mock" });
    jest.useFakeTimers();
    jest.mocked(getRateHistory).mockResolvedValue({ status: "success", points: ECB_RATES });
    const request = new Request("http://localhost/api/explanation?mock=normal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"symbol":"HLVR","period":"1y"}',
    });

    try {
      const response = await route.POST(request);
      const text = response.text();
      await jest.runAllTimersAsync();

      expect(Object.keys(route)).toEqual(["POST"]);
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("text/event-stream; charset=utf-8");
      expect(response.headers.get("X-LLM-Mode")).toBe("mock");
      await expect(text).resolves.toMatch(
        /event: done\ndata: \{"isMock":true,"isTruncated":false\}\n\n$/,
      );
    } finally {
      jest.useRealTimers();
    }
  });
});
