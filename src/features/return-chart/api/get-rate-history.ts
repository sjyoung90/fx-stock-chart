import { cacheLife } from "next/cache";

import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";

import { fetchUsdKrwRates } from "./frankfurter";

/**
 * 서버 전용. 클라이언트 컴포넌트에서 import하지 않는다(브라우저 재시도는 fetchUsdKrwRates를 직접 쓴다).
 * 인수가 없어 캐시 키는 함수 하나다.
 */
export async function getRateHistory(): Promise<RateHistoryResult> {
  "use cache";
  const result = await fetchUsdKrwRates(DATA_RANGE);

  // ADR-0004: 고정 범위의 과거 고시값이라 성공은 정적 셸에 오래 둔다. 실패·빈 배열은 seconds
  // (expire 1분)로 프리렌더에서 빼 요청 시점에 다시 받는다 (cacheLife.md "Prerendering behavior").
  if (result.status === "success") {
    cacheLife("max");
  } else {
    cacheLife("seconds");
  }
  return result;
}
