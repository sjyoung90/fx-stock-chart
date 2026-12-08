import type { ReactNode } from "react";

import { DATA_RANGE } from "@/features/return-chart/lib/constants";

function Note({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[56px_1fr] gap-3 lg:grid-cols-[64px_1fr]">
      <dt className="font-bold">{term}</dt>
      <dd className="text-muted max-w-[60ch]">{children}</dd>
    </div>
  );
}

/**
 * 출처·기준일·계산·시각 차이 주석. 서버 컴포넌트라 환율 상태와 상관없이 HTML에 항상 있다 (C5, C8, E4).
 * 기준일은 고정 범위 끝이다 (M1).
 */
export function SourceNotes() {
  return (
    <dl className="border-foreground mt-8 grid gap-x-10 gap-y-3 border-t-2 pt-4 text-sm lg:grid-cols-2">
      <Note term="주가">가상 종목(가상 회사명·티커)의 합성 데이터</Note>
      <Note term="환율">
        <strong className="text-foreground font-semibold">ECB 기준환율, Frankfurter 경유</strong> ·{" "}
        <span className="whitespace-nowrap">
          기준일{" "}
          <strong className="text-foreground font-semibold tabular-nums">{DATA_RANGE.end}</strong>
        </span>
      </Note>
      <Note term="계산">지수·변동률·분해·그래프 해석은 이 서비스가 계산함</Note>
      <Note term="시각 차이">
        환율은 유럽 시간 오후 4시 무렵 고시값, 주가는 미국 동부 시간 오후 4시 종가라 같은 날짜라도
        약 6시간 차이가 있습니다. 주가 날짜마다 그날이나 그 이전의 가장 최근 환율을 씁니다.
      </Note>
    </dl>
  );
}
