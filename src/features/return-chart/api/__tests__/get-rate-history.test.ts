/** @jest-environment node */
import { cacheLife } from "next/cache";

import { DATA_RANGE } from "@/features/return-chart/lib/constants";
import type { RateHistoryResult } from "@/features/return-chart/lib/types";

import { fetchUsdKrwRates } from "../frankfurter";
import { getRateHistory } from "../get-rate-history";

jest.mock("next/cache", () => ({ cacheLife: jest.fn() }));
jest.mock("../frankfurter", () => ({ fetchUsdKrwRates: jest.fn() }));

const mockedFetch = jest.mocked(fetchUsdKrwRates);
const mockedCacheLife = jest.mocked(cacheLife);

describe("getRateHistory", () => {
  // restoreMocks는 spyOn만 되돌린다. 모듈 모킹의 호출 기록은 테스트마다 지운다.
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("데이터 범위 전체 환율을 요청해 결과를 그대로 돌려준다", async () => {
    const success: RateHistoryResult = {
      status: "success",
      points: [{ date: "2025-07-28", rate: 1385.45 }],
    };
    mockedFetch.mockResolvedValue(success);

    const result = await getRateHistory();

    expect(mockedFetch).toHaveBeenCalledWith(DATA_RANGE);
    expect(result).toEqual(success);
  });

  it("성공하면 가장 긴 캐시 수명(max)으로 정적 셸에 넣는다", async () => {
    mockedFetch.mockResolvedValue({
      status: "success",
      points: [{ date: "2025-07-28", rate: 1385.45 }],
    });

    await getRateHistory();

    expect(mockedCacheLife).toHaveBeenCalledTimes(1);
    expect(mockedCacheLife).toHaveBeenCalledWith("max");
  });

  it.each<[string, RateHistoryResult]>([
    ["빈 배열", { status: "empty" }],
    ["네트워크 실패", { status: "error", reason: "network" }],
    ["형식 오류", { status: "error", reason: "format" }],
  ])("%s이면 짧은 수명(seconds)으로 캐시해 요청 시점에 다시 받게 한다", async (_, failure) => {
    mockedFetch.mockResolvedValue(failure);

    const result = await getRateHistory();

    expect(result).toEqual(failure);
    expect(mockedCacheLife).toHaveBeenCalledTimes(1);
    expect(mockedCacheLife).toHaveBeenCalledWith("seconds");
  });
});
