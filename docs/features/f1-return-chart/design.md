# 설계: F1 주가·환율·원화 환산 비교 차트

| 항목   | 내용                                                    |
| ------ | ------------------------------------------------------- |
| 계획   | ./plan.md (이슈 #2)                                     |
| 분석   | ./analysis.md                                           |
| 시안   | ./mockup.html                                           |
| ADR    | ../../adr/0004-prerender-rates-with-use-cache.md (승인) |
| 상태   | 승인 (2026-12-05)                                       |
| 작성일 | 2026-12-05                                              |

화면 수치·색 값·문구는 다시 적지 않는다. "시안 N절"은 `mockup.html` 끝 "화면 결정"의 절 번호다.

## 0. 위험 대조표 (G5)

| plan 위험 / analysis 경계 사례·설계에서 볼 것                       | 처리하는 절               | 처리 방식 요약                                                                                                      |
| ------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| plan: v2 응답 형식·출처가 v1과 다름 (analysis: v2 기본은 혼합 환율) | 4, 5 `frankfurter`        | E1대로 `providers=ecb` 고정 요청. 혼합 환율 경로 없음                                                               |
| plan: v2 이용 조건                                                  | 7, 8                      | E4 주석 문구(시안 3절 "주석")를 서버 컴포넌트 `SourceNotes`로 모든 상태에 고정                                      |
| plan: 끝 날짜에 따라 방향이 달라짐                                  | 5 `DATA_RANGE`            | E2 범위 상수 하나(2025-07-28 ~ 2026-07-28). 기간 창은 이 끝에서 거꾸로                                              |
| plan: 3M·6M 환율 변동이 0 근처                                      | 5 `format`                | E2로 사라짐(최소 ‖r‖ 1.18%). 그래도 보합 포맷 계약(NUM-5)과 규칙 1은 단위 테스트로 고정                             |
| plan: 합성 주가가 D2 시나리오를 못 보임                             | 5 `synthetic-series`, 9   | 기간 시작 거래일을 앵커로 두는 결정적 생성 함수. 실제 ECB 값으로 3종목 × 4기간 해석 규칙 12칸을 테스트로 고정 (9-4) |
| plan: 미국 거래일과 ECB 영업일 불일치, 범위 첫날 이전 환율 없음     | 5 `alignRates`, 9         | PRD Q2 한 함수. 실제 결측일(2025-12-26·2026-04-06·05-01)로 경계 테스트. 첫 거래일에 환율이 없으면 "데이터 없음"     |
| plan: 세 선이 겹치거나 색만으로 구분됨                              | 8                         | 시안 2절 선 위계(굵기·점선·끝 표식 모양) + 문장 안 키 + 날짜별 표                                                   |
| plan: 터치·키보드로 툴팁 열고 닫기 누락                             | 6 상호작용 표             | 덮는 툴팁 없이 고정 값 줄(시안 B1). 입력 4종 × 동작 4종을 빈칸 없이 채움                                            |
| plan: 차트 라이브러리 번들 → LCP                                    | 10, 질문 1                | SVG 직접 구현 추천(새 의존성 0). 라이브러리 후보 5개 비교                                                           |
| plan: F3 범위 축소로 PRD 문구 어긋남                                | 범위 밖                   | 메인 대화의 PRD v0.4 `docs/` PR이 처리한다. 설계는 D3 범위(상태 화면)를 그대로 구현한다                             |
| analysis 2-3: 범위 시작일에 값이 없으면 이전 값이 첫 행             | 5 `parseRatesResponse`    | 첫 행만 `from` 이전을 허용. 둘째 행부터 `from` 이전이거나 `to` 이후면 형식 오류                                     |
| analysis 2-3: 응답 형식 v1과 다름                                   | 5 `parseRatesResponse`    | 배열, 행마다 `date`(실제 날짜)·`base`=USD·`quote`=KRW·`rate`(유한 양수), 날짜 오름차순·중복 없음                    |
| analysis 2-3: 잘못된 요청이 `200 []`                                | 5, 7                      | E5: `200 []` → `empty`(재시도 없음). 네트워크·HTTP·형식 → `error`(재시도). 요청 값은 상수 + URL 테스트로 고정       |
| analysis 2-3: 첫 요청 0.9~1.6초 → LCP                               | 4, ADR-0004               | 서버 `use cache` + `cacheLife('max')`로 정적 셸에 넣음. 브라우저 요청은 재시도 때만                                 |
| analysis 2-3: 캐시·CORS 헤더                                        | 4                         | `access-control-allow-origin: *`라 브라우저 재시도 가능. HTTP 캐시(`max-age=86400`)는 브라우저 재시도에 그대로 씀   |
| analysis 2-3: ECB 고시 시각과 미국 장 마감                          | 7                         | 시안 3절 "시각 차이" 주석. 모든 상태에서 보임                                                                       |
| analysis 2-3: 합성 주가 고정 배열이면 약 770줄                      | 5, 10                     | 생성 함수 + 앵커 표(약 100줄)                                                                                       |
| analysis 2-3: 미국 거래일 달력                                      | 2, 5                      | 휴장일 목록은 샘플 출처(`api/sample-price-data.ts`) 안에만 둔다. 계산 코드는 주가 날짜 = 거래일로 본다              |
| analysis 3-2: 기간 시작일이 휴장일·주말                             | 5 `selectWindow`          | E3: 그날 또는 그 이전 가장 최근 거래일. 07-28 끝 1M(06-28 일) → 06-26                                               |
| analysis 3-2: 월 끝 날짜 빼기                                       | 5 `subtractMonths`        | 대상 월의 마지막 날로 자름(07-31 − 1M → 06-30, 03-31 − 1M → 02-28/29). 경계 테스트                                  |
| analysis 3-2: 고정 범위 첫 주가 날짜에 쓸 환율 없음                 | 5 `buildComparison`       | `null` → `ComparisonState` `empty`. 선택한 기간 창 기준으로 판정                                                    |
| analysis 3-2: 표시 자릿수에서 0                                     | 5 `toChangeDisplay`       | 부호·방향을 Intl `formatToParts` 한 곳에서 정해 "0.00%"(기호·부호 없음)와 방향이 어긋나지 않음                      |
| analysis 3-2: 종목·기간을 빠르게 바꿈                               | 4, 6                      | 종목·기간 전환은 요청이 없다(받은 환율로 다시 계산). 경쟁 조건 자체가 없음                                          |
| analysis 2-4: 차트 청크 분리 (fx-dashboard retro)                   | 10                        | 라이브러리를 쓰지 않아 분리할 큰 청크가 없음. `next/dynamic`을 쓰지 않는다                                          |
| analysis 2-4: "변동률 없음"을 뷰 필드로 (RC-8)                      | 5 `ChangeDisplay`         | `isMissing` 필드. 컴포넌트는 `null` 검사를 하지 않고 이 필드만 본다                                                 |
| 시안이 넘긴 항목: 차트 `aria-describedby`에 해석 라벨을 묶을지      | 8                         | 묶는다(첫 문장 + 해석 라벨). Tab으로 칩 → 차트로 가면 해석 라벨을 건너뛰기 때문                                     |
| 시안이 넘긴 항목: 종목·기간 URL 동기화                              | 6, 10                     | 하지 않음. PRD에 없고, `searchParams`는 런타임 API라 페이지가 정적 셸을 잃음                                        |
| 시안이 넘긴 항목: `theme-color`                                     | 2, 질문 5                 | `layout.tsx` `viewport.themeColor`를 라이트·다크 미디어로 새 `--background`에 맞춤(추천)                            |
| 시안이 넘긴 항목: 기존 토큰 값 변경(B2)                             | 2                         | `globals.css` 한 파일에서 값 변경 + 새 토큰 6개. 첫 화면 PR(PR3)에 넣는다                                           |
| 메인 대화 지적: 시안 BRMF 카드 "-7.30%"(하이픈)                     | 5 `formatPercent`, 질문 4 | 음수 부호를 U+2212 "−"로 통일. 시안 JS가 Intl 기본값(U+002D)을 그대로 써서 생긴 차이                                |
| 설계 중 발견: PC·모바일 배치 전환 중단점이 시안에 없음              | 질문 3                    | `lg`(64rem) 추천. 시안 PC 값은 콘텐츠 폭 992px에서만 실측됨                                                         |

## 1. 개요

- 서버 컴포넌트 `ReturnChartSection`이 제목·샘플 도장·주석을 그리고, 주가(샘플 출처, API-6)와 환율(`'use cache'`, ADR-0004)의 Promise를 클라이언트 경계 `ReturnComparison`에 넘긴다.
- `ReturnComparison`이 종목·기간 상태를 들고, 환율이 필요한 자리(카드 수익률, 첫 문장 숫자, 해석 라벨, 판 안, 표)마다 작은 `<Suspense>` + `use()`로 읽는다. 그래서 로딩 중에도 카드·칩을 누를 수 있다 (M5).
- 계산(기간 창, 환율 맞추기, 환산, 정규화, 변동률, 해석 규칙, 포맷, 차트 좌표)은 모두 `lib/` 순수 함수다 (RC-8, NUM-3).
- 차트는 의존성 없는 SVG 직접 구현을 추천한다(질문 1). 툴팁 대신 고정 값 줄(시안 B1)을 쓴다.
- PR 4개: 데이터 → 계산 → 화면(섹션·선택·문장·상태) → 화면(차트·표). 모두 `dev`에 들어간 뒤 `main` 승격 (D5).

## 2. 파일 구조

기능 폴더 이름은 `return-chart`(브랜치·plan 이름과 같다). 모든 파일은 kebab-case (NAME-1).

| 경로                                                            | 역할                                                                                                                     | PR  |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --- |
| `src/features/return-chart/lib/types.ts`                        | 도메인 타입만 (MOD-8)                                                                                                    | 1   |
| `src/features/return-chart/lib/constants.ts`                    | `DATA_RANGE`, `DEFAULT_SYMBOL`, `DEFAULT_PERIOD`, `PERIOD_DETAILS`, `PERIOD_OPTIONS`, `SERIES_META`, `INSIGHT_THRESHOLD` | 1   |
| `src/features/return-chart/lib/date.ts`                         | `YYYY-MM-DD` 문자열 날짜 유틸 (DATE-1·2)                                                                                 | 1   |
| `src/features/return-chart/lib/synthetic-series.ts`             | 앵커 사이를 잇는 결정적 합성 시계열 생성 (사칙연산·정수 연산만)                                                          | 1   |
| `src/features/return-chart/api/sample-price-data.ts`            | 가상 종목 3개(D11), 종목별 앵커·변동성·시드, 미국 휴장일 목록                                                            | 1   |
| `src/features/return-chart/api/price-source.ts`                 | 주가 출처 함수 계약 `getSymbolPrices` (API-6). 지금은 샘플을 돌려준다                                                    | 1   |
| `src/features/return-chart/api/frankfurter.ts`                  | v2 ECB 요청·응답 검증·결과 분류. 서버·브라우저 공용 (API-1·2·3)                                                          | 1   |
| `src/features/return-chart/api/get-rate-history.ts`             | `'use cache'` + 조건부 `cacheLife` 래퍼. 서버 전용                                                                       | 1   |
| `src/features/return-chart/lib/period-window.ts`                | 기간 → 날짜 범위, 범위 → 거래일 창 (E3, D14 일반화)                                                                      | 2   |
| `src/features/return-chart/lib/align-rates.ts`                  | 주가 날짜마다 그날 또는 이전 최근 환율 (PRD Q2, DATE-3)                                                                  | 2   |
| `src/features/return-chart/lib/comparison.ts`                   | 환산(NUM-3)·정규화·변동률(NUM-4)·화면 상태 도출                                                                          | 2   |
| `src/features/return-chart/lib/format.ts`                       | 숫자·날짜 포맷 (NUM-2·5, U+2212)                                                                                         | 2   |
| `src/features/return-chart/lib/insight.ts`                      | 그래프 해석 6규칙 (D13, 시안 4절)                                                                                        | 2   |
| `src/features/return-chart/lib/display.ts`                      | 요약 문장 항목, 값 줄, 표 행, 스크린리더 문구 조립                                                                       | 2   |
| `src/app/globals.css`                                           | 기존 토큰 5개 값 변경 + 새 토큰 6개 + `@theme inline` 연결 (B2, UI-2)                                                    | 3   |
| `src/app/layout.tsx`                                            | `export const viewport`에 `themeColor` 라이트·다크 (질문 5)                                                              | 3   |
| `src/app/page.tsx`                                              | 제목·설명 + `<ReturnChartSection />` (MOD-3)                                                                             | 3   |
| `src/features/return-chart/components/return-chart-section.tsx` | 서버. `<section>`·h2·샘플 도장·Suspense·주석, Promise 생성                                                               | 3   |
| `src/features/return-chart/components/source-notes.tsx`         | 서버. 주석 `dl` (E4, C5 주석, C8)                                                                                        | 3   |
| `src/features/return-chart/components/return-comparison.tsx`    | `"use client"` 경계. 종목·기간 상태, 하위 조합                                                                           | 3   |
| `src/features/return-chart/components/rates-slot.tsx`           | `Suspense` + `use(ratesPromise)` 렌더 함수 슬롯                                                                          | 3   |
| `src/features/return-chart/hooks/use-rate-history.ts`           | 환율 Promise 보관과 브라우저 재시도 (RC-10)                                                                              | 3b  |
| `src/features/return-chart/components/symbol-cards.tsx`         | 라디오 카드 그룹 (D12)                                                                                                   | 3   |
| `src/features/return-chart/components/change-value.tsx`         | 변동률 하나: ▲/▼ + 부호 숫자 또는 "–" + 숨긴 "값 없음" (UI-3·5, M6)                                                      | 3   |
| `src/features/return-chart/components/loading-value.tsx`        | 값 자리 로딩 막대(`aria-hidden`) + 숨긴 "불러오는 중". 카드·첫 문장·해석이 함께 쓴다                                     | 3   |
| `src/features/return-chart/components/series-key.tsx`           | 계열 키 SVG (문장 안 범례, 값 줄)                                                                                        | 3   |
| `src/features/return-chart/components/summary-sentence.tsx`     | 첫 문장(요약 + 범례, UI-8)                                                                                               | 3   |
| `src/features/return-chart/components/period-chips.tsx`         | 기간 칩 `aria-pressed` 그룹 (D12, M7)                                                                                    | 3   |
| `src/features/return-chart/components/insight-label.tsx`        | 그래프 해석 문장 (D13, M6)                                                                                               | 3   |
| `src/features/return-chart/components/board-loading.tsx`        | 판 안 로딩 (`role="status"`, `aria-busy`)                                                                                | 3b  |
| `src/features/return-chart/components/rate-error-state.tsx`     | 판 안 실패 + "다시 시도" (`role="alert"`)                                                                                | 3b  |
| `src/features/return-chart/components/rate-empty-state.tsx`     | 판 안 데이터 없음 (`role="status"`)                                                                                      | 3b  |
| `src/features/return-chart/lib/chart-geometry.ts`               | Y 눈금, X 눈금, 척도, 선 경로, 선 끝 이름표 배치, 가장 가까운 날짜                                                       | 4   |
| `src/features/return-chart/hooks/use-element-width.ts`          | `ResizeObserver`로 차트 폭 (RC-5: 브라우저 API 동기화)                                                                   | 4   |
| `src/features/return-chart/hooks/use-media-query.ts`            | `useSyncExternalStore` + `matchMedia` (PC·모바일 차트 배치)                                                              | 4   |
| `src/features/return-chart/components/chart-board.tsx`          | 고른 날짜 상태 + 값 줄 + 차트                                                                                            | 4   |
| `src/features/return-chart/components/value-readout.tsx`        | 값 줄 (`aria-hidden`)                                                                                                    | 4   |
| `src/features/return-chart/components/comparison-chart.tsx`     | 차트 조작 래퍼: 포인터·키보드 + 숨긴 live 영역 (그림은 `chart-plot`)                                                     | 4   |
| `src/features/return-chart/components/chart-plot.tsx`           | SVG 그림: 눈금·100 기준선·세 선·끝 표식·PC 선 끝 이름표·십자선 (`aria-hidden`, 12장)                                     | 4   |
| `src/features/return-chart/components/series-marker.tsx`        | 계열 선 스타일과 끝 표식. 문장 안 키·값 줄·차트가 함께 쓴다 (12장)                                                       | 4   |
| `src/features/return-chart/components/data-table.tsx`           | 날짜별 값 표 (`details`, 펼칠 때만 행을 그림)                                                                            | 5   |
| `src/test-utils/dom-events.ts`                                  | TEST-6 예외 도우미: `pointercancel`, `pointerType: "pen"`                                                                | 4   |
| `src/test-utils/layout-stubs.ts`                                | jsdom에 없는 `ResizeObserver`·`matchMedia`·`getBoundingClientRect` 대역                                                  | 4   |
| `src/test-utils/spoken-text.ts`                                 | `aria-hidden`을 뺀 읽기 문구. 접근 이름이 없는 문단(첫 문장·해석)을 시안 6절 문구와 비교                                 | 3   |
| `src/app/__tests__/page.test.tsx`                               | 고침: api 모듈 모킹(TEST-7), 섹션·도장·주석 존재, axe                                                                    | 3   |
| `docs/adr/0004-prerender-rates-with-use-cache.md`               | ADR (승인 2026-12-05)                                                                                                    | 1   |

`shared/`로 옮기는 것은 없다 (MOD-2). F2가 같은 기능 폴더를 쓸지는 F2 설계가 정한다.

## 3. 컴포넌트 구조

```
app/page.tsx                              [서버, 동기]
└─ main
   ├─ h1 · 설명 p                          (기존)
   └─ ReturnChartSection                  [서버, 동기] getSymbolPrices(DATA_RANGE)·getRateHistory() Promise 생성
      └─ section aria-labelledby
         ├─ h2 + 샘플 도장 p              (항상, C8)
         ├─ Suspense fallback={null}       (주가 Promise용. 샘플은 즉시 풀려 프리렌더에 들어감)
         │  └─ ReturnComparison            ["use client" 경계] use(pricesPromise), symbol·period, useRateHistory
         │     ├─ SymbolCards (radiogroup)
         │     │  └─ 카드 × 3: label > input radio + 회사명·티커
         │     │     └─ RatesSlot → ChangeValue          (fallback: 막대 + 숨긴 "불러오는 중")
         │     ├─ SummarySentence (p)
         │     │  └─ 계열 × 3: SeriesKey + 주어 + RatesSlot → ChangeValue
         │     ├─ div 판 (board)
         │     │  ├─ 판 머리줄: PeriodChips (group) · InsightLabel (p) → RatesSlot
         │     │  └─ div 판 안 (tabIndex=-1, 재시도 포커스 대상)
         │     │     └─ RatesSlot fallback=BoardLoading
         │     │        ├─ success → ChartBoard key=`${symbol}-${period}`
         │     │        │            ├─ ValueReadout (aria-hidden)
         │     │        │            └─ ComparisonChart (tabIndex=0 group, svg aria-hidden, live 영역)
         │     │        ├─ error   → RateErrorState (다시 시도)
         │     │        └─ empty   → RateEmptyState
         │     └─ RatesSlot fallback=null → success일 때만 DataTable (details)
         └─ SourceNotes                    [서버] dl (항상, C5·C8)
```

**`"use client"` 경계를 `ReturnComparison`에 두는 이유**

- 종목·기간 상태를 카드·첫 문장·칩·해석·판·표가 모두 읽는다. 이들의 가장 가까운 공통 조상이 `ReturnComparison`이다 (RC-1 "가장 작은 컴포넌트").
- 제목·샘플 도장·주석은 상태와 무관해 서버 컴포넌트로 경계 밖에 둔다. 클라이언트 JS에 들어가지 않고, 환율 상태와 무관하게 항상 HTML에 있다 (C8).
- 경계 아래 파일(`symbol-cards.tsx` 등)에는 `"use client"`를 따로 붙이지 않는다. 클라이언트 모듈이 import하면 클라이언트로 묶인다 (`01-app/01-getting-started/05-server-and-client-components.md`). 다른 서버 컴포넌트에서 직접 쓰게 되면 그때 붙인다.
- `ReturnChartSection`은 동기 서버 컴포넌트다. Promise를 `await`하지 않고 넘기므로 Jest에서 렌더할 수 있다 (ADR-0002: 비동기 서버 컴포넌트 미지원).

**DOM·Tab 순서**: 시안 6절 그대로다. 제목 → 샘플 도장 → 카드 그룹 → 첫 문장 → 기간 칩 → 그래프 해석 → (값 줄, `aria-hidden`) → 차트 → 표 → 주석. Tab 정지는 카드 그룹 1 → 칩 4 → 차트 1 → 표 펼치기 1(+ 펼친 표 상자 1). 실패 상태에서는 차트 대신 "다시 시도" 1. PC·모바일이 같은 DOM이고 배치만 CSS가 바꾼다 (M7).

## 4. 데이터 흐름

```
[빌드 / 요청]
ReturnChartSection
 ├─ getSymbolPrices(DATA_RANGE)            api/price-source.ts (API-6)
 │    └─ listWeekdays(DATA_RANGE, US_MARKET_HOLIDAYS) → buildBridgeSeries(...) × 3   (lib, 결정적)
 │    → Promise<SymbolPrices[]>
 └─ getRateHistory()                       api/get-rate-history.ts  'use cache'
      └─ fetchUsdKrwRates(DATA_RANGE)      api/frankfurter.ts
           GET https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW&from=2025-07-28&to=2026-07-28&providers=ecb
           → HTTP·JSON·형식 검증 (API-3) → RatePoint[] (API-2: 외부 타입은 이 파일 밖으로 안 나감)
           → RateHistoryResult  success | empty | error
      → success: cacheLife('max')  /  empty·error: cacheLife('seconds')
      → Promise<RateHistoryResult>

[브라우저, ReturnComparison]
use(pricesPromise) → SymbolPrices[]
useRateHistory(initialRatesPromise) → { ratesPromise, attempt, retry }
렌더마다 (RC-4, 상태로 만들지 않음):
  range  = resolvePeriodRange(period, DATA_RANGE.end)
  window = selectWindow(prices, range)          // E3, 환율 없이도 계산 → 첫 문장 날짜 괄호
  RatesSlot 안: deriveComparisonState(result, prices, range)
     → alignRates → krwPrice = price × rate (NUM-3) → index(시작=100) → changes (NUM-4)
     → success{view} | empty | error
  화면: toChangeDisplay(changes.*) · classifyInsight(changes) · buildReadout(row) · toTableRow(row)
        · chart-geometry(view.rows, width, compact)

[재시도]
"다시 시도" → retry() → setState(fetchUsdKrwRates(DATA_RANGE))   // 브라우저에서 직접, CORS *
            → 판 안 래퍼에 focus() → 모든 RatesSlot이 fallback(로딩) → 결과로 다시 그림
```

**캐싱·재검증 (API-5)**

| 대상              | 방식                                                                           | 근거 문서                                                                                |
| ----------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 환율 성공         | `'use cache'` + `cacheLife('max')` → 빌드 때 정적 셸에 들어감                  | `01-app/01-getting-started/08-caching.md` "Data-level caching", `cacheLife.md` 프리셋 표 |
| 환율 실패·빈 배열 | 같은 함수에서 `cacheLife('seconds')` → 프리렌더에서 빠지고 요청 시점 동적 구멍 | `cacheLife.md` "Conditional cache lifetimes", "Prerendering behavior"(`expire` 5분 미만) |
| 서버 → 클라이언트 | Promise를 prop으로 넘기고 `use()`로 읽음. `use()`를 부르는 곳마다 Suspense     | `06-fetching-data.md` "Streaming data with the use API", `02-guides/streaming.md`        |
| 주가 샘플         | 캐시 지시어 없음. I/O 없는 비동기 함수라 프리렌더 중에 풀림                    | `08-caching.md` "Streaming uncached data"(동기 작업은 프리렌더에서 끝남)                 |
| 브라우저 재시도   | `fetch` 기본값. Frankfurter `cache-control: max-age=86400`을 브라우저가 따름   | analysis 2-3 헤더 실측                                                                   |
| 종목·기간 전환    | 요청 없음. 받은 환율로 다시 계산                                               | -                                                                                        |

- LCP: 정상 경로에서는 첫 문장(LCP 후보)이 정적 HTML에 숫자까지 들어 있다. Suspense 경계는 값 자리만 감싸고, 문장 틀은 경계 밖이다 (`02-guides/streaming.md` "LCP": LCP 요소를 Suspense 밖에).
- 확인 방법: PR1·PR3에서 `pnpm build` 출력의 `/` 경로 표시와 `NEXT_PRIVATE_DEBUG_CACHE=1`(`use-cache.md` Troubleshooting)로 정적 셸에 들어갔는지 본다. 결과를 PR 본문에 적는다.
- 요청 시간 제한: `fetchUsdKrwRates`는 `AbortSignal.timeout(10_000)`을 쓴다. 넘으면 `error`(`network`). 빌드의 캐시 채우기 제한 50초보다 짧다 (`use-cache.md` "Build Hangs").

## 5. 타입과 공개 함수

### 5-1. 도메인 타입 (`lib/types.ts`)

```ts
/** YYYY-MM-DD. Date 객체로 바꾸지 않는다 (DATE-1). */
export type IsoDate = string;

export type SymbolCode = "HLVR" | "BRMF" | "CRVN"; // D11, TS-5
export type Period = "1m" | "3m" | "6m" | "1y";
export type SeriesKey = "price" | "rate" | "krw";

export type DateRange = { start: IsoDate; end: IsoDate };

export type StockSymbol = { code: SymbolCode; name: string };
export type PricePoint = { date: IsoDate; price: number };
export type RatePoint = { date: IsoDate; rate: number };
export type SymbolPrices = { symbol: StockSymbol; points: PricePoint[] };

export type RateFailureReason = "network" | "http" | "format";
export type RateHistoryResult =
  | { status: "success"; points: RatePoint[] } // points는 1개 이상, 날짜 오름차순
  | { status: "empty" } // 200 + [] (E5)
  | { status: "error"; reason: RateFailureReason }; // E5

export type AlignedRate = { rate: number; rateDate: IsoDate };

export type ComparisonRow = {
  date: IsoDate;
  price: number;
  rate: number;
  rateDate: IsoDate; // date와 다르면 이전 날짜 환율을 쓴 것 (값 줄 주석, 표 "12-24 환율")
  krwPrice: number;
  priceIndex: number; // 시작 거래일 = 100
  rateIndex: number;
  krwIndex: number;
};

export type PeriodChanges = {
  priceReturn: number | null; // 비율(0.05). NUM-4: 분모가 0·없음이면 null
  fxReturn: number | null;
  krwReturn: number | null;
};

export type ComparisonView = {
  window: DateRange; // 실제 시작 거래일(E3) ~ 끝 거래일
  rows: ComparisonRow[]; // 1행 이상
  changes: PeriodChanges;
};

export type ComparisonState =
  | { status: "success"; view: ComparisonView }
  | { status: "empty" } // 200 [] 또는 창 첫 거래일에 맞출 환율 없음 (E5)
  | { status: "error" };

export type Direction = "up" | "down" | "flat";
export type ChangeDisplay = { text: string; direction: Direction; isMissing: boolean }; // RC-8

export type InsightRule = "1" | "2a" | "2b" | "3a" | "3b" | "4a" | "4b" | "5a" | "5b" | "6";
export type Insight = { rule: InsightRule; label: string; reason: string };

export type PriceAnchor = { date: IsoDate; price: number };
```

### 5-2. 상수 (`lib/constants.ts`)

| 이름                | 값·내용                                                                                                      | 근거                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------- |
| `DATA_RANGE`        | `{ start: "2025-07-28", end: "2026-07-28" }`                                                                 | E2. 기준일(M1)도 `end` |
| `DEFAULT_SYMBOL`    | `"HLVR"`                                                                                                     | D11                    |
| `DEFAULT_PERIOD`    | `"1y"`                                                                                                       | PRD Q4                 |
| `PERIOD_DETAILS`    | `Record<Period, { months, label }>`. 기간 → 개월 수·라벨 조회(빠뜨리면 타입 오류), 라벨은 시안 3절 "기간 칩" | TS-5                   |
| `PERIOD_OPTIONS`    | `[{ period, months, label }]` 순서 1m·3m·6m·1y. `PERIOD_DETAILS`에서 순서대로 만든다                         | M4                     |
| `SERIES_META`       | 계열별 이름·주어(조사 포함, "환율은")·짧은 이름(시안 3절 문구), 그리는 순서(원화 환산 맨 위)                 | 시안 2절 선 위계       |
| `INSIGHT_THRESHOLD` | `0.005`                                                                                                      | D13 ε                  |

### 5-3. `lib/date.ts` (PR1)

| 함수                                                                        | 동작과 경계                                                                                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `isIsoDate(value: unknown): value is IsoDate`                               | `YYYY-MM-DD` 형식이고 실제 있는 날짜면 true. `2026-02-30`·`2026-7-1`·숫자는 false                                   |
| `subtractMonths(date: IsoDate, months: number): IsoDate`                    | 연·월을 정수로 계산하고 일은 대상 월 마지막 날로 자른다. 07-31−1→06-30, 2024-03-31−1→2024-02-29, 01-15−1→전년 12-15 |
| `getWeekday(date: IsoDate): number`                                         | 0(일)~6(토). `Date.UTC(y, m−1, d)`로 만든 뒤 `getUTCDay()` (문자열 파싱 금지, DATE-1)                               |
| `listWeekdays(range: DateRange, holidays: ReadonlySet<IsoDate>): IsoDate[]` | 범위 양 끝 포함, 토·일·휴일 제외, 오름차순. `start > end`면 `[]`                                                    |

### 5-4. `lib/synthetic-series.ts` (PR1)

| 함수                                                                                                                       | 동작과 경계                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createSeededRandom(seed: number): () => number`                                                                           | mulberry32. `Math.imul`·비트 연산만 써서 엔진과 무관하게 같은 수열. 반환값 `[0, 1)`                                                                                                                                                                                                                                              |
| `buildBridgeSeries(dates: IsoDate[], anchors: PriceAnchor[], options: { volatility: number; seed: number }): PricePoint[]` | 앵커 사이를 "선형 보간 + 양 끝이 0인 무작위 걸음"으로 잇는다. 무작위 걸음 한 칸 = (12개 균등 난수 합 − 6) × `volatility` × 구간 시작 값(사칙연산만). 앵커 날짜 값은 앵커 값 그대로 넣는다. 모든 값은 센트로 반올림. 앵커가 `dates`에 없거나, 오름차순이 아니거나, 첫·끝 앵커가 `dates`의 첫·끝이 아니면 `Error`(프로그래밍 오류) |

- `Math.exp`·`Math.log`·`Math.cos`를 쓰지 않는 이유: ECMAScript가 이 함수들의 정밀도를 구현에 맡겨(implementation-approximated) 엔진·버전에 따라 마지막 자리가 달라질 수 있다. 기간 변동률은 앵커가 정하므로 테스트가 경로 모양에 기대지 않지만, "매번 같은 값"(PRD 6장)을 구조로 보장한다.
- 앵커 값은 시안 스크립트의 앵커(기간 시작 거래일 2026-06-26·04-28·01-28·2025-07-28과 끝 2026-07-28, 모양용 중간 앵커)를 그대로 쓴다. 시안 3종목 × 4기간 결과표와 같은 해석 라벨이 나온다(9절 표). 변동성·시드는 구현 때 정하고, 하루 변동 상한 테스트(9절)로 모양을 묶는다. 기본 종목 HLVR은 1년 경로가 시작가·고점 대비 4% 넘게 내려가지 않는 테스트로도 묶는다(12장 "구현 중 변경").

### 5-5. `api/` (PR1)

**`api/sample-price-data.ts`** (상수만, 런타임 로직 없음)

- `SAMPLE_SYMBOLS: readonly StockSymbol[]` 순서 HLVR·BRMF·CRVN (시안 3절 "종목 카드" 순서 고정).
- `SAMPLE_SERIES_SPEC: Record<SymbolCode, { anchors: PriceAnchor[]; volatility: number; seed: number }>`.
- `US_MARKET_HOLIDAYS: ReadonlySet<IsoDate>`: 2025-09-01, 11-27, 12-25, 2026-01-01, 01-19, 02-16, 04-03, 05-25, 06-19, 07-03 (analysis 2-3 목록. 2026-12-05 설계 중 날짜 규칙으로 다시 확인: Good Friday 2026-04-03, 독립기념일 대체 07-03). 범위 안 거래일 252일.
- 달력을 여기 두는 이유: 거래일 달력은 샘플 출처만 필요하다. 실제 API로 바꾸면 응답 날짜가 곧 거래일이고, `lib/`는 "주가 날짜 = 거래일"로만 계산한다 (API-6).

**`api/price-source.ts`**

| 함수                                                         | 동작                                                                                                                                                      |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getSymbolPrices(range: DateRange): Promise<SymbolPrices[]>` | 주가 출처 계약 (API-6). 지금은 `listWeekdays` + `buildBridgeSeries`로 3종목을 만든다. `SAMPLE_SYMBOLS` 순서. 범위 밖 요청은 범위와 겹치는 날짜만 돌려준다 |

**`api/frankfurter.ts`** (서버·브라우저 공용. `next/*`를 import하지 않는다)

| 함수                                                               | 동작과 경계                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `buildRatesUrl(range: DateRange): string`                          | `https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW&from=…&to=…&providers=ecb`. 테스트가 이 문자열을 고정한다(제공자 오타가 `200 []`로 숨는 것을 막음)                                                                                                                                                                                                                                                                   |
| `parseRatesResponse(body: unknown, range: DateRange): RatePoint[]` | 배열이 아니면 형식 오류. 각 행: 객체, `isIsoDate(date)`, `base === "USD"`, `quote === "KRW"`, `rate`가 유한 양수. 날짜는 엄격한 오름차순(중복 없음). **첫 행만** `date < range.start` 허용(analysis 2-3: 시작일 값이 없으면 이전 값이 첫 행). 둘째 행부터 `range.start` 이전이거나 어느 행이든 `range.end` 이후면 형식 오류. 빈 배열은 `[]` 그대로. 형식 오류는 `RateFormatError`(이 파일 안 클래스, export하지 않음)를 던진다 |
| `fetchUsdKrwRates(range: DateRange): Promise<RateHistoryResult>`   | 절대 던지지 않는다. `fetch` 예외·시간 초과·본문 읽기 실패 → `error/network`. `!res.ok`(422 포함) → `error/http`. JSON 파싱 실패·`RateFormatError` → `error/format`. 본문은 `text()`로 받은 뒤 `JSON.parse`한다(받기와 해석을 나눔). 파싱 결과가 `[]` → `empty`. 나머지 → `success`                                                                                                                                             |

**`api/get-rate-history.ts`** (서버 전용)

| 함수                                           | 동작                                                                                                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getRateHistory(): Promise<RateHistoryResult>` | 함수 첫 줄 `'use cache'`. `fetchUsdKrwRates(DATA_RANGE)` 결과가 `success`면 `cacheLife('max')`, 아니면 `cacheLife('seconds')` (ADR-0004). 인수가 없어 캐시 키는 함수 ID 하나다 |

- 이 파일은 클라이언트 컴포넌트에서 import하지 않는다. 브라우저 재시도는 `frankfurter.ts`를 직접 쓴다.

### 5-6. 계산 (PR2)

**`lib/period-window.ts`**

| 함수                                                                                    | 동작과 경계                                                                                                                                                                                                                              |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resolvePeriodRange(period: Period, end: IsoDate): DateRange`                           | `{ start: subtractMonths(end, PERIOD_DETAILS[period].months), end }`. 달력 날짜일 뿐 거래일 보정은 하지 않는다                                                                                                                           |
| `selectWindow<T extends { date: IsoDate }>(points: T[], range: DateRange): T[] \| null` | `points`는 날짜 오름차순. 시작 = `range.start` 이하 가장 늦은 날짜(E3), 끝 = `range.end` 이하 가장 늦은 날짜. 시작보다 이른 데이터가 없거나(`range.start` < 첫 날짜) 시작 > 끝이면 `null`. D14(임의 시작·종료)도 이 함수 하나로 처리한다 |

**`lib/align-rates.ts`**

| 함수                                                                        | 동작과 경계                                                                                                                                                                                                    |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alignRates(dates: IsoDate[], rates: RatePoint[]): (AlignedRate \| null)[]` | `dates`·`rates` 모두 오름차순. 결과 길이 = `dates` 길이. 각 날짜에 그날 또는 그 이전 가장 최근 환율 (PRD Q2, DATE-3). 이전 환율이 하나도 없으면 `null`. 이후 날짜 환율은 쓰지 않는다. 두 포인터로 한 번 훑는다 |

**`lib/comparison.ts`**

| 함수                                                                                                        | 동작과 경계                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calculateReturn(start: number, end: number): number \| null`                                               | `end / start − 1`. `start`가 0이거나 유한수가 아니면 `null` (NUM-4). 반올림하지 않는다 (NUM-1)                                                                                                                                                                                |
| `buildComparison(prices: PricePoint[], rates: RatePoint[], range: DateRange): ComparisonView \| null`       | `selectWindow` → `alignRates`. 창이 `null`이거나, 창 첫 거래일 환율이 `null`이거나, 창 첫 주가·환율이 유한 양수가 아니면(지수 분모, NUM-4) `null`. 원화 환산 `price × rate`는 이 함수에서만 (NUM-3). 지수 = 값 ÷ 시작 값 × 100. `changes`는 창 첫·끝 행으로 `calculateReturn` |
| `deriveComparisonState(result: RateHistoryResult, prices: PricePoint[], range: DateRange): ComparisonState` | `error` → `error`, `empty` → `empty`, `success`면 `buildComparison`이 `null`일 때 `empty`(E5 "첫 주가 날짜에 맞출 환율 없음"), 아니면 `success`                                                                                                                               |

**`lib/format.ts`** (모든 포맷터는 모듈 최상위 `Intl.NumberFormat("ko-KR", …)` 인스턴스, NUM-2, NAME-7)

| 함수                                                    | 출력 예                                                  | 경계                                                                                                                                                                                                           |
| ------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `formatPercent(ratio: number): string`                  | `+28.52%`, `−7.30%`, `0.00%`                             | 퍼센트, 소수 둘째 자리, `signDisplay: "exceptZero"`. `formatToParts`의 `minusSign` 조각을 U+2212로 바꿔 이어 붙인다(질문 4). 반올림 뒤 0이면 부호 없음: −0.00001 → `0.00%`(“−0.00%” 아님), −0.00005 → `−0.01%` |
| `toChangeDisplay(ratio: number \| null): ChangeDisplay` | `{ text: "+28.52%", direction: "up", isMissing: false }` | `null` → `{ text: "–", direction: "flat", isMissing: true }`. 방향은 같은 `formatToParts` 결과의 부호 조각으로 정한다(NUM-5: 표시 반올림과 방향이 한 곳에서 나옴. `Math.round`를 따로 쓰지 않는다)             |
| `toDisplayedHundredths(ratio: number): number`          | `+0.50%` → `50`, `−7.30%` → `-730`                       | `formatPercent`와 같은 `formatToParts` 결과의 정수·소수 조각과 부호로 만든다. 해석 규칙의 판정용(PR 2 리뷰 ❓2)                                                                                                |
| `formatUsd(value: number): string`                      | `$183.00`                                                | 통화 USD, `narrowSymbol`                                                                                                                                                                                       |
| `formatRate(value: number): string`                     | `1,459.45`                                               | 소수 둘째 자리 고정. 단위 "원"은 쓰는 곳(값 줄)에서 붙인다(표 열 머리에 단위가 있음)                                                                                                                           |
| `formatKrw(value: number): string`                      | `266,997`                                                | 소수 0자리                                                                                                                                                                                                     |
| `formatIndex(value: number): string`                    | `122.0`                                                  | 소수 첫째 자리 고정                                                                                                                                                                                            |
| `formatAxisTick(value: number): string`                 | `100`                                                    | 소수 0자리. 차트 Y축 눈금 (NUM-2, PR 4, 12장)                                                                                                                                                                  |
| `formatDateWithWeekday(date: IsoDate): string`          | `2026-07-28 (화)`                                        | `getWeekday`                                                                                                                                                                                                   |
| `formatSpokenDate(date: IsoDate): string`               | `2026-07-28 화요일`                                      | live 영역 문구                                                                                                                                                                                                 |
| `formatMonthDay(date: IsoDate): string`                 | `12-24`                                                  | 표 "12-24 환율"                                                                                                                                                                                                |

**`lib/insight.ts`**

| 함수                                                       | 동작과 경계                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `classifyInsight(changes: PeriodChanges): Insight \| null` | 세 값 중 하나라도 `null`이면 `null`(화면 "–", M6). 시안 4절 규칙 1~6을 위에서부터 처음 맞는 것으로. 모든 판정(ε·부호·크기 비교)은 화면 표시값으로 한다: `toDisplayedHundredths`로 s·r·k와 `INSIGHT_THRESHOLD`를 0.01% 단위 정수로 바꿔 비교(12장 "구현 중 변경", PR 2 리뷰 ❓2). 경계: 표시 ‖r‖ = 0.50%는 규칙 1 아님(`<`), 2a는 k ≥ 0, 3a는 r > s(r = s는 3b), 4a는 k > 0, 5a는 k < 0. `reason`의 {s}·{r}·{k}는 `formatPercent` (시안 4절 근거 문구, 조사 "가/는") |

**`lib/display.ts`**

| 함수                                                               | 동작                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getPeriodLabel(period: Period): string`                           | `1년` 등 (`PERIOD_DETAILS`)                                                                                                                                                                                                                                                                                  |
| `buildSummaryItems(changes: PeriodChanges \| null): SummaryItem[]` | 계열 3개 `{ key, subject, change: ChangeDisplay }`. `null`(실패·빈 데이터)이면 세 값 모두 `isMissing`. 타입 `SummaryItem`은 이 파일에서 export                                                                                                                                                               |
| `buildReadout(row: ComparisonRow): Readout`                        | `{ dateText, cells: [{ key, name, valueText, indexText }], carryNote: string \| null, announcement: string }`. `rateDate !== date`면 `carryNote` = 시안 3절 "값 줄" 문구. `announcement` = 시안 6절 "값 줄" 스크린리더 문구. 이전 날짜 환율을 썼으면 끝에 `, ` + `carryNote`를 덧붙인다(PR 4에서 구현, 12장) |
| `toTableRow(row: ComparisonRow): TableRow`                         | `{ date, price, rate, carryLabel: string \| null, krwPrice }` (문자열). `carryLabel` 예 `12-24 환율`                                                                                                                                                                                                         |

### 5-7. 차트 좌표 (PR4, `lib/chart-geometry.ts`)

| 함수                                                                                                    | 동작과 경계                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buildYAxis(values: number[]): { min: number; max: number; ticks: number[] }`                           | 시안 2절 "Y축 눈금": 간격 후보 1·2·5·10·20·50, 눈금 4~6개, 100 항상 포함. 가장 작은 값이 눈금에 딱 맞으면 한 칸 아래를 더한다(선이 바닥에 붙지 않게, 시안 스크립트). 4개보다 적으면 위·아래로 번갈아 한 칸씩 늘린다. 값이 모두 100이면(보합) 98·99·100·101 (12장) |
| `buildXTicks(dates: IsoDate[], period: Period, isCompact: boolean): { index: number; label: string }[]` | 시안 2절 "X축 눈금" PC·모바일 규칙. 월 눈금은 그 달 첫 거래일, 주 눈금은 월요일(휴장이면 그 주 첫 거래일). 창 첫 날짜에는 두지 않는다(Y축 글자와 겹침, 시안 스크립트와 같음)                                                                                      |
| `createLinearScale(domain: [number, number], range: [number, number]): (value: number) => number`       | 도메인 폭 0이면 범위 가운데                                                                                                                                                                                                                                       |
| `buildLinePath(points: { x: number; y: number }[]): string`                                             | `M…L…` (소수 첫째 자리). 점 1개면 `M` 하나                                                                                                                                                                                                                        |
| `layoutEndLabels(ys: number[], minGap: number, maxY: number): number[]`                                 | 시안 2절 "선 끝 이름표": 위에서부터 간격이 `minGap` 미만이면 아래로 밀고, `maxY`를 넘으면 위로 되민다. 입력 순서대로 반환                                                                                                                                         |
| `findNearestIndex(offsetX: number, plotLeft: number, plotWidth: number, count: number): number`         | 0 ~ `count−1`로 자른다. `count`가 1이면 0                                                                                                                                                                                                                         |

### 5-8. 훅 (PR3·PR4)

| 훅                                                                                                                                                  | 동작                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useRateHistory(initialRatesPromise: Promise<RateHistoryResult>): { ratesPromise: Promise<RateHistoryResult>; attempt: number; retry: () => void }` | 첫 값을 `useState`로 고정(RC-10). `retry`는 `fetchUsdKrwRates(DATA_RANGE)`로 새 Promise를 만들어 상태에 넣고 `attempt`(재시도 횟수, 처음 0)를 1 늘린다. 둘은 함께 바뀌어 한 상태다. `attempt`는 판 안 실패 칸의 `key`다(6-2 재시도). Promise가 상태에 있어 렌더마다 같은 참조다(`use()` 요구 사항). 요청 경쟁이 없다(재시도 버튼은 실패 화면에만 있고 로딩 중에는 사라짐) |
| `useElementWidth(ref: RefObject<HTMLElement \| null>): number \| null`                                                                              | 첫 폭은 `useLayoutEffect`에서 칠하기 전에 바로 재고(12장), 그 뒤 변화는 `ResizeObserver`로 따른다. 측정 전(서버 렌더)은 `null` → 차트는 같은 높이의 빈 자리만 그린다(CLS 없음)                                                                                                                                                                                            |
| `useMediaQuery(query: string): boolean`                                                                                                             | `useSyncExternalStore`. 서버 스냅샷 `false`                                                                                                                                                                                                                                                                                                                               |

### 5-9. 컴포넌트 props (주요)

```ts
type ReturnComparisonProps = {
  pricesPromise: Promise<SymbolPrices[]>;
  initialRatesPromise: Promise<RateHistoryResult>; // RC-10: 마운트 때만 쓴다
};
type RatesSlotProps = {
  ratesPromise: Promise<RateHistoryResult>;
  fallback: React.ReactNode;
  children: (result: RateHistoryResult) => React.ReactNode;
};
type SymbolCardsProps = {
  symbols: SymbolPrices[];
  selected: SymbolCode;
  period: Period;
  ratesPromise: Promise<RateHistoryResult>;
  onSelect: (code: SymbolCode) => void;
};
type PeriodChipsProps = { selected: Period; onSelect: (period: Period) => void };
type ChartBoardProps = { view: ComparisonView; period: Period; describedBy: string };
type RateErrorStateProps = { onRetry: () => void };
type DataTableProps = { symbol: StockSymbol; period: Period; rows: ComparisonRow[] };
```

## 6. 상태와 상호작용

### 6-1. 상태 위치

| 상태                            | 위치                                          | 이유                                                                                                                                                              |
| ------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 선택 종목 `symbol`              | `ReturnComparison` `useState(DEFAULT_SYMBOL)` | 카드·문장·해석·판·표가 함께 읽는다                                                                                                                                |
| 선택 기간 `period`              | `ReturnComparison` `useState(DEFAULT_PERIOD)` | 카드 머리줄·카드 숫자·문장·칩·해석·판·표                                                                                                                          |
| 환율 Promise                    | `useRateHistory` (prop `initialRatesPromise`) | 서버 첫 값을 고정하고 재시도로만 바꾼다 (RC-10)                                                                                                                   |
| 고른 날짜 `{ index, source }`   | `ChartBoard` `useState`                       | 값 줄과 차트가 함께 읽는다. `ChartBoard`에 `key={`${symbol}-${period}`}`를 줘 종목·기간이 바뀌면 끝 날짜로 돌아간다(시안 7절). effect로 되돌리지 않는다 (RC-5)    |
| 표 펼침 `isOpen`                | `DataTable` `useState(false)`                 | 펼칠 때만 `tbody` 행을 그려 첫 HTML·DOM을 줄인다(1년 252행). 종목·기간이 바뀌어도 펼침은 유지                                                                     |
| 차트 폭, PC 여부                | `ComparisonChart` 훅                          | 브라우저 API 동기화 (RC-5 허용)                                                                                                                                   |
| 계산 결과(창, 뷰, 변동률, 해석) | 상태 아님. 렌더 중 계산                       | RC-4                                                                                                                                                              |
| URL(`?symbol=&period=`)         | 두지 않음                                     | PRD에 없다. `searchParams`는 런타임 API라 페이지가 Suspense 뒤로 가고 정적 셸을 잃는다(`08-caching.md` "Working with runtime APIs"). 범위 밖 기능을 더하지 않는다 |

`ChartBoard`의 `source`는 `"mouse" | "touch" | "pen" | "keyboard"`다. live 영역은 `source`가 마우스가 아닐 때만 `announcement`를 넣는다(시안 6절 "값 줄").

### 6-2. 상태 표 (G4)

요청은 "환율" 요청이다. 주가는 로컬 샘플이라 요청 상태가 없다. 모든 칸에서 제목·샘플 도장·주석(기준일 2026-07-28, M1)은 그대로 보인다(C8). 화면 모습은 시안 5절 "상태별 표시"와 시안 칸 번호(4·5·6절 칸 목록)를 따른다.

| 데이터 \ 요청 | 대기                                                                                                                                                                                          | 성공                                                                                                                                             | 실패                                                                                                                                           | 재시도                                                                                                                                                                                                                                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **없음**      | 첫 진입인데 빌드 때 환율을 못 받아 요청 시점에 다시 받는 중(ADR-0004 동적 구멍). 시안 "4. 로딩" 칸. 카드·칩은 누를 수 있고 선택 표시가 바로 바뀐다(M5). 값 자리마다 막대 + 숨긴 "불러오는 중" | `200 []` 또는 선택 창 첫 거래일에 맞출 환율 없음 → 시안 "6. 데이터 없음" 칸. 카드 수익률·문장 숫자·해석 라벨 "–" + 숨긴 "값 없음"(M6). 버튼 없음 | 네트워크·HTTP·형식 오류 → 시안 "5. 실패" 칸. "–" 표시는 데이터 없음과 같고 판 안에 "다시 시도". 카드·칩 누를 수 있음(누르면 "–"가 그대로 유지) | 실패 칸에서 "다시 시도" → 시안 "4. 로딩" 칸과 같은 모습. 포커스는 판 안 래퍼로 옮긴다(시안 5절 "다시 시도를 누르면"). 결과에 따라 정상·실패·데이터 없음 칸으로. 다시 실패하면 실패 칸을 `key={attempt}`로 새로 마운트해 `role="alert"` 요소가 새로 들어간다(숨겼던 알림을 다시 보이는 것만으로는 다시 읽지 않는 스크린리더가 있다, 12장) |
| **있음**      | 첫 진입, 정적 셸에 환율이 들어 있음 → 시안 "1. 정상" 칸이 바로 보인다. 로딩 모습은 나오지 않는다                                                                                              | 시안 "1·2·3" 칸. 종목·기간을 바꾸면 요청 없이 즉시 다시 계산                                                                                     | 생기지 않는다. 성공한 뒤에는 다시 요청하지 않는다(고정 범위, 자동 갱신 없음, plan 범위 밖). 같은 페이지에서 이 칸으로 가는 경로가 없다         | 생기지 않는다. "다시 시도"는 실패 칸에만 있다                                                                                                                                                                                                                                                                                            |

데이터 있음 + 특정 기간만 맞출 환율 없음(D14 임의 범위에서 가능)은 그 기간 창만 "데이터 없음" 칸으로 보인다. 지금의 고정 범위·실제 ECB 값에서는 생기지 않는다(모든 기간 시작 거래일에 ECB 값이 있음, 4절 실측).

### 6-3. 상호작용 표: 차트 (G4)

"열기" = 십자선·점 + 값 줄을 그 날짜로. "닫기" = 십자선을 지우고 값 줄을 끝 날짜로. 덮는 패널이 없어 닫기 버튼은 없다(시안 B1).

| 입력 \ 동작 | 열기                                                                                                                                               | 이동                                                                               | 닫기                                                                                                                                                                                                                                 | 취소                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| 마우스      | 차트 위로 움직이면(`pointermove`, `pointerType: "mouse"`) 가장 가까운 날짜. 누르면(`pointerdown`)도 그 날짜(시안 스크립트와 같음, 12장). 읽지 않음 | 움직이는 대로 갱신                                                                 | 차트 밖으로 나가면(`pointerleave`). 단, 차트에 포커스가 있으면 유지(키보드 사용 중일 수 있음). 클릭으로 포커스가 생겼으면 나가도 유지되고, 차트 밖을 누르면(`document` `pointerdown`, 입력 종류 무관)·포커스가 떠나면(`blur`) 닫힌다 | 하지 않음(마우스에는 취소 이벤트가 없다. 닫기와 같다)                                             |
| 터치        | 탭(`pointerdown`, `touch`)한 날짜. live 영역이 읽음                                                                                                | 가로로 끌면(`pointermove` + 누름) 갱신. `touch-action: pan-y`라 세로 끌기는 스크롤 | 차트 밖을 탭하면(`document` `pointerdown`, 차트 밖 대상). 선택이 있을 때만 구독                                                                                                                                                      | `pointercancel`(세로 스크롤이 시작됨) → 고른 날짜를 그대로 둔다. 스크롤 때문에 값이 사라지지 않게 |
| 펜          | 터치와 같다(`pointerdown`, `pen`). 펜을 띄운 채 움직이는 호버는 하지 않음                                                                          | 누른 채 끌면 갱신                                                                  | 차트 밖을 누르면                                                                                                                                                                                                                     | `pointercancel` → 고른 날짜 유지                                                                  |
| 키보드      | Tab으로 차트 진입만으로는 열지 않는다(값 줄은 끝 날짜). ←/→/Home/End를 처음 누르면 연다                                                            | ← → 하루씩, Home·End 처음·끝. 끝에서 더 가지 않음. live 영역이 읽음                | Tab으로 나가면(`blur`)                                                                                                                                                                                                               | Esc → 끝 날짜로 돌리고 포커스 링은 유지(시안 7절)                                                 |

### 6-4. 상호작용 표: 컨트롤

| 요소 \ 입력 | 마우스                                  | 터치                                    | 펜            | 키보드                                                                                                   |
| ----------- | --------------------------------------- | --------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| 종목 카드   | 클릭 → 선택. 비선택 호버 표시(시안 2절) | 탭 → 선택(`touch-action: manipulation`) | 마우스와 같다 | Tab 한 번으로 그룹 진입(선택 카드) → 화살표 4개로 이동하며 바로 선택(네이티브 라디오). 다시 Tab은 칩으로 |
| 기간 칩     | 클릭 → 선택, 포커스는 누른 칩에 남음    | 탭 → 선택                               | 마우스와 같다 | 칩마다 Tab 정지, Enter·Space로 선택                                                                      |
| 다시 시도   | 클릭 → 재시도                           | 탭 → 재시도                             | 마우스와 같다 | Tab 정지, Enter·Space                                                                                    |
| 표 펼치기   | 클릭 → 펼침·접힘                        | 탭 → 펼침·접힘                          | 마우스와 같다 | Enter·Space. 펼친 뒤 표 상자에 Tab 정지, 화살표로 스크롤                                                 |

열기·이동·닫기·취소 중 컨트롤에 없는 동작(열기·닫기는 표 펼치기만, 취소는 모든 컨트롤에서 하지 않음)은 표에 적지 않은 대신 여기서 밝힌다: 카드·칩·다시 시도는 "선택"만 하고 취소가 없다(되돌리려면 다른 카드·칩을 고른다). 로딩·실패·데이터 없음에서도 카드·칩 동작은 같다(M5).

## 7. 로딩, 오류, 빈 상태

| PRD·plan 요구                                     | 처리                                                                                                                                                                                                                                            |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 환율 로딩 (C7, D3)                                | 값 자리마다 `RatesSlot`의 fallback. 카드·문장은 막대 + 숨긴 "불러오는 중", 해석 라벨은 막대 두 개, 판 안은 `BoardLoading`(시안 3절 "로딩" 문구, `role="status"` `aria-busy="true"`). 높이는 정상과 같다(시안 2절, CLS). 펄스는 `motion-safe:`만 |
| 실패 + 재시도 (C7, E5, API-4)                     | `RateErrorState`: 시안 3절 "실패" 문구, `role="alert"`. 네트워크·HTTP·형식 모두 같은 문구. `reason`은 화면에 내지 않는다(테스트와 디버깅용)                                                                                                     |
| 데이터 없음 (C7, E5)                              | `RateEmptyState`: 시안 3절 "데이터 없음" 문구, `role="status"`, 버튼 없음                                                                                                                                                                       |
| 값 없음 (M6, NUM-4)                               | `ChangeDisplay.isMissing` → `ChangeValue`가 보이는 "–"(`aria-hidden`) + 숨긴 "값 없음". 해석 라벨도 이름표 "그래프 해석"은 남기고 라벨 자리만 "–"                                                                                               |
| 샘플 표시·환율 출처·기준일·계산 주석 (C8, E4, M1) | 서버 컴포넌트(`ReturnChartSection` 머리, `SourceNotes`)라 환율 상태와 무관하게 HTML에 항상 있다                                                                                                                                                 |
| 장 마감 시각 차이 주석 (C5, PRD Q2)               | `SourceNotes`의 "시각 차이" 항목. 이전 날짜 환율을 쓴 날은 값 줄 주석(`carryNote`)과 표 `carryLabel`로도 보인다                                                                                                                                 |
| 표 (M2)                                           | 정상에서만, 접힌 채로. 로딩·실패·데이터 없음에는 없다(시안 5절)                                                                                                                                                                                 |

## 8. 접근성

역할·속성·스크린리더 문구는 시안 6절을 그대로 구현한다. 설계에서 더 정한 것만 적는다.

| 항목                    | 결정                                                                                                                                                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 차트 `aria-describedby` | 첫 문장 id + 해석 라벨 id 두 개. Tab 순서가 칩 → 차트라 Tab만 쓰는 스크린리더 사용자는 해석 라벨(포커스 없음)을 건너뛴다. 차트에 들어올 때 결론을 함께 듣게 한다. id는 `useId`                                                                                  |
| 라디오 그룹 이름        | `role="radiogroup"` + `aria-labelledby` = 카드 그룹 머리줄. 머리줄 문구가 기간을 따라 바뀐다. `name`은 `useId`                                                                                                                                                  |
| 카드 접근 이름          | `label` 글자 그대로. 값 슬롯이 로딩이면 "… HLVR 불러오는 중", 실패면 "… HLVR 값 없음"(시안 6절)                                                                                                                                                                 |
| 음수 부호               | U+2212 "−". VoiceOver가 "마이너스"로 읽는지 마지막 PR에서 확인(아래 수동 확인). 하이픈(U+002D)은 읽지 않거나 "하이픈"으로 읽힐 수 있다                                                                                                                          |
| live 영역               | 차트 안 숨긴 `aria-live="polite"` 하나. 키보드·터치·펜으로 고를 때만 문구를 넣고, 마우스면 비운다. 보이는 값 줄은 `aria-hidden`이라 이전 날짜 환율 주석도 문구 끝에 함께 읽힌다(12장)                                                                           |
| 재시도 뒤 포커스        | "다시 시도" 버튼은 로딩으로 바뀌며 사라진다. 포커스를 잃지 않게 판 안 래퍼(`tabIndex={-1}`, 로딩·실패·정상 내내 유지되는 요소)로 옮긴다. 포커스 링은 시안 7절 기본 규칙인 바깥 링(2px, 간격 2px). 래퍼는 판 안쪽 여백 안에 있어 판 테두리에 잘리지 않는다(12장) |
| 로딩 막대               | `aria-hidden` + 숨긴 "불러오는 중". 판 안 로딩만 `role="status"`                                                                                                                                                                                                |
| 표                      | `details`/`summary`, `caption`, `th scope`. 펼칠 때만 행을 그리므로 접힌 표는 읽을 내용이 없다(원래도 접힌 내용은 읽지 않는다). 스크롤 상자 `role="region"` + `tabIndex={0}` + `aria-labelledby`=캡션(12장)                                                     |
| 회사명·티커             | `translate="no"` (시안 9절)                                                                                                                                                                                                                                     |
| 색 외 구분 (UI-3)       | 선: 굵기·점선·끝 표식 모양. 변동률: ▲/▼ + 부호 + `--rise`/`--fall`. 선택: 테두리 굵기 + 체크, 칩 채움 + 굵기 + `aria-pressed`. 고대비(forced-colors)에서는 칩 채움을 시스템 색 `Highlight`로 직접 칠한다(12장)                                                  |
| `jest-axe`가 못 잡는 것 | 색 대비(시안 1절에서 계산됨), 실제 읽기 순서·발음 → 수동 확인(9절)                                                                                                                                                                                              |

## 9. 테스트 계획

공통: TEST-3 한국어 "~하면 ~한다", TEST-5 역할 우선, TEST-7 컴포넌트·훅 테스트는 `api/` 모듈을 `jest.mock`(fetch 직접 모킹 금지). `api/` 테스트 파일은 `/** @jest-environment node */`로 Node의 `fetch`를 `jest.spyOn`한다. `RatesSlot`이 있어 렌더를 `await act(async () => render(...))`로 감싸 Suspense가 풀리기를 기다린다(12장 "구현 중 변경"). Suspense를 다시 거는 클릭(다시 시도)도 `act` 안에서 기다린다. 로딩 칸은 풀리지 않는 Promise로 만든다.

테스트 고정 환율: 2026-12-05 실측 ECB 값 `__tests__/fixtures/ecb-rates.ts`(테스트 전용). 경계 날짜 5개(2025-07-28 1385.45, 2026-01-28 1428.83, 2026-04-28 1476.89, 2026-06-26 1536.47, 2026-07-28 1459.45)와 결측일 앞뒤(2025-12-24 1448.24, 12-29, 2026-04-02, 04-07, 04-30, 05-04).

### 9-1. 완료 조건 → 테스트

| 완료 조건 / 경계 사례                | 검증 단위       | 테스트 파일                                                               | 검증 내용                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------ | --------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1 환산·정규화                       | lib             | `lib/__tests__/comparison.test.ts`                                        | `krwPrice = price × rate`, 첫 행 지수 100, 끝 행 지수 = (1+변동률)×100, 반올림 없음                                                                                                                                                                                                                                                                                   |
| C1 세 선 렌더                        | 컴포넌트        | `components/__tests__/chart-board.test.tsx`                               | 폭 대역(`layout-stubs`) 아래 `path` 3개와 끝 표식 3개. SVG `aria-hidden`                                                                                                                                                                                                                                                                                              |
| C1 좌표                              | lib             | `lib/__tests__/chart-geometry.test.ts`                                    | Y 눈금 100 포함·4~6개·간격 후보, X 눈금 기간·PC/모바일별, 이름표 밀기·되밀기, 가장 가까운 인덱스 자르기, 점 1개 경로                                                                                                                                                                                                                                                  |
| C2 툴팁(값 줄) 실제 값 — 마우스      | 컴포넌트        | `chart-board.test.tsx`                                                    | `userEvent.pointer`로 움직이면 값 줄이 그 날짜 달러·원/달러·원·지수. 차트 밖으로 나가면 끝 날짜. live 영역은 비어 있음                                                                                                                                                                                                                                                |
| C2 — 키보드                          | 컴포넌트        | `chart-board.test.tsx`                                                    | Tab 진입만으로는 끝 날짜, → / ← / Home / End 이동과 양 끝 자르기, live 영역 문구, Esc 끝 날짜 + 포커스 유지, Tab으로 나가면 끝 날짜                                                                                                                                                                                                                                   |
| C2 — 터치·펜·취소                    | 컴포넌트        | `chart-board.test.tsx`                                                    | `userEvent.pointer`(touch) 탭 → 열림 + live 문구, 차트 밖 탭 → 닫힘. `dom-events` 도우미로 `pen` 누름 → 열림, 펜 호버 → 열리지 않음, `pointercancel` → 유지 (TEST-6 예외)                                                                                                                                                                                             |
| C2 — 이전 날짜 환율 주석             | lib + 컴포넌트  | `lib/__tests__/display.test.ts`, `chart-board.test.tsx`                   | 2025-12-26 행 `carryNote` 문구와 `announcement` 끝의 주석(PR 4), 같은 날 값 줄에 주석 표시                                                                                                                                                                                                                                                                            |
| C3 기간 창                           | lib             | `lib/__tests__/period-window.test.ts`, `lib/__tests__/date.test.ts`       | 07-28 끝: 1M → 06-26(06-28 일요일, E3), 3M 04-28, 6M 01-28, 1Y 2025-07-28. 휴장일 시작(01-19 → 01-16). 범위 앞 데이터 없음 → `null`. 시작 > 끝 → `null`. 월 끝 자르기(07-31, 03-31 윤년·평년)                                                                                                                                                                         |
| C3 기본값·전환                       | 컴포넌트        | `components/__tests__/return-comparison.test.tsx`                         | 첫 화면 "1년" `aria-pressed=true`, 카드 머리줄 "1년", 칩 "3개월" 누르면 머리줄·카드 숫자·첫 문장 기간·해석이 바뀌고 포커스가 칩에 남음                                                                                                                                                                                                                                |
| C4 샘플 주가 (PR1)                   | api             | `api/__tests__/price-source.test.ts`                                      | 3종목 순서·이름, 날짜 = 거래일 252개(휴장일·주말 없음), 기간 시작 거래일·끝 값이 앵커와 같다(달러 주가 변동률 고정), 두 번 호출 결과가 같다(결정성), 모든 값 유한 양수, 하루 변동 ±8% 안, 종목마다 앵커가 아닌 날 3개 값 고정(PR 2), HLVR 1년 경로 시작가·고점 대비 낙폭 4% 안(PR 2)                                                                                  |
| C4 3종목 시나리오 (1Y) + 12칸 (PR2)  | lib (통합)      | `lib/__tests__/scenarios.test.ts`                                         | `getSymbolPrices` + 고정 환율 → `buildComparison` → `classifyInsight` 규칙이 9-4 표와 같다. 1Y: HLVR 3b(꾸준한 상승), BRMF 5a(손실 일부 방어), CRVN 3a(원화 수익 대부분이 환율). 변동률은 `formatPercent` 결과로 비교                                                                                                                                                 |
| C4 생성 함수                         | lib             | `lib/__tests__/synthetic-series.test.ts`                                  | 앵커 값 정확히 유지, 센트 반올림, 같은 시드 같은 수열, 다른 시드 다른 수열, 잘못된 앵커 → 오류                                                                                                                                                                                                                                                                        |
| C4 종목 전환                         | 컴포넌트        | `return-comparison.test.tsx`                                              | 카드 클릭·화살표로 선택이 바뀌고 첫 문장·해석·표 캡션이 그 종목으로. 카드 세 숫자와 머리줄은 그대로                                                                                                                                                                                                                                                                   |
| C5 날짜 맞추기 경계                  | lib             | `lib/__tests__/align-rates.test.ts`                                       | 같은 날 있음, ECB 휴일·미국 개장(2025-12-26 → 12-24, 2026-04-06 → 04-02, 05-01 → 04-30), 주말, 첫 날짜 이전 환율 없음 → `null`, 이후 날짜 환율을 쓰지 않음(미래 값만 있으면 `null`)                                                                                                                                                                                   |
| C5 첫 거래일 환율 없음 → 데이터 없음 | lib             | `comparison.test.ts`                                                      | `buildComparison` `null`, `deriveComparisonState` `empty`. 창 첫 주가·환율이 0·음수·비유한이어도 같다(NUM-4)                                                                                                                                                                                                                                                          |
| C5 주석                              | 컴포넌트        | `components/__tests__/source-notes.test.tsx`                              | "시각 차이" 문구, 출처·기준일·계산 문구. axe                                                                                                                                                                                                                                                                                                                          |
| C6 문장 포맷 0·음수·양수             | lib             | `lib/__tests__/format.test.ts`                                            | +0.2852 → `+28.52%`, −0.073 → `−7.30%`(U+2212, 하이픈 없음), 0 → `0.00%`, −0.00001 → `0.00%` + `flat`, −0.00005 → `−0.01%` + `down`, `null` → `–` + `isMissing`. 통화·환율·원·지수·날짜 포맷                                                                                                                                                                          |
| C6 요약 문장                         | 컴포넌트        | `components/__tests__/summary-sentence.test.tsx`                          | 정상 문장의 접근 텍스트가 시안 6절 예와 같다. ▲/▼·키 `aria-hidden`. 실패면 "값 없음" 세 개. axe                                                                                                                                                                                                                                                                       |
| C6 표                                | 컴포넌트        | `components/__tests__/data-table.test.tsx`                                | 접힌 상태 "날짜별 값 표 보기 (252일)", 펼치면 캡션·열 머리 4개·행 수, 이전 날짜 환율 칸 "12-24 환율". 접힌 상태에서 행 없음. axe                                                                                                                                                                                                                                      |
| D13 해석 규칙 (M8 규칙 1 포함)       | lib             | `lib/__tests__/insight.test.ts`                                           | 10갈래 각각 한 번 이상, 경계 ‖r‖ = ε·‖s‖ = ε, r = s(3b), k = 0(2a·4b·5b), 표시값 기준 판정(계산값 0.4999…%인 "+0.50%"는 규칙 1 아님, 표시상 같은 r·s는 3b, 0.00%로 보이는 k는 0), `null` 입력 → `null`, 근거 문구 포맷                                                                                                                                                |
| D13 해석 라벨 화면                   | 컴포넌트        | `components/__tests__/insight-label.test.tsx`                             | 정상 "그래프 해석: 라벨. 근거", 로딩 "불러오는 중", 실패 "값 없음". axe                                                                                                                                                                                                                                                                                               |
| C7 응답 검증·분류                    | api             | `api/__tests__/frankfurter.test.ts`                                       | URL 문자열 고정, 정상 → `success`, `200 []` → `empty`, 422 → `error/http`, fetch 예외 → `error/network`, 시간 초과 → `error/network`, 본문 읽기 실패 → `error/network`, JSON 아님 → `error/format`, 필드 누락·`base`/`quote` 다름·`rate` 0·음수·문자열·잘못된 날짜·내림차순·중복·둘째 행이 `from` 이전·`to` 이후 → `error/format`, 첫 행 `from` 이전 → 허용 (TEST-10) |
| C7 캐시 수명                         | api             | `api/__tests__/get-rate-history.test.ts`                                  | `next/cache` 모킹. `success` → `cacheLife("max")`, `empty`·`error` → `cacheLife("seconds")` (분기를 지우면 실패, TEST-10)                                                                                                                                                                                                                                             |
| C7 상태 표 각 칸                     | 컴포넌트        | `return-comparison.test.tsx`                                              | 6-2 표의 칸마다: 로딩(풀리지 않는 Promise) 막대·`status`, 로딩 중 카드 클릭 → 선택 바뀜(M5), 실패 `alert` + 다시 시도, 데이터 없음 `status` + 버튼 없음, 정상. 각 칸 axe                                                                                                                                                                                              |
| C7 재시도 경로                       | 컴포넌트        | `return-comparison.test.tsx`                                              | 실패 → "다시 시도" 클릭 → 로딩 + 포커스가 판 안 래퍼 → (모킹한 `fetchUsdKrwRates`가 성공) → 정상 / (실패) → 실패 다시. 클릭 → 화면 변화를 이 단위에서 한 번 (G6)                                                                                                                                                                                                      |
| C7 훅 (RC-10)                        | 훅              | `hooks/__tests__/use-rate-history.test.ts`                                | 첫 Promise 유지, `retry`가 새 Promise로 바꿈, 다른 `initialRatesPromise`로 rerender해도 진행 중 Promise를 유지                                                                                                                                                                                                                                                        |
| C8 모든 상태에서 샘플·출처·기준일    | 컴포넌트        | `components/__tests__/return-chart-section.test.tsx`                      | `getRateHistory`를 성공·빈 배열·실패·대기 Promise로 모킹한 네 경우 모두 "샘플 데이터 · 실제 시세 아님", "ECB 기준환율, Frankfurter 경유", "2026-07-28", 계산 주석이 있다. axe                                                                                                                                                                                         |
| C8·MOD-3 페이지                      | 페이지          | `src/app/__tests__/page.test.tsx`                                         | h1, h2 "주가·환율·원화 환산 비교", 섹션이 그려짐. axe                                                                                                                                                                                                                                                                                                                 |
| 카드·칩·변화 값 단위                 | 컴포넌트        | `symbol-cards.test.tsx`, `period-chips.test.tsx`, `change-value.test.tsx` | 라디오 이름·선택·화살표, `aria-pressed`, ▲/▼ `aria-hidden`·"값 없음". 각 axe (TEST-11)                                                                                                                                                                                                                                                                                |
| C9 모바일·PC                         | 수동            | -                                                                         | 9-3                                                                                                                                                                                                                                                                                                                                                                   |
| C10 커버리지 90%                     | CI              | `jest.config.ts` 기존 설정                                                | `lib/`·`api/` 파일마다 90%                                                                                                                                                                                                                                                                                                                                            |
| C11 axe·VoiceOver                    | 컴포넌트 + 수동 | 위 각 컴포넌트 테스트                                                     | 화면 컴포넌트마다 axe 하나. VoiceOver는 9-3                                                                                                                                                                                                                                                                                                                           |
| C12 LCP                              | 수동            | -                                                                         | 9-3                                                                                                                                                                                                                                                                                                                                                                   |
| C13 검사 통과                        | CI              | -                                                                         | `pnpm lint && pnpm typecheck && pnpm test && pnpm build`                                                                                                                                                                                                                                                                                                              |

### 9-3. 수동 확인

| 항목                               | 방법                                                                                                                                                                                                                                          | PR  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| 정적 셸에 환율이 들어갔는지        | `pnpm build` 출력에서 `/`가 정적(○ 또는 부분 프리렌더 표시)인지, `pnpm start` 후 "페이지 소스 보기"에 첫 문장 숫자가 있는지                                                                                                                   | 1·3 |
| 빌드 때 실패 → 요청 시점 로딩·실패 | Wi-Fi를 끄고 `pnpm build && pnpm start` → 브라우저에서 로딩 막대 뒤 실패 칸(오프라인이라 요청 시점에도 실패). 빌드가 실패하지 않아야 한다                                                                                                     | 3   |
| 재시도 → 정상                      | 위 상태에서 Wi-Fi를 켜고 "다시 시도" → 로딩 → 정상. DevTools Network "Slow 4G"로 로딩을 길게 본다                                                                                                                                             | 3   |
| 재시도 → 데이터 없음               | 위 실패 상태에서 DevTools Sources > Overrides로 `api.frankfurter.dev/v2/rates…` 응답을 `[]`로 바꾸고 "다시 시도"                                                                                                                              | 3   |
| 재시도 → 형식 오류                 | 같은 Overrides로 `[{"date":"2026-07-28","base":"USD","quote":"KRW","rate":"x"}]` → 실패 칸                                                                                                                                                    | 3   |
| 보합·규칙 1 모습                   | 실제 데이터에 없다(최소 ‖r‖ 1.18%). 실패 상태에서 Overrides로 시작·끝 환율이 같은 응답(예: 2025-07-28·2026-07-28 모두 1400)을 넣고 재시도 → 환율 "0.00%"(기호 없음), 해석 "환율 영향 작음"                                                    | 3   |
| 이전 날짜 환율 주석                | HLVR·1년에서 차트에 포커스 → Home 뒤 →로 2025-12-26까지(또는 마우스) → 값 줄 주석, 표 "12-24 환율"                                                                                                                                            | 4   |
| 모바일·PC (C9)                     | 375px(DevTools 기기 모드, 터치 에뮬레이션)와 1280px, 라이트·다크(OS 설정 또는 DevTools Rendering "prefers-color-scheme"). 시안 칸과 나란히 비교                                                                                               | 3·4 |
| 터치로 열고 닫기                   | 375px 터치 에뮬레이션 또는 실제 기기: 탭·가로 끌기·세로 스크롤·차트 밖 탭                                                                                                                                                                     | 4   |
| LCP (C12)                          | 배포 미리보기(없으면 `pnpm build && pnpm start`)에서 Lighthouse 모바일. LCP 요소가 첫 문장인지, 2.5초 이내인지. PR 본문에 숫자                                                                                                                | 3·4 |
| VoiceOver (C11, G12)               | 마지막 PR 머지 전 개발자가 macOS Safari·iOS Safari로 plan "머지 조건" 다섯 항목. 추가로 "−7.30%"가 "마이너스"로 읽히는지, 차트 진입 때 첫 문장 + 해석 라벨이 읽히는지, 재시도 뒤 포커스 위치. 로딩·실패·데이터 없음은 위 재현 방법으로 만든다 | 4   |

### 9-4. 3종목 × 4기간 해석 고정값

실제 ECB 값(2026-12-05 `curl`)과 시안 앵커로 계산했다. 시안 결과표와 같다. C4 테스트가 이 표를 고정한다.

| 종목 | 1개월 (s / r / k → 규칙)   | 3개월                      | 6개월                        | 1년                          |
| ---- | -------------------------- | -------------------------- | ---------------------------- | ---------------------------- |
| HLVR | +1.80 / −5.01 / −3.30 → 4b | +5.20 / −1.18 / +3.96 → 4a | +10.50 / +2.14 / +12.87 → 3b | +22.00 / +5.34 / +28.52 → 3b |
| BRMF | −1.30 / −5.01 / −6.25 → 6  | −3.60 / −1.18 / −4.74 → 6  | −7.40 / +2.14 / −5.42 → 5a   | −12.00 / +5.34 / −7.30 → 5a  |
| CRVN | −0.40 / −5.01 / −5.39 → 2b | +0.90 / −1.18 / −0.30 → 4b | −0.60 / +2.14 / +1.53 → 5b   | +0.80 / +5.34 / +6.18 → 3a   |

단위 %. 테스트는 표시 문자열이 아니라 규칙 ID와 `formatPercent` 결과를 비교한다. 규칙 1·2a는 여기서 나오지 않아 `insight.test.ts`에서만 검증한다 (M8).

## 9-2. PR 분할 (G10)

줄 수는 테스트·기능 문서·ADR 제외(GIT-4). analysis 2-5 추정에 D12·D13(카드·해석)과 시안 B(값 줄)를 더해 다시 잡았다.

| PR  | 브랜치                              | 포함                                                                                                                                                                 | 추정 줄 수 | 완료 조건                                    |
| --- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------- |
| 1   | `feat/2-return-chart` (지금 브랜치) | 기능 문서(plan·analysis·mockup·design) + ADR-0004, `types`·`constants`·`date`·`synthetic-series`·`sample-price-data`·`price-source`·`frankfurter`·`get-rate-history` | 270~360    | C4(생성)·C7(검증·분류·수명)·C10              |
| 2   | `feat/2-return-chart-calc`          | `period-window`·`align-rates`·`comparison`·`format`·`insight`·`display`                                                                                              | 280~370    | C1·C3·C4(12칸)·C5·C6(포맷)·D13               |
| 3   | `feat/2-return-chart-ui`            | `globals.css` 토큰, `layout.tsx` theme-color, `page.tsx`, 섹션·주석·`ReturnComparison`·`RatesSlot`·카드·변화 값·키·첫 문장·칩·해석 (실측 +643 / −16, 12장)           | 350~420    | C3·C4(전환)·C5(주석)·C6(문장)·C7(값 자리)·C8 |
| 3b  | `feat/2-return-chart-states`        | 판 안 상태 3종(`BoardLoading`·`RateErrorState`·`RateEmptyState`), `useRateHistory`, 다시 시도·포커스 이동 (실측 +161 / −6)                                           | 약 150     | C7(판 안·재시도)                             |
| 4   | `feat/2-return-chart-chart`         | `chart-geometry`, 폭·미디어 훅, `ChartBoard`·`ValueReadout`·`ComparisonChart`·`ChartPlot`, `test-utils` 2개 (실측 +636 / −47, 12장)                                  | 350~430    | C1·C2·C9·C12(참고값)                         |
| 5   | `feat/2-return-chart-table`         | `DataTable`(펼칠 때만 행)                                                                                                                                            | 약 80      | C6(표)·C11(VoiceOver)                        |

- 순서: 1 → 2 → 3 → 3b → 4 → 5, 한 줄. 2·3·3b·4·5는 앞 PR이 `dev`에 머지된 뒤 최신 `dev`에서 만든다(process "기능 문서 위치").
- PR 3은 분할 뒤에도 400줄을 넘지만 더 나누지 않는다(개발자 승인 2026-12-06, PR 3 리뷰 K1). 늘어난 줄은 Tailwind 클래스·SVG 속성이고, 더 나누면 화면을 검증할 수 없는 PR이 생긴다.
- PR3은 판 안 정상 자리에 차트가 아직 없다(빈 자리, 같은 높이). PR4가 채운다. `dev`에만 있고 승격하지 않으므로 사용자에게 보이지 않는다.
- PR3·PR4가 구현 중 400줄을 넘으면: PR3은 판 안 상태 3종을, PR4는 `DataTable`을 다음 PR로 뺀다(PR 5개). 빼는 경우 개발자에게 알린다.
- 기능의 마지막 PR(PR5. PR 4에서 `DataTable`을 뺐다, 12장)이 VoiceOver 머지 관문이다 (G12, plan "머지 조건").
- 승격: 모든 PR이 `dev`에 머지되고 배포 미리보기에서 C9·C12를 확인한 뒤 `dev` → `main` 승격 PR 하나 (D5, ADR-0003).

## 10. 검토한 대안

| 결정                    | 고른 방식                                                              | 대안                                                                                            | 고른 이유                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 차트 구현 (질문 1)      | **SVG 직접 구현** (새 의존성 0, 약 300줄: 좌표 lib 130 + 컴포넌트 170) | Recharts 3.11 (bundlephobia 전체 177KB gzip, redux toolkit·immer·victory-vendor 의존, CJS 있음) | 시안이 툴팁 대신 고정 값 줄, 선 끝 이름표 밀기, 끝 표식 모양, 터치 `pan-y`·`pointercancel` 유지, 키보드 Home/End·Esc, live 영역을 정했다. 라이브러리 기본 툴팁·범례를 거의 다 끄고 다시 만들어야 해 줄 수 이득이 작고 번들은 크게 는다. Recharts는 SVG에 자체 `role`·`tabindex`를 넣어 시안 6절 구조(래퍼 하나만 포커스, SVG `aria-hidden`)와 충돌한다 |
|                         |                                                                        | visx (`@visx/shape` 10.7KB gzip + scale·group, `@visx/vendor`로 d3를 CJS로 감쌈)                | 가장 가볍고 접근성 제어도 자유롭지만, 쓰는 것은 척도·경로뿐이라 lib 함수 몇 개(위 130줄)로 대신된다. 패키지 3~4개 추가 대비 이득이 작다                                                                                                                                                                                                                |
|                         |                                                                        | Chart.js 4.6 (70.6KB gzip, canvas), uPlot 1.6 (21.9KB gzip, canvas)                             | canvas는 DOM이 없어 jsdom에서 그림·포인터를 테스트할 수 없고(C2 컴포넌트 테스트 불가), 접근성은 전부 바깥에서 따로 만들어야 한다                                                                                                                                                                                                                       |
|                         |                                                                        | TradingView lightweight-charts 5.3 (61.9KB gzip, canvas, ESM 전용 `.mjs`)                       | canvas 문제에 더해 ESM 전용이라 `transformIgnorePatterns` 설정이 필요하고(ADR-0002), 라이선스상 TradingView 표기 링크가 필요하다                                                                                                                                                                                                                       |
| 환율 받는 위치 (질문 2) | 서버 `use cache` + 정적 셸, 재시도만 브라우저 (ADR-0004)               | 브라우저 훅만 / 서버 매 요청 / 레포 스냅샷                                                      | ADR-0004 표. 첫 문장이 숫자까지 HTML에 있어 LCP에서 Frankfurter 지연(0.9~1.6초)이 빠진다. fx-dashboard F2의 SVG + 서버 프리렌더 조합이 모바일 LCP 2.03초였다                                                                                                                                                                                           |
| 서버 → 클라이언트 전달  | Promise prop + 값 자리마다 작은 Suspense + `use()`                     | 서버에서 `await` 후 값 prop / 클라이언트 트리 전체를 Suspense 하나로                            | `await` 방식은 동기 서버 컴포넌트를 깨(Jest 불가, ADR-0002) 로딩 중 카드를 누를 수 없다(M5). Suspense 하나면 fallback과 본문이 다른 트리라 결과가 오는 순간 카드 포커스·선택이 사라진다. 값 자리만 감싸면 카드·칩이 경계 밖이라 포커스와 선택이 유지된다                                                                                               |
| 실패 캐시 수명          | `cacheLife('seconds')`                                                 | 던지기 / `minutes`                                                                              | `use cache` 안에서 던질 때 빌드 동작이 문서에 없다(빌드 실패 가능성). `minutes`는 `expire` 1시간이라 실패가 정적 셸에 구워져 첫 화면이 실패로 나간다. `seconds`는 프리렌더에서 빠져 요청 시점에 다시 받는다                                                                                                                                            |
| 합성 주가               | 결정적 생성 함수(앵커 + 시드, 사칙연산) 약 100줄                       | 날짜별 고정 배열 약 770줄 (analysis 2-5)                                                        | 시나리오는 기간 시작 거래일 앵커가 정확히 정한다. 배열은 GIT-4를 혼자 넘기고, 앵커를 바꾸면 전체를 다시 만들어야 한다. 사칙연산만 써서 엔진 차이 없이 매번 같은 값(PRD 6장)                                                                                                                                                                            |
| 거래일 달력 위치        | 샘플 출처(`api/sample-price-data.ts`)                                  | `lib/` 공용 달력                                                                                | 계산은 "주가 날짜 = 거래일"만 알면 된다. 실제 API로 바꾸면 달력이 필요 없어진다 (API-6)                                                                                                                                                                                                                                                                |
| 기간 창 함수            | `selectWindow(points, range)` 임의 범위                                | `selectWindow(points, period)` 프리셋 전용                                                      | D14(후속 #3)에서 시작·종료를 직접 고르면 `range`만 바꿔 넘긴다                                                                                                                                                                                                                                                                                         |
| 음수 부호 (질문 4)      | `formatToParts`로 `minusSign`만 U+2212로                               | Intl 기본 하이픈 그대로 / 문자열 치환 `replace("-", "−")`                                       | plan·analysis·시안 문구가 모두 "−"다. 하이픈은 숫자 글꼴에서 짧고 스크린리더가 다르게 읽을 수 있다. 문자열 치환은 통화·날짜 같은 다른 하이픈을 건드릴 수 있어 부호 조각만 바꾼다(NUM-2 Intl 사용은 유지)                                                                                                                                               |
| 방향(▲/▼) 판정          | 같은 `formatToParts`의 부호 조각                                       | `Math.round(r × 10000)` (시안 스크립트)                                                         | `Math.round`는 음수 .5를 0 쪽으로, Intl은 0에서 먼 쪽으로 반올림해 −0.00005에서 "−0.01%"인데 보합으로 판정되는 어긋남이 생긴다 (NUM-5)                                                                                                                                                                                                                 |
| 툴팁                    | 고정 값 줄 (시안 B1)                                                   | 커서 옆 상자 / 모바일 덮는 패널                                                                 | 시안 결정. 모바일 닫기 문제(plan 위험)가 구조적으로 없다                                                                                                                                                                                                                                                                                               |
| URL 동기화              | 하지 않음                                                              | `searchParams` / 클라이언트 `history.replaceState`                                              | PRD에 없다(범위 추가 금지). `searchParams`는 페이지를 동적으로 만들어 정적 셸·LCP를 잃는다. `replaceState`만 쓰는 방식은 가능하지만 공유·뒤로 가기 요구가 생기면 그때 제안한다                                                                                                                                                                         |
| 표 행 렌더              | 펼칠 때만 그림                                                         | 항상 그림 (`details`가 숨김)                                                                    | 1년 252행 × 5노드 ≈ 1,260 DOM 노드를 첫 HTML에서 뺀다(LCP·DOM 크기). 접힌 내용은 원래 읽히지 않아 접근성 손실이 없다. 브라우저 "페이지에서 찾기"가 접힌 표를 찾지 못하는 것은 감수                                                                                                                                                                     |
| 차트 첫 렌더            | 폭 측정 뒤 그림(그 전에는 같은 높이 빈 자리)                           | 고정 `viewBox` + `preserveAspectRatio="none"`                                                   | 비율을 늘리면 글자·끝 표식이 찌그러진다. 차트는 `aria-hidden`이고 LCP 후보가 아니며 높이를 예약해 CLS가 없다                                                                                                                                                                                                                                           |
| PC·모바일 판정          | CSS 중단점과 같은 미디어 쿼리 (질문 3)                                 | 측정 폭으로 판정                                                                                | 모바일 판은 좌우 끝까지, PC 판은 안쪽 여백이 있어 같은 폭이 두 배치에서 나온다. 미디어 쿼리 하나로 CSS와 차트가 같은 순간에 바뀐다                                                                                                                                                                                                                     |
| 차트 청크 분리          | 하지 않음                                                              | `next/dynamic`으로 차트 지연 로드                                                               | 라이브러리가 없어 차트 코드가 작다. 지연 로드는 차트 자리 깜빡임만 늘린다 (analysis 2-4)                                                                                                                                                                                                                                                               |

번들 크기 출처: bundlephobia API(2026-12-05), 각 패키지 최신판 전체 번들 기준. 트리 셰이킹 뒤 실제 크기는 더 작을 수 있으나 순서는 같다. 라이브러리를 고르면 ADR을 새로 쓴다(DOC-3).

## 11. 참고한 문서

**Next.js 16 (`node_modules/next/dist/docs/`)**

- `01-app/01-getting-started/08-caching.md`: `use cache`, 데이터 수준 캐시, Suspense 스트리밍, 런타임 API(`searchParams`)와 Suspense
- `01-app/03-api-reference/01-directives/use-cache.md`: 캐시 키, 런타임 캐싱(서버리스), 빌드 캐시 채우기 제한 50초, `NEXT_PRIVATE_DEBUG_CACHE`
- `01-app/03-api-reference/04-functions/cacheLife.md`: 프리셋 표(`seconds`·`max`), "Prerendering behavior", "Conditional cache lifetimes"
- `01-app/01-getting-started/06-fetching-data.md`: "Streaming data with the use API"
- `01-app/02-guides/streaming.md`: "Streaming data to the client", "Streaming and Web Vitals"(LCP·CLS)
- `01-app/01-getting-started/05-server-and-client-components.md`: 경계, props 전달, 환경 오염
- `01-app/01-getting-started/10-error-handling.md`: 예상된 오류는 값으로 렌더(던지지 않음)
- `01-app/03-api-reference/04-functions/generate-viewport.md`: `viewport.themeColor`와 `media`

**외부 API 실측 (2026-12-05)**

- `GET https://api.frankfurter.dev/v2/rates?base=USD&quotes=KRW&from=2025-07-28&to=2026-07-28&providers=ecb` → `200`, 256행, 첫 행 `{"date":"2025-07-28","base":"USD","quote":"KRW","rate":1385.45}`, 끝 행 2026-07-28 1459.45, `cache-control: public, max-age=86400, stale-while-revalidate=86400, stale-if-error=86400`, 0.95초(HIT). 범위 안 미국 거래일 252일 중 ECB 값이 없는 날 3일(2025-12-26, 2026-04-06, 2026-05-01)
- 기간 시작 거래일 ECB 값: 2026-06-26 1536.47, 2026-04-28 1476.89, 2026-01-28 1428.83, 2025-07-28 1385.45
- `Intl.NumberFormat("ko-KR", { style: "percent", signDisplay: "exceptZero" })` Node 22: 음수 부호 U+002D, −0.00001 → "0.00%", −0.00005 → "-0.01%"
- bundlephobia: recharts 3.11.3, @visx/shape 4.0.0, chart.js 4.6.2, uplot 1.6.32, lightweight-charts 5.3.0

**프로젝트 문서**: PRD v0.3 6·7·8·9장, conventions(TS·NAME·MOD·RC·API·NUM·DATE·UI·TEST·GIT), ADR-0001~0003, plan D1~D15, analysis E1~E5·2-3·2-4·2-5·3-2, mockup "화면 결정" 1~9절·결정 기록 M1~M7·B1·B2.

## 12. 결정 기록

### 개발자 질문 (설계 승인 때 답)

| #   | 질문                                                                                   | 추천안                                                                                       | 이유                                                                                                                                                                                    |
| --- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 차트를 라이브러리로 할까, SVG로 직접 그릴까?                                           | **SVG 직접 구현.** 새 라이브러리 없음                                                        | 10절. 시안의 맞춤 동작(값 줄, 이름표 밀기, 터치 취소 유지, 키보드)을 라이브러리 위에 다시 만들어야 하고, canvas는 테스트·접근성이 안 되고, Recharts는 번들이 크다                       |
| 2   | 환율을 서버 `use cache`로 정적 셸에 넣고 재시도만 브라우저에서 받을까? (ADR-0004 제안) | **예.** ADR-0004를 "승인"으로                                                                | LCP에서 Frankfurter 지연을 뺀다. 빌드가 Frankfurter 장애로 깨지지 않는다. 로딩 중 선택(M5)도 지킨다                                                                                     |
| 3   | PC·모바일 배치가 바뀌는 중단점은? (시안에 없음)                                        | **`lg`(64rem = 1024px) 이상이 PC 배치.** 그 아래는 시안 375px 배치를 폭에 맞춰 늘림          | 시안 PC 값(카드 3×208, 판 머리줄 한 줄)은 콘텐츠 폭 992px에서만 실측됐다. 1024px 미만은 유동 폭으로 만든 모바일 배치가 안전하다. 승인하면 `fx-ui-designer`가 시안 2절에 한 줄 더한다    |
| 4   | 음수 부호를 U+2212 "−"로 통일할까?                                                     | **예.** `formatPercent`에서만 바꾼다. 회고 때 conventions NUM 규칙 추가 후보로 남긴다        | 문서·시안 문구와 맞추고, 숫자 글꼴에서 부호 폭이 `+`와 비슷해진다. 시안 BRMF 카드 "-7.30%"는 시안 JS의 Intl 기본값이라 생긴 차이다                                                      |
| 5   | `layout.tsx`의 `theme-color`를 새 바탕색에 맞출까?                                     | **맞춘다.** `viewport.themeColor`에 라이트·다크 `media` 두 값(시안 1절 `--background` 새 값) | 모바일 브라우저 주소창이 종이색 바탕과 이어진다. CSS 변수를 쓸 수 없어 값이 `globals.css`와 두 곳에 생기므로 `layout.tsx`에 "globals.css `--background`와 같게" 주석을 둔다 (UI-2 예외) |
| 6   | PR을 4개(데이터 → 계산 → 화면 1 → 화면 2)로 나눌까?                                    | **예.** 구현 중 400줄을 넘으면 5개로(9-2절)                                                  | 앞 두 PR은 테스트 중심이라 리뷰가 쉽고, 화면 PR은 차트 상호작용을 따로 본다                                                                                                             |

### 2026-12-05 설계 작성

- 설계 초안과 ADR-0004 초안(제안) 작성.

### 2026-12-05 개발자 결정 (설계 승인)

- 질문 1~6 모두 추천안 채택. 차트는 SVG 직접 구현(Chart.js·Recharts 등 새 라이브러리 없음), ADR-0004 승인, 중단점 `lg`(시안 결정 기록 S3에 반영), 음수 부호 U+2212, `theme-color` 새 바탕색, PR 4개.
- PRD v0.4 개정과 ADR-0001 엔드포인트 문구(`providers=ecb`)는 기능 PR과 분리해 별도 `docs/` PR로 올린다.

### 구현 중 변경

| 날짜       | 절                                             | 변경                                                                                                                                                                                                                                                                                           | 이유                                                                                                                                                                                                                                                                                                                                                                                                   | 승인                                                                          |
| ---------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| 2026-12-06 | 5-5 `fetchUsdKrwRates`                         | 본문을 `text()`로 받고 `JSON.parse`로 해석한다. 본문 읽기 실패(연결 끊김·시간 초과)는 `error/network`                                                                                                                                                                                          | 설계에 본문 읽기 실패 분류가 없었다. `res.json()` 하나로 받으면 읽기 실패와 파싱 실패를 `SyntaxError` 여부로 갈라야 하는데, Jest(vm 영역)에서 `instanceof SyntaxError`가 맞지 않아 테스트로 지킬 수 없었다. 두 단계로 나누면 `instanceof` 없이 갈린다. 사용자에게 보이는 화면은 같다(실패 + 다시 시도)                                                                                                 | 개발자 승인 (2026-12-06, PR 1 리뷰 ❓1)                                       |
| 2026-12-06 | 5-4, 5-5 `SAMPLE_SERIES_SPEC`                  | HLVR 시드를 11 → 1677로 바꾼다. 1년 경로 최저가가 시작가 대비 −7.7%(2025-10-13 138.46) → 시작가 아래로 내려가지 않음, 고점 대비 최대 낙폭 −9.9% → −3.4%. "시작가·고점 대비 4% 안" 테스트를 더한다. 앵커는 그대로라 9-4 12칸 결과는 같다                                                        | 기본 종목·기본 기간(1Y) 첫 화면에서 "꾸준한 상승" 종목이 두 달 반 동안 기준선 100 아래에 있었다. 중간 앵커를 더하면 경로를 앵커 값으로 직접 정해야 해 시드 조정을 골랐다                                                                                                                                                                                                                               | 개발자 승인 (2026-12-06, PR 1 리뷰 ❓2)                                       |
| 2026-12-06 | 5-6 `buildComparison`                          | 창 첫 주가·환율이 유한 양수가 아니면 `null`(화면 "데이터 없음")                                                                                                                                                                                                                                | 첫 값은 모든 지수의 분모라 0이면 변동률만 `null`이 되고 지수는 Infinity·NaN인 행이 success로 나갔다. 그릴 수 없는 창을 한곳에서 막는다. 지수를 `null` 허용으로 바꾸는 안은 PR 3·4 컴포넌트까지 번져 고르지 않았다                                                                                                                                                                                      | 개발자 승인 (2026-12-06, PR 2 리뷰 🟡1)                                       |
| 2026-12-06 | 5-2 `PERIOD_DETAILS`, 5-6                      | 기간 → 개월 수·라벨을 `Record<Period, …>` 상수 `PERIOD_DETAILS`로 조회하고, `PERIOD_OPTIONS`는 이것에서 칩 순서대로 만든다                                                                                                                                                                     | `resolvePeriodRange`·`getPeriodLabel`이 `PERIOD_OPTIONS.find`의 `undefined` 때문에 도달할 수 없는 `throw`를 두 곳에 두고 있었다. 조회를 타입으로 보장해 분기와 중복을 없앤다                                                                                                                                                                                                                           | 개발자 위임 (2026-12-06, PR 2 리뷰 🟢1)                                       |
| 2026-12-06 | 5-6 `classifyInsight`, `toDisplayedHundredths` | (a) 3a 조건을 r ≥ s → r > s로(r = s는 3b "환율이 수익을 키움"). (b) ε·부호·크기 비교를 반올림 전 값이 아니라 화면 표시값(`formatPercent`와 같은 반올림, 0.01% 단위 정수)으로 한다. 시안 "화면 결정" 4절(3a r ≥ s, "비교는 원값")과 다르다. 9-4 12칸 결과는 같다                                | 원값 비교면 1407/1400 − 1 = 0.004999…가 화면에 "+0.50%"인데 규칙 1 "±0.5% 안"으로 가고, r = s면 3a 근거가 "환율 +5.00%가 달러 주가 +5.00%보다 크게 움직임"이 된다. 보이는 숫자와 해석이 모순되지 않게 한다(NUM-5 취지). D14(#3) 임의 기간에서 생길 수 있다                                                                                                                                             | 개발자 승인 (2026-12-06, PR 2 리뷰 ❓2)                                       |
| 2026-12-06 | 9-2, 2                                         | PR 3을 둘로 나눈다(9-2 예비 분할). 판 안 상태 3종과 `useRateHistory`·다시 시도를 PR 3b로 옮겨 PR이 5개가 된다. PR 3의 판 안은 정상 높이의 빈 자리이고, `ReturnComparison`은 `useState(initialRatesPromise)`로 첫 Promise만 고정한다(RC-10). 재시도는 실패 화면에서만 쓰여 상태 3종과 한 단위다 | 구현해 보니 PR 3이 테스트 제외 785줄로 추정(350~420)의 두 배였다. Tailwind 클래스·SVG 속성이 Prettier로 줄마다 나뉘어 추정보다 길다. 예비 분할 뒤에도 642줄이라 400을 넘는다                                                                                                                                                                                                                           | 메인 대화 지시 (2026-12-06, PR 3 착수 때 "400줄 넘으면 상태 3종을 다음 PR로") |
| 2026-12-06 | 9 공통                                         | Suspense 테스트는 `findBy*` 대신 `await act(async () => render(...))`로 기다린다                                                                                                                                                                                                               | React 19 + Jest에서 `use()`가 `act` 밖에서 풀리면 다시 그리지 않아 `findBy*`가 시간 초과로 실패했다("A component suspended inside an act scope" 경고)                                                                                                                                                                                                                                                  | 구현 판단 (테스트 기법, 동작 계약 변경 없음)                                  |
| 2026-12-06 | 5-6 `buildReadout`, 8 live 영역                | 이전 날짜 환율을 쓴 날은 값 줄 스크린리더 문구(`announcement`) 끝에 `, 환율은 2025-12-24 값 (그날 환율 없음)`처럼 `carryNote`를 덧붙인다. 시안 6절 "값 줄" 문구와 다르다. 구현·테스트는 PR 4                                                                                                   | 보이는 값 줄은 `aria-hidden`이라 스크린리더 사용자는 그날 환율이 다른 날 값이라는 것을 차트에서 듣지 못하고 표를 펼쳐야 알았다 (UI-8)                                                                                                                                                                                                                                                                  | 개발자 승인 (2026-12-06, PR 2 리뷰 ❓1)                                       |
| 2026-12-07 | 8 재시도 뒤 포커스                             | 판 안 래퍼 포커스 링을 안쪽(−2px)에서 바깥(+2px)으로 바꾼다                                                                                                                                                                                                                                    | 안쪽 링이 왼쪽 정렬된 실패·데이터 없음 문구와 로딩 막대의 첫 2px를 덮었다. 시안 7절의 안쪽 링은 "판 테두리에 잘리지 않게"가 이유인 칩·차트 예외인데, 래퍼는 판 안쪽 여백 안에 있어 그 이유가 맞지 않는다. 브라우저 실측: 1280은 링 바깥 끝과 판 아래 테두리 사이 4px. 375는 판 아래 안쪽 여백이 4px라 0px로 맞닿는다(잘리지는 않고 두 선이 붙어 보인다). 판 높이 454px를 지키려고 여백은 시안대로 둔다 | 개발자 결정 (2026-12-07, PR 3b 리뷰 ❓1)                                      |
| 2026-12-07 | 5-8 `useRateHistory`, 6-2 재시도               | 훅이 `attempt`(재시도 횟수)를 함께 돌려주고, 판 안 실패 칸에 `key={attempt}`를 준다. 다시 실패하면 실패 칸이 새 요소로 들어간다                                                                                                                                                                | 재시도 중 실패 칸은 Suspense가 `display: none`으로 숨겼다가, 다시 실패하면 같은 노드의 숨김만 풀렸다. 숨김 해제를 알림으로 읽는지는 브라우저·스크린리더마다 다르고, 포커스가 판 안 래퍼에 있는 키보드 사용자는 재실패를 알림으로만 안다                                                                                                                                                                | 개발자 결정 (2026-12-07, PR 3b 리뷰 ❓2)                                      |
| 2026-12-08 | 8 색 외 구분                                   | 선택된 기간 칩에 `forced-color-adjust: none` + 고대비에서 `Highlight` 채움·`HighlightText` 글자를 둔다                                                                                                                                                                                         | 고대비에서는 `--foreground` 채움이 지워져 굵기(700)와 `aria-pressed`만 남았다(PR 3 리뷰 기록). 선택 항목 시스템 색은 Windows 고대비가 선택을 보이는 방식과 같고, 크기·배치가 바뀌지 않는다. Chrome forced-colors 에뮬레이션(라이트·다크)에서 선택 칩만 채워짐을 확인. 카드는 이미 선택 2px·비선택 1px 테두리 + 체크가 남는다                                                                           | 메인 대화 지시 (2026-12-08, "작은 변경이면 반영")                             |
| 2026-12-08 | 9-2, 2                                         | `DataTable`을 PR 5(`feat/2-return-chart-table`)로 뺀다(9-2 예비 분할). PR 5가 기능의 마지막 PR이고 VoiceOver 관문이다                                                                                                                                                                          | PR 4가 `DataTable` 없이도 테스트·테스트 도우미 제외 +636 / −47(추정 350~430). 좌표 lib 136줄, 그림 147줄, 조작 래퍼 138줄이 각각 추정(130 + 170)을 넘었다. 더 나누면 좌표만 있고 화면을 검증할 수 없는 PR이 생겨 PR 3(K1)처럼 더 나누지 않는다                                                                                                                                                         | 메인 대화 지시 (2026-12-08, "400줄 넘으면 DataTable을 다음 PR로")             |
| 2026-12-08 | 2                                              | 차트를 조작 래퍼 `ComparisonChart`와 그림 `ChartPlot`으로 나누고, 끝 표식을 `series-marker.tsx`로 옮겨 문장 키·값 줄·차트가 함께 쓴다                                                                                                                                                          | 한 파일이 264줄이라 RC-9 검토 대상이었다. 조작(포인터·키보드·live 영역)과 그림(좌표·눈금·선)은 바뀌는 이유가 다르다. 끝 표식 모양은 키와 차트에서 같아야 해(시안 2절) 한곳에 둔다                                                                                                                                                                                                                      | 구현 판단 (파일 구조, 동작 계약 변경 없음)                                    |
| 2026-12-08 | 5-6, 5-7                                       | `formatAxisTick` 추가. `buildYAxis`는 가장 작은 값이 눈금에 딱 맞으면 한 칸 아래를 더하고, 보합이면 98~101 네 칸이다. `buildXTicks`는 창 첫 날짜에 눈금을 두지 않는다                                                                                                                          | Y축 눈금 숫자도 Intl 포맷 함수로(NUM-2). 시작일 = 100이라 오르기만 하는 종목은 최솟값이 100 눈금에 딱 맞아 기준선이 그림 바닥에 붙는다(시안 스크립트와 같은 처리). "100 위아래 한 칸"(3개)은 "눈금 4~6개"와 맞지 않아 4개로 맞췄다                                                                                                                                                                     | 구현 판단 (시안 스크립트와 같음)                                              |
| 2026-12-08 | 5-8 `useElementWidth`                          | 첫 폭을 `useLayoutEffect`에서 `getBoundingClientRect`로 바로 잰다. `ResizeObserver`는 그 뒤 변화만 맡는다                                                                                                                                                                                      | 종목·기간을 바꾸면 `ChartBoard`가 key로 다시 마운트돼 폭이 `null`로 돌아가고, `ResizeObserver` 알림을 기다리는 동안 차트 그림이 한 rAF 비었다(375·1280에서 칩·카드 전환마다 `110111…`, 고친 뒤 `111…`). key는 고른 날짜 초기화(시안 7절)에 필요해 그대로 둔다                                                                                                                                          | 개발자 승인 (2026-12-08, PR 4 리뷰 ❓2)                                       |
| 2026-12-08 | 6-3 마우스 행                                  | 마우스 `pointerdown`도 날짜를 고르고(읽지 않음), 클릭으로 포커스가 생긴 뒤에는 차트 밖을 누르거나 포커스가 떠나야 닫힌다는 것을 표에 적는다. 동작 변경 없음                                                                                                                                    | 구현·시안 스크립트와 같은 동작이 G4 표에 빠져 있어 PR 5·F2에서 표만 보고 고치면 놓친다                                                                                                                                                                                                                                                                                                                 | 개발자 승인 (2026-12-08, PR 4 리뷰 ❓1)                                       |
| 2026-12-08 | 8 표                                           | 표 스크롤 상자에 `role="region"`을 둔다                                                                                                                                                                                                                                                        | 역할 없는 `div`에는 `aria-labelledby`를 쓸 수 없어(ARIA 1.2 금지 속성) 이름이 붙지 않는다. Tab으로 들어온 스크린리더 사용자가 "… 날짜별 값, 영역"으로 듣게 한다. 시안 6절 문구·Tab 순서는 같다                                                                                                                                                                                                         | 구현 판단 (접근성 속성 보완)                                                  |
