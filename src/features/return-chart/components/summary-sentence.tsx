import { Fragment } from "react";

import { SERIES_META } from "@/features/return-chart/lib/constants";
import { buildSummaryItems, getPeriodLabel } from "@/features/return-chart/lib/display";
import type {
  DateRange,
  Period,
  PeriodChanges,
  RateHistoryResult,
} from "@/features/return-chart/lib/types";

import { ChangeValue } from "./change-value";
import { LoadingValue } from "./loading-value";
import { RatesSlot } from "./rates-slot";
import { SeriesKey } from "./series-key";

type SummarySentenceProps = {
  id: string;
  period: Period;
  windowRange: DateRange;
  ratesPromise: Promise<RateHistoryResult>;
  getChanges: (result: RateHistoryResult) => PeriodChanges | null;
};

/**
 * 첫 문장: 요약이자 범례이고 차트의 텍스트 대안이다 (UI-8, C6).
 * 숫자 자리만 Suspense라 문장 틀은 정적 HTML에 있다(LCP 후보, design 4절).
 */
export function SummarySentence({
  id,
  period,
  windowRange,
  ratesPromise,
  getChanges,
}: SummarySentenceProps) {
  return (
    <p
      id={id}
      className="mt-5 min-h-[166px] max-w-[30em] text-[22px]/8 font-medium tracking-[-0.015em] text-pretty lg:mt-6 lg:min-h-[92px] lg:text-[30px]/[42px]"
    >
      {getPeriodLabel(period)}간
      <span className="text-muted text-sm font-normal tracking-normal whitespace-nowrap lg:text-base">
        {" "}
        ({windowRange.start} ~ {windowRange.end})
      </span>{" "}
      {/* 키·주어·변동률은 한 덩어리로 줄바꿈하지 않는다. 덩어리 사이 공백에서만 줄이 바뀐다 (시안 2절) */}
      {SERIES_META.map(({ key, subject }, i) => (
        <Fragment key={key}>
          <span className="whitespace-nowrap">
            <SeriesKey series={key} placement="sentence" />
            {subject}{" "}
            <b className="font-bold tracking-[-0.01em] tabular-nums">
              <RatesSlot
                ratesPromise={ratesPromise}
                fallback={
                  <LoadingValue
                    bars={[{ id: "change", className: "h-[0.6em] w-[3.4em] align-[0.05em]" }]}
                  />
                }
              >
                {(result) => {
                  const item = buildSummaryItems(getChanges(result)).find((it) => it.key === key);
                  return item && <ChangeValue change={item.change} />;
                }}
              </RatesSlot>
            </b>
            {i < SERIES_META.length - 1 && ","}
          </span>{" "}
        </Fragment>
      ))}
      움직였습니다.
    </p>
  );
}
