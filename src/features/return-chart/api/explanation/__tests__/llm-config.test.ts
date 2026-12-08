import {
  DEFAULT_MAX_OUTPUT_TOKENS,
  DEFAULT_OPENAI_MODEL,
  resolveLlmConfig,
  type LlmEnv,
} from "../llm-config";

const OPENAI_ENV = { LLM_MODE: "openai", OPENAI_API_KEY: "dummy" };

describe("resolveLlmConfig", () => {
  it.each<[LlmEnv, string | null, string]>([
    [{}, null, "normal"],
    [{ NODE_ENV: "development", MOCK_SCENARIO: "mid-error" }, "slow-start", "slow-start"],
    [{ NODE_ENV: "development", MOCK_SCENARIO: "truncated" }, "unknown", "truncated"],
    [{ NODE_ENV: "production", MOCK_SCENARIO: "mid-error" }, "truncated", "mid-error"],
    [{ NODE_ENV: "production", MOCK_SCENARIO: "invalid" }, "slow-start", "normal"],
    [{ ...OPENAI_ENV, LLM_MODE: "mock", ALLOW_REAL_LLM: "1" }, "openai", "normal"],
    [{ ...OPENAI_ENV, OPENAI_API_KEY: "" }, null, "normal"],
    [{ ...OPENAI_ENV, OPENAI_API_KEY: "  " }, null, "normal"],
    [{ ...OPENAI_ENV, NODE_ENV: "production" }, "slow-start", "normal"],
    [{ ...OPENAI_ENV, NODE_ENV: "production", ALLOW_REAL_LLM: "true" }, null, "normal"],
  ])("환경 %p와 쿼리 %p를 받으면 Mock %s를 반환한다", (env, query, scenario) => {
    expect(resolveLlmConfig(env, query)).toEqual({ mode: "mock", scenario });
  });

  it.each<LlmEnv>([{ NODE_ENV: "development" }, { NODE_ENV: "production", ALLOW_REAL_LLM: "1" }])(
    "가드를 충족하는 환경 %p에서는 Mock 쿼리를 무시한다",
    (env) => {
      expect(resolveLlmConfig({ ...OPENAI_ENV, ...env }, "truncated")).toEqual({
        mode: "openai",
        apiKey: "dummy",
        model: DEFAULT_OPENAI_MODEL,
        maxOutputTokens: DEFAULT_MAX_OUTPUT_TOKENS,
      });
    },
  );

  it.each(["16", "4000"])("유효한 모델과 토큰 상한 %s를 사용한다", (limit) => {
    expect(
      resolveLlmConfig(
        { ...OPENAI_ENV, OPENAI_MODEL: "model_1.2-preview", OPENAI_MAX_OUTPUT_TOKENS: limit },
        null,
      ),
    ).toMatchObject({ model: "model_1.2-preview", maxOutputTokens: Number(limit) });
  });

  it.each(["", "15", "4001", "16.5", "NaN"])("잘못된 모델과 상한 %p에 기본값을 쓴다", (limit) => {
    expect(
      resolveLlmConfig(
        { ...OPENAI_ENV, OPENAI_MODEL: "model/invalid", OPENAI_MAX_OUTPUT_TOKENS: limit },
        null,
      ),
    ).toMatchObject({ model: DEFAULT_OPENAI_MODEL, maxOutputTokens: DEFAULT_MAX_OUTPUT_TOKENS });
  });
});
