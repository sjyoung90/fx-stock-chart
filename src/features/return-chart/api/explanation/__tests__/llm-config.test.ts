import { resolveLlmConfig, type LlmEnv } from "../llm-config";

describe("resolveLlmConfig", () => {
  it.each<[LlmEnv, string | null, string]>([
    [{}, null, "normal"],
    [{ NODE_ENV: "development", MOCK_SCENARIO: "mid-error" }, "slow-start", "slow-start"],
    [{ NODE_ENV: "development", MOCK_SCENARIO: "truncated" }, "unknown", "truncated"],
    [{ NODE_ENV: "production", MOCK_SCENARIO: "mid-error" }, "truncated", "mid-error"],
    [{ NODE_ENV: "production", MOCK_SCENARIO: "invalid" }, "slow-start", "normal"],
    [
      { NODE_ENV: "production", LLM_MODE: "openai", ALLOW_REAL_LLM: "1", OPENAI_API_KEY: "dummy" },
      "openai",
      "normal",
    ],
  ])("환경 %p와 쿼리 %p를 받으면 Mock %s를 반환한다", (env, query, scenario) => {
    expect(resolveLlmConfig(env, query)).toEqual({ mode: "mock", scenario });
  });
});
