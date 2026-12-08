import { useState } from "react";

import { fetchUsdKrwRates } from "@/features/return-chart/api/frankfurter";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";

type RateRequest = { ratesPromise: Promise<RateHistoryResult>; attempt: number };

/**
 * 환율 Promise를 보관한다. 처음에는 서버가 넘긴 값(ADR-0004), "다시 시도" 때만 브라우저에서 받는다.
 * Promise를 상태에 둬 렌더마다 같은 참조를 use()에 넘긴다. 재시도 버튼은 실패 화면에만 있어 요청이 겹치지 않는다.
 * attempt는 재시도 횟수다. 판 안 상태의 key로 써서 다시 실패하면 알림을 새로 그린다.
 */
export function useRateHistory(initialRatesPromise: Promise<RateHistoryResult>) {
  // RC-10: 마운트 때 값만 쓴다. Promise와 시도 번호는 함께 바뀌므로 한 상태로 둔다.
  const [request, setRequest] = useState<RateRequest>({
    ratesPromise: initialRatesPromise,
    attempt: 0,
  });

  function retry() {
    // 요청은 업데이터 밖에서 만든다. 업데이터는 StrictMode에서 두 번 불릴 수 있다.
    const ratesPromise = fetchUsdKrwRates(DATA_RANGE);
    setRequest((previous) => ({ ratesPromise, attempt: previous.attempt + 1 }));
  }

  return { ...request, retry };
}
