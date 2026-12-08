import { act, renderHook } from "@testing-library/react";

import { fetchUsdKrwRates } from "@/features/return-chart/api/frankfurter";
import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";

import { useRateHistory } from "../use-rate-history";

jest.mock("@/features/return-chart/api/frankfurter", () => ({ fetchUsdKrwRates: jest.fn() }));

const fetchMock = jest.mocked(fetchUsdKrwRates);
const EMPTY: RateHistoryResult = { status: "empty" };

describe("useRateHistory", () => {
  it("처음에는 서버에서 받은 Promise를 그대로 돌려준다", () => {
    const initial = Promise.resolve(EMPTY);

    const { result } = renderHook(() => useRateHistory(initial));

    expect(result.current.ratesPromise).toBe(initial);
    expect(result.current.attempt).toBe(0);
  });

  it("retry를 부르면 브라우저에서 고정 범위를 다시 요청한 새 Promise로 바꾼다", () => {
    const retried = Promise.resolve(EMPTY);
    fetchMock.mockReturnValue(retried);
    const { result } = renderHook(() => useRateHistory(Promise.resolve(EMPTY)));

    act(() => result.current.retry());

    expect(fetchMock).toHaveBeenCalledWith(DATA_RANGE);
    expect(result.current.ratesPromise).toBe(retried);
  });

  it("retry를 부를 때마다 시도 번호가 1씩 늘어난다", () => {
    fetchMock.mockReturnValue(Promise.resolve(EMPTY));
    const { result } = renderHook(() => useRateHistory(Promise.resolve(EMPTY)));

    act(() => result.current.retry());
    act(() => result.current.retry());

    expect(result.current.attempt).toBe(2);
  });

  it("다른 initialRatesPromise로 다시 렌더링해도 진행 중인 Promise를 유지한다 (RC-10)", () => {
    const first = new Promise<RateHistoryResult>(() => {});
    const { result, rerender } = renderHook(({ initial }) => useRateHistory(initial), {
      initialProps: { initial: first },
    });

    rerender({ initial: Promise.resolve(EMPTY) });

    expect(result.current.ratesPromise).toBe(first);
  });
});
