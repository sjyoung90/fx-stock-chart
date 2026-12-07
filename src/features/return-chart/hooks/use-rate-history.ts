import { useState } from "react";

import { fetchUsdKrwRates } from "@/features/return-chart/api/frankfurter";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";

/**
 * 환율 Promise를 보관한다. 처음에는 서버가 넘긴 값(ADR-0004), "다시 시도" 때만 브라우저에서 받는다.
 * Promise를 상태에 둬 렌더마다 같은 참조를 use()에 넘긴다. 재시도 버튼은 실패 화면에만 있어 요청이 겹치지 않는다.
 */
export function useRateHistory(initialRatesPromise: Promise<RateHistoryResult>) {
  // RC-10: 마운트 때 값만 쓴다.
  const [ratesPromise, setRatesPromise] = useState(initialRatesPromise);

  function retry() {
    setRatesPromise(fetchUsdKrwRates(DATA_RANGE));
  }

  return { ratesPromise, retry };
}
