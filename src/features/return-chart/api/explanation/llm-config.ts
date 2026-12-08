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

export function resolveLlmConfig(
  env: LlmEnv,
  mockQuery: string | null,
): Extract<LlmConfig, { mode: "mock" }> {
  const query = env.NODE_ENV === "production" ? null : mockQuery;
  // ADR-0005: 운영에서는 브라우저 입력이 시나리오를 바꾸지 못한다.
  const scenario =
    MOCK_SCENARIOS.find((value) => value === query) ??
    MOCK_SCENARIOS.find((value) => value === env.MOCK_SCENARIO) ??
    "normal";
  return { mode: "mock", scenario };
}
