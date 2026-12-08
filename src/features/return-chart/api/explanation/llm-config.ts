import type { MockScenario } from "@/features/return-chart/lib/types";

export type LlmEnv = Partial<
  Record<
    | "NODE_ENV"
    | "LLM_MODE"
    | "OPENAI_API_KEY"
    | "ALLOW_REAL_LLM"
    | "OPENAI_MODEL"
    | "OPENAI_MAX_OUTPUT_TOKENS"
    | "MOCK_SCENARIO",
    string
  >
>;
export type OpenAiConfig = { apiKey: string; model: string; maxOutputTokens: number };
export type LlmConfig =
  { mode: "mock"; scenario: MockScenario } | ({ mode: "openai" } & OpenAiConfig);
export const DEFAULT_OPENAI_MODEL = "gpt-6-luna";
export const DEFAULT_MAX_OUTPUT_TOKENS = 1200;

const MOCK_SCENARIOS: readonly MockScenario[] = ["normal", "slow-start", "mid-error", "truncated"];
const MODEL_NAME = /^[A-Za-z0-9._-]{1,64}$/;

export function resolveLlmConfig(env: LlmEnv, mockQuery: string | null): LlmConfig {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (
    env.LLM_MODE === "openai" &&
    apiKey &&
    (env.NODE_ENV !== "production" || env.ALLOW_REAL_LLM === "1")
  ) {
    const model = env.OPENAI_MODEL ?? DEFAULT_OPENAI_MODEL;
    const limit = Number(env.OPENAI_MAX_OUTPUT_TOKENS);
    return {
      mode: "openai",
      apiKey,
      model: MODEL_NAME.test(model) ? model : DEFAULT_OPENAI_MODEL,
      maxOutputTokens:
        Number.isInteger(limit) && limit >= 16 && limit <= 4000 ? limit : DEFAULT_MAX_OUTPUT_TOKENS,
    };
  }

  const query = env.NODE_ENV === "production" ? null : mockQuery;
  // ADR-0005: 운영에서는 브라우저 입력이 시나리오를 바꾸지 못한다.
  const scenario =
    MOCK_SCENARIOS.find((value) => value === query) ??
    MOCK_SCENARIOS.find((value) => value === env.MOCK_SCENARIO) ??
    "normal";
  return { mode: "mock", scenario };
}
