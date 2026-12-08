# ADR-0004: 환율은 서버에서 `use cache`로 받아 정적 셸에 넣고, 재시도만 브라우저에서 받는다

- 상태: 승인
- 날짜: 2026-12-05

## 배경

F1은 Frankfurter v2 ECB(`providers=ecb`)로 2025-07-28 ~ 2026-07-28 USD/KRW를 받는다 (F1 analysis E1·E2). 이 범위의 ECB 값은 과거 고시값이라 바뀌지 않는다.

- 첫 요청(Cloudflare `MISS`)이 0.92~1.00초, `HIT`이 0.13초다 (analysis 2-3, 2026-12-05 재측정 0.95초). 브라우저가 첫 화면에서 받으면 모바일 LCP 2.5초(PRD 8장)에 그대로 더해진다.
- LCP 후보는 시안 방향 B의 30px 첫 문장이고, 이 문장의 숫자는 환율이 있어야 나온다.
- 이 프로젝트는 `cacheComponents: true`다. `use cache` 결과는 빌드 때 정적 셸(static shell)에 들어간다 (`node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md`).
- 실패·재시도·로딩 화면(PRD F3을 F1에 포함, plan D3·C7)과 "로딩 중에도 종목 선택 가능"(시안 M5)은 지켜야 한다.
- fx-dashboard는 "브라우저 조회 → 서버 프리렌더"로 옮겨 LCP 2.03초를 얻었다(그 레포의 ADR). 이 레포에서는 Next.js 16 캐싱 모델로 근거를 다시 확인한다 (ADR README).

## 검토한 선택지

| 선택지                                                            | LCP                                             | 실패·재시도                                                                                | 복잡도                                       |
| ----------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------- |
| A. 브라우저에서 받기 (클라이언트 훅)                              | 나쁨. 하이드레이션 + 0.1~1초 뒤에야 숫자가 보임 | 쉬움                                                                                       | 낮음                                         |
| B. 서버에서 매 요청마다 받기 (`use cache` 없이 Suspense 스트리밍) | 보통. 요청마다 Frankfurter 왕복                 | 서버에서 다시 렌더해야 함                                                                  | 보통                                         |
| **C. 서버 `use cache` + 정적 셸, 재시도는 브라우저**              | 좋음. HTML에 숫자가 들어 있음                   | 빌드 때 실패하면 짧은 수명으로 캐시해 요청 시점 동적 구멍이 되고, 재시도는 브라우저가 받음 | 보통 (같은 검증 함수를 서버·브라우저가 공유) |
| D. 환율 값을 레포에 스냅샷으로 넣기                               | 가장 좋음                                       | 실패 상태가 없어짐                                                                         | 낮음. 하지만 plan 범위 3(환율 조회)과 어긋남 |

## 결정

C를 쓴다.

1. `api/get-rate-history.ts`의 `getRateHistory()`는 `'use cache'` 함수다. 결과가 `success`면 `cacheLife('max')`, `empty`·`error`면 `cacheLife('seconds')`로 수명을 다르게 준다 (`cacheLife.md` "Conditional cache lifetimes"). `seconds`는 `expire` 1분이라 프리렌더에서 빠지고 요청 시점의 동적 구멍이 된다 (`cacheLife.md` "Prerendering behavior").
2. 서버 컴포넌트는 이 함수의 Promise를 기다리지 않고 클라이언트 컴포넌트에 넘긴다. 클라이언트는 환율이 필요한 자리마다 작은 `<Suspense>` 안에서 `use()`로 읽는다 (`06-fetching-data.md` "Streaming data with the use API", `02-guides/streaming.md` "Streaming data to the client"). 종목 카드·기간 칩은 Suspense 밖이라 로딩 중에도 누를 수 있다 (M5).
3. 재시도는 브라우저가 같은 `fetchUsdKrwRates()`(응답 검증 포함)로 받는다. Frankfurter는 `access-control-allow-origin: *`이다 (analysis 2-3).

## 결과

**좋아지는 점**

- 정상 경로에서 첫 문장·카드 숫자·차트 데이터가 정적 HTML에 들어 있어, Frankfurter 지연이 LCP에 들어가지 않는다.
- CI·로컬 `pnpm build`가 Frankfurter 장애로 실패하지 않는다. 실패 결과는 짧게 캐시돼 요청 시점에 다시 받는다.
- 검증 코드가 하나라 서버·브라우저 응답 처리가 같다 (API-3).

**감수할 점**

- 빌드 때 받은 값이 30일(`max` revalidate) 동안 유지된다. 이 범위는 과거 고시값이라 문제가 없다.
- 30일 뒤 재검증이 실패하면 그 시점의 결과(실패)가 짧은 수명으로 나갈 수 있다. 화면은 실패 + 재시도로 보이고 다음 요청에서 다시 받는다.
- 서버리스 환경에서는 실행 중 캐시가 요청 사이에 남지 않는다 (`use-cache.md` "Runtime caching considerations"). 빌드 때 채운 정적 셸에는 영향이 없다.
- 비동기 서버 컴포넌트를 Jest로 렌더할 수 없다 (ADR-0002). 그래서 서버 쪽은 동기 컴포넌트가 Promise만 만들어 넘기고, `getRateHistory`는 `next/cache`를 모킹해 단위 테스트한다.

**다시 검토할 시점**

- 고정 범위를 버리고 최신 환율을 보여 주게 되면(PRD Q3 변경) 수명과 재검증 방식을 다시 정한다.
- 주가 출처가 실제 API로 바뀌면(ADR-0001) 주가도 같은 방식으로 받을지 정한다.
