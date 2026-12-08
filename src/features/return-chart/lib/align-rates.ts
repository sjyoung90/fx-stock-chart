import type { AlignedRate, IsoDate, RatePoint } from "./types";

/**
 * PRD Q2·DATE-3: 주가 날짜마다 그날 또는 그 이전의 가장 최근 환율을 쓴다. 이후 날짜 환율은 쓰지 않는다.
 * dates·rates 모두 날짜 오름차순이라 두 포인터로 한 번 훑는다. 이전 환율이 하나도 없으면 null.
 */
export function alignRates(dates: IsoDate[], rates: RatePoint[]): (AlignedRate | null)[] {
  let nextIndex = 0;
  let latest: RatePoint | null = null;

  return dates.map((date) => {
    while (nextIndex < rates.length && rates[nextIndex].date <= date) {
      latest = rates[nextIndex];
      nextIndex++;
    }
    return latest ? { rate: latest.rate, rateDate: latest.date } : null;
  });
}
