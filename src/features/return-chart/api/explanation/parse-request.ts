import { PERIOD_DETAILS } from "@/features/return-chart/lib/constants";
import type { ExplanationRequest, Period } from "@/features/return-chart/lib/types";

import { SAMPLE_SYMBOLS } from "../sample-price-data";

export const MAX_REQUEST_BYTES = 1024;

function isPeriod(value: unknown): value is Period {
  return typeof value === "string" && Object.hasOwn(PERIOD_DETAILS, value);
}

function hasRequestFields(body: unknown): body is Record<keyof ExplanationRequest, unknown> {
  // ADR-0006: 사용자 숫자나 기타 키가 서버 재계산에 섞이지 않게 한다.
  return (
    typeof body === "object" &&
    body !== null &&
    !Array.isArray(body) &&
    Object.keys(body).length === 2 &&
    Object.hasOwn(body, "symbol") &&
    Object.hasOwn(body, "period")
  );
}

export function parseExplanationRequest(body: unknown): ExplanationRequest | null {
  if (!hasRequestFields(body) || !isPeriod(body.period)) return null;
  const symbol = SAMPLE_SYMBOLS.find(({ code }) => code === body.symbol);
  return symbol ? { symbol: symbol.code, period: body.period } : null;
}
