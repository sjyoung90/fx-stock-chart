import { isIsoDate } from "@/features/return-chart/lib/date";
import type { DateRange, RateHistoryResult, RatePoint } from "@/features/return-chart/lib/types";

// 서버(getRateHistory)와 브라우저(재시도)가 함께 쓴다. 그래서 next/*를 import하지 않는다 (ADR-0004).

const RATES_ENDPOINT = "https://api.frankfurter.dev/v2/rates";
// 빌드의 캐시 채우기 제한(50초, use-cache.md "Build Hangs")보다 짧게 둔다.
const REQUEST_TIMEOUT_MS = 10_000;

class RateFormatError extends Error {}

/** analysis E1: v2 기본값은 여러 출처를 섞은 환율이라 ECB로 고정한다. */
export function buildRatesUrl(range: DateRange): string {
  const params = new URLSearchParams({
    base: "USD",
    quotes: "KRW",
    from: range.start,
    to: range.end,
    providers: "ecb",
  });
  return `${RATES_ENDPOINT}?${params}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRow(value: unknown): RatePoint {
  if (!isRecord(value)) throw new RateFormatError("행이 객체가 아니다");
  const { date, base, quote, rate } = value;
  if (!isIsoDate(date)) throw new RateFormatError("date가 YYYY-MM-DD 날짜가 아니다");
  if (base !== "USD" || quote !== "KRW") throw new RateFormatError("통화 쌍이 USD/KRW가 아니다");
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new RateFormatError("rate가 유한한 양수가 아니다");
  }
  return { date, rate };
}

/**
 * API-3: 외부 응답은 믿지 않는다. 형식이 틀리면 RateFormatError를 던진다.
 * analysis 2-3: 범위 시작일에 값이 없으면 그 이전 값이 첫 행으로 온다. 그래서 첫 행만 시작 이전을 허용한다.
 */
export function parseRatesResponse(body: unknown, range: DateRange): RatePoint[] {
  if (!Array.isArray(body)) throw new RateFormatError("응답이 배열이 아니다");

  const points = body.map(parseRow);
  points.forEach((point, i) => {
    if (i > 0 && point.date <= points[i - 1].date) {
      throw new RateFormatError("날짜가 오름차순이 아니거나 중복된다");
    }
    if (i > 0 && point.date < range.start) throw new RateFormatError("범위 시작 이전 행이 있다");
    if (point.date > range.end) throw new RateFormatError("범위 끝 이후 행이 있다");
  });
  return points;
}

/** 던지지 않는다. 실패는 결과 값으로 돌려준다 (E5, 10-error-handling.md "예상된 오류는 값으로"). */
export async function fetchUsdKrwRates(range: DateRange): Promise<RateHistoryResult> {
  let response: Response;
  try {
    response = await fetch(buildRatesUrl(range), {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return { status: "error", reason: "network" };
  }
  if (!response.ok) return { status: "error", reason: "http" };

  // 본문 받기와 해석을 나눈다. 받다가 끊기거나 시간이 넘으면 네트워크 오류, 해석이 안 되면 형식 오류다.
  let text: string;
  try {
    text = await response.text();
  } catch {
    return { status: "error", reason: "network" };
  }

  let points: RatePoint[];
  try {
    points = parseRatesResponse(JSON.parse(text), range);
  } catch {
    return { status: "error", reason: "format" };
  }
  return points.length === 0 ? { status: "empty" } : { status: "success", points };
}
