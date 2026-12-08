import type { BreakdownDisplay, BreakdownRowKey } from "@/features/return-chart/lib/types";

import { ChangeValue } from "./change-value";
import { SeriesKey } from "./series-key";

const HATCH =
  "bg-[repeating-linear-gradient(135deg,transparent_0_2px,var(--muted)_2px_4px)] border border-muted";
const BAR_STYLE: Record<BreakdownRowKey, string> = {
  price: "bg-series-price",
  rate: "bg-series-rate",
  cross: HATCH,
  total: "bg-series-krw",
};
const ROW_HEIGHT = "min-h-[82px] lg:min-h-[52px]";
const TRACK_COLUMNS = "lg:ml-[204px] lg:mr-[112px]";

type BreakdownRowsProps = { display: BreakdownDisplay | null };

export function BreakdownRows({ display }: BreakdownRowsProps) {
  if (!display) {
    return (
      <div className="mt-3" aria-busy="true">
        <p role="status" className="sr-only">
          환율을 불러오는 중…
        </p>
        <div aria-hidden="true" className="motion-safe:animate-pulse">
          {Object.keys(BAR_STYLE).map((key) => (
            <div key={key} className={`${ROW_HEIGHT} border-line flex items-center border-b`}>
              <span className="bg-skeleton block h-3.5 w-full rounded" />
            </div>
          ))}
          <span className={`${TRACK_COLUMNS} bg-skeleton mt-1 block h-3.5 rounded`} />
        </div>
      </div>
    );
  }

  const { chart, rows } = display;
  return (
    <>
      <div role="list" aria-label="원화 수익률 구성" className="mt-3">
        {rows.map(({ key, name, detailLabel, detailValue, value }) => {
          const bar = chart?.bars.find((item) => item.key === key);
          return (
            <div
              key={key}
              role="listitem"
              className={`${ROW_HEIGHT} grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 pt-2 pb-1.5 lg:grid-cols-[188px_minmax(0,1fr)_96px] lg:py-0 ${key === "total" ? "border-foreground border-t-2" : "border-line not-first:border-t"}`}
            >
              <div className="flex items-center gap-2.5">
                {chart &&
                  (key === "cross" ? (
                    <span aria-hidden="true" className={`${HATCH} h-3.5 w-7 shrink-0 rounded-sm`} />
                  ) : (
                    <SeriesKey series={key === "total" ? "krw" : key} />
                  ))}
                <div>
                  <p className="text-[15px]/[22px] font-semibold">{name}</p>{" "}
                  <p className="text-muted text-[13px]/[18px]">
                    {detailLabel}
                    {detailValue && (
                      <>
                        {" "}
                        {detailValue.isMissing ? (
                          <ChangeValue change={detailValue} />
                        ) : (
                          detailValue.text
                        )}
                      </>
                    )}
                  </p>
                </div>
              </div>{" "}
              <span className="text-right font-bold tabular-nums lg:col-start-3 lg:row-start-1">
                <ChangeValue change={value} />
              </span>
              <div
                aria-hidden="true"
                className="relative col-span-full h-[22px] lg:col-span-1 lg:col-start-2 lg:row-start-1"
              >
                {chart && bar && (
                  <>
                    {chart.ticks.map((tick) => (
                      <span
                        key={tick.value}
                        className="bg-line absolute inset-y-0 w-px"
                        style={{ left: `${tick.positionPct}%` }}
                      />
                    ))}
                    <span
                      className={`${BAR_STYLE[key]} absolute top-1 h-3.5 min-w-1 rounded-[3px]`}
                      style={{
                        left: `min(${bar.startPct}%, calc(100% - 4px))`,
                        width: `${bar.widthPct}%`,
                      }}
                    />
                    <span
                      className="bg-foreground absolute inset-y-0 w-[1.5px] -translate-x-1/2"
                      style={{ left: `${chart.zeroPct}%` }}
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        className={`${TRACK_COLUMNS} text-muted relative h-[18px] text-xs/[18px] tabular-nums`}
      >
        {chart?.ticks.map((tick) => (
          <span
            key={tick.value}
            className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
            style={{ left: `${tick.positionPct}%` }}
          >
            {tick.label}
          </span>
        ))}
      </div>
    </>
  );
}
