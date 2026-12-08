# F2 분석: 원화 수익률 분해와 AI 해설

| 항목 | 내용                                                     |
| ---- | -------------------------------------------------------- |
| 기능 | F2 (#14)                                                 |
| 상태 | 승인 (2026-12-08)                                        |
| 입력 | [plan.md](./plan.md) (P1~P5), PRD v0.5 6·7·9장(Q6~Q10)   |
| 작성 | `fx-analyst` 조사, 메인 대화가 저장(파일 쓰기 거부 때문) |

## 1. 요약

- F2-a는 F1 계산 결과 위에 얹는 작은 순수 함수다. 위험은 반올림이다. 세 줄을 각각 반올림하면 합이 원화 수익률 표시와 0.01%p 어긋날 수 있다(A2).
- F2-b의 가장 큰 위험: (1) 공개 배포에서 실제 LLM 호출 경로가 열리는 것(A1), (2) 오래된 스트림이 새 상태를 덮는 경쟁 상태(5장).
- POST Route Handler는 캐시되지 않아 정적 셸 `○ /`에 영향이 없다. 단 클라이언트가 렌더 중에 `useSearchParams`를 읽으면 정적 셸이 깨질 수 있다(빌드로는 미확인). Mock 시나리오 쿼리는 버튼 클릭 핸들러에서 `window.location.search`로 읽는다.
- **jsdom 테스트 환경에는 `ReadableStream`, `TextDecoder`, `TextEncoder`, `Response`, `fetch`가 없다**(임시 테스트로 확인. `AbortController`, `AbortSignal.any/timeout`은 있다). SSE 파서, Route Handler, OpenAI 어댑터 테스트는 파일 맨 위에 `/** @jest-environment node */`를 둔다.
- F1 analysis E1~E5(ECB 제공자, 고정 범위 등)는 그대로 쓴다. F1 retro.md는 없다(개발자 결정으로 회고 생략).

## 2. OpenAI Responses API (2026-12-08 확인)

출처: `https://platform.openai.com/docs/guides/streaming-responses`, `https://platform.openai.com/docs/api-reference/responses/create`, `https://platform.openai.com/docs/guides/error-codes`, `https://platform.openai.com/docs/models`, `https://platform.openai.com/docs/models/gpt-6-luna`, `https://raw.githubusercontent.com/openai/openai-openapi/manual_spec/openapi.yaml`(v2.3.0, 이벤트 스키마에만 사용). 실제 키로 호출하지 않았다. 키 없이 1회 호출해 401 형식만 확인했다.

| 항목        | 내용                                                                                                                                                                                                                                                              | 확인                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 요청        | `POST https://api.openai.com/v1/responses`, `Authorization: Bearer <키>`. 본문 `model`, `instructions`(문자열), `input`, `stream: true`, `max_output_tokens`(정수, 최소 16), `store: false`, `reasoning: {effort: "none"}`                                        | 문서. `reasoning` 모양은 모델 페이지 문구로 추정 → 로컬 확인(11장)                  |
| 이벤트 흐름 | `response.created` → `response.in_progress` → `response.output_item.added` → `response.content_part.added` → `response.output_text.delta`(반복) → `response.output_text.done` → `response.content_part.done` → `response.output_item.done` → `response.completed` | 이름 확인. 순서 표는 문서에 없다. **어댑터는 `type`만 보고 순서에 의존하지 않는다** |
| delta       | `{"type":"response.output_text.delta","item_id","output_index","content_index","delta":"…","sequence_number"}`                                                                                                                                                    | 스펙                                                                                |
| 완료        | `response.completed` (`response.status: "completed"`)                                                                                                                                                                                                             | 스펙                                                                                |
| 실패        | `response.failed`, `response.error = {code, message}`. code 예: `server_error`, `rate_limit_exceeded`, `invalid_prompt`                                                                                                                                           | 스펙                                                                                |
| 불완전 종료 | `response.incomplete`, `response.incomplete_details.reason`(예시 `max_tokens`)                                                                                                                                                                                    | reason 문자열은 로컬 확인                                                           |
| 스트림 오류 | `{"type":"error","code":string\|null,"message","param"}`                                                                                                                                                                                                          | 스펙                                                                                |
| SSE 와이어  | `data: {JSON}`. `event:` 줄 유무는 문서에서 찾지 못했다                                                                                                                                                                                                           | 미확인. 파서는 `data` JSON의 `type`만 본다                                          |
| 부가 필드   | `stream_options.include_obfuscation` 기본 켜짐(delta에 난수 필드). `store` 기본 true(30일 보관)                                                                                                                                                                   | 모르는 필드는 무시. `store: false`로 보낸다                                         |
| HTTP 오류   | 본문 `{"error":{"message","type","param","code"}}`. 401 인증, 403 지역, 429(한도·크레딧·지출 한도, `Retry-After`), 500, 503(`server_is_overloaded`). 재시도 권장 429·500·503                                                                                      | 오류 가이드                                                                         |
| 키 없음     | 401 `{"error":{"code":null,"message":"Missing bearer or basic authentication in header","param":null,"type":"invalid_request_error"}}`                                                                                                                            | 직접 확인                                                                           |
| 타임아웃    | 서버 쪽 타임아웃 값, 취소 후 과금 범위는 문서에 없다                                                                                                                                                                                                              | 미확인. 앱이 정한다(7장)                                                            |
| temperature | 추론 모델 지원 여부를 찾지 못했다                                                                                                                                                                                                                                 | 보내지 않는다                                                                       |

### 기본값과 환경 변수 (P4)

| 항목           | 값                                                                                                                                                                  | 이유                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 모델           | `gpt-6-luna` (`OPENAI_MODEL`로 변경)                                                                                                                                | 모델 페이지 기준 가장 싸다(입력 $0.1, 출력 $0.5 / 1M 토큰). 부족하면 `gpt-6.1-terra`($1/$5)로 env만 바꾼다 |
| 추론           | `reasoning: {effort: "none"}`                                                                                                                                       | 기본 `medium`. `max_output_tokens`는 추론 토큰을 포함해 상한이 낮으면 텍스트 0자 incomplete가 난다         |
| 출력 토큰 상한 | 1200 (`OPENAI_MAX_OUTPUT_TOKENS`)                                                                                                                                   | 한국어 600~800자 ≈ 1,000토큰 추정. 로컬 `usage.output_tokens`로 확인                                       |
| 1회 최대 비용  | 약 $0.0007 (입력 700 + 출력 1200토큰 가정)                                                                                                                          | 추정                                                                                                       |
| 모드           | `LLM_MODE` = `mock`(기본) \| `openai`                                                                                                                               |                                                                                                            |
| 키             | `OPENAI_API_KEY`                                                                                                                                                    | `NEXT_PUBLIC_` 접두사 금지                                                                                 |
| 운영 가드      | `ALLOW_REAL_LLM=1` (A1)                                                                                                                                             |                                                                                                            |
| Mock 시나리오  | `MOCK_SCENARIO` = `normal` \| `slow-start` \| `mid-error` \| `truncated`. 개발 환경에서는 쿼리 `?mock=<시나리오>`로도 고를 수 있다. 운영 빌드에서는 쿼리를 무시한다 |                                                                                                            |

**실제 호출 조건**: `LLM_MODE=openai` 그리고 `OPENAI_API_KEY` 존재 그리고 (`NODE_ENV !== "production"` 또는 `ALLOW_REAL_LLM=1`). 하나라도 빠지면 Mock이고 응답에 Mock 표시를 한다. 쿼리·본문·헤더는 모드를 바꾸지 못한다(A1).

## 3. Next.js 16 Route Handler 스트리밍

근거: `node_modules/next/dist/docs/` 의 `01-getting-started/15-route-handlers.md`, `03-file-conventions/route.md`, `02-guides/streaming.md`, `02-guides/environment-variables.md`, `02-route-segment-config/runtime.md`.

- `Response`에 `ReadableStream`을 넘긴다. POST 본문은 `await request.json()`.
- 비 GET은 캐시되지 않는다. 정적 셸 `○ /`에 영향이 없고 빌드 출력에 `ƒ /api/…`가 새로 생긴다. `page.tsx`와 같은 경로에 `route.ts`를 둘 수 없다.
- Cache Components에서는 `runtime`·`dynamic` route config export를 쓰지 않는다. `next.config.ts` 변경은 필요 없다.
- **`request.signal` 취소 전파는 Next 16 문서에 서술이 없다**(`NextRequest` 타입에 `signal?`만 확인, `next/dist/server/web/spec-extension/request.d.ts:34`). 서버는 `AbortSignal.any([request.signal, 타임아웃 신호])`를 업스트림 fetch에 넘기고, `ReadableStream`의 `cancel()`에서도 abort한다. 전파 여부는 PR ②에서 느린 Mock으로 수동 확인한다.
- 응답 헤더: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`. 프록시·CDN·gzip·Safari 버퍼가 스트림을 지연시킬 수 있다.
- 서버에서 `getRateHistory()`(`'use cache'`)를 그대로 호출할 수 있다. `use cache`를 Route Handler 본문에 직접 쓰는 것만 금지다. 서버리스에서는 요청 사이 캐시가 남지 않아 요청마다 Frankfurter 왕복(약 1초, 타임아웃 10초)이 대기 시간에 더해진다. 실패·빈 응답은 `cacheLife('seconds')`라 곧 다시 시도된다.
- `server-only` 패키지는 설치돼 있지 않고 추가하지 않는다(A5).

## 4. F1 함수 재사용

- `lib/comparison.ts`, `format.ts`, `insight.ts`, `period-window.ts`, `constants.ts`는 `next/*`, React, 브라우저 API를 import하지 않는다. 서버에서 그대로 쓴다.
- 분해는 `buildComparison(...).changes`의 s(`priceReturn`), r(`fxReturn`), k(`krwReturn`)에서 얻는다. 교차항 = s×r, 환율 영향 = k−s(= r + s×r, PRD Q6). k = (1+s)(1+r)−1이므로 s + r + s×r = k. 부동소수 오차는 `toBeCloseTo`로 비교한다.
- 서버 재계산 경로: `getSymbolPrices(DATA_RANGE)` + `getRateHistory()` + `resolvePeriodRange` → `deriveComparisonState`. 허용 목록(P3)의 원천은 `SAMPLE_SYMBOLS`와 `PERIOD_DETAILS`의 키다.
- `format.ts`에는 %p 표기가 없다. 퍼센트 포인트용 얇은 포맷 함수가 필요하다(NUM-2).
- "LLM 입력 = 화면 값" 완료 조건은 같은 포맷 함수를 서버·클라이언트가 함께 쓰는 것으로 보장하고, Node 22 `Intl` 출력을 단위 테스트로 고정한다.
- 환율 실패·빈 응답·빈 창은 스트림을 열기 전에 HTTP 상태 + JSON으로 응답한다(7장).

## 5. 경쟁 상태(Race Condition)와 해결 원칙

공통 원칙

1. 요청마다 새 `AbortController`와 요청 번호를 만든다.
2. chunk 처리, catch, finally는 자기 요청 번호가 현재 번호일 때만 상태를 바꾼다.
3. 요청은 이벤트 핸들러에서 시작한다. `useEffect`는 언마운트 cleanup(abort)에만 쓴다(StrictMode 이중 실행 회피).

| #   | 상황                          | 해결                                                                                                       |
| --- | ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| R1  | 스트리밍 중 종목·기간 변경    | abort(이유 `condition-changed`), 번호 증가, 부분 응답 폐기, `idle`                                         |
| R2  | 같은 틱에 중복 클릭           | `ref` 가드 + 버튼 비활성(상태는 리렌더 뒤에 반영되므로 ref가 필요)                                         |
| R3  | 언마운트                      | cleanup에서 abort(이유 `unmount`). 이후 콜백은 상태를 바꾸지 않는다                                        |
| R4  | 중단 직후 재요청              | 이전 요청의 `AbortError` catch가 새 `loading`을 덮지 못하게 번호 확인. 사용자 중단 이유일 때만 `cancelled` |
| R5  | 늦은 cleanup                  | 이전 요청의 `finally`가 새 컨트롤러 ref를 지우지 못하게, 번호가 같을 때만 정리                             |
| R6  | `done`과 사용자 중단이 동시   | 먼저 처리된 것이 최종. 한 요청의 최종 전이는 한 번                                                         |
| R7  | 환율 재시도·갱신과 겹침       | 환율이 success가 아니게 되면 R1과 같이 폐기(재시도 버튼은 실패 화면에만 있다)                              |
| R8  | 재생성                        | 새 번호로 버퍼를 새로 시작. 이전 텍스트를 지우는 시점은 시안이 정한다                                      |
| R9  | 서버: 클라이언트 연결 끊김    | 업스트림 abort, 닫힌 컨트롤러에 `enqueue` 금지, Mock 타이머 정리                                           |
| R10 | StrictMode 업데이터 이중 호출 | 요청은 상태 업데이터 밖에서 시작(`hooks/use-rate-history.ts`와 같은 패턴)                                  |

중단 이유 구분 (클라이언트)

| 경우                                        | 판정                                                 | 상태        |
| ------------------------------------------- | ---------------------------------------------------- | ----------- |
| 사용자 중단                                 | `abort(USER_CANCEL)` 후 `signal.reason`으로 판정     | `cancelled` |
| 클라이언트 타임아웃                         | `setTimeout`으로 `abort(TIMEOUT)` 후 이유로 판정     | `error`     |
| 네트워크 오류                               | 이유 없이 `fetch`가 `TypeError` 또는 `read()` reject | `error`     |
| `done`·`error` 없이 `read()`가 `done: true` | 불완전 종료                                          | `error`     |

- 세 오류 경우 모두 받은 부분 응답을 유지한다(PRD Q9).
- 클라이언트는 `AbortSignal.any`에 의존하지 않는다(브라우저 지원 범위 미확인). 서버(Node 22)는 쓴다.

## 6. 비용·남용

- **업스트림 오류 문구를 그대로 전달하지 않는다.** 키 관련 오류 문구는 키 조각을 담을 수 있다. 앱이 정한 코드와 한국어 문구로만 바꾸고, 업스트림 헤더·본문과 키는 로그에 남기지 않는다.
- **산출물 키 검사**: 센티널 키(예: `sk-test-SENTINEL`)를 env로 주고 `pnpm build` 후 `.next/static`과 `public/`을 grep하는 스크립트를 CI 빌드 뒤 한 단계로 둔다. 서버 청크는 검사 대상이 아니다.
- 공개 POST 엔드포인트는 Mock이라 비용이 없다(A1). 본문 크기·형식 검증, 허용 목록(P3), 비 POST는 405. 속도 제한은 후속이다.
- `.gitignore`가 `.env*`를 모두 무시한다. `.env.example`을 두려면 `!.env.example` 예외가 필요하다.

## 7. 앱 SSE 계약 초안 (ADR 후보)

전송

- `POST /api/<이름>`, 본문 `{"symbol","period"}`.
- 성공 응답 `200 text/event-stream; charset=utf-8`. 헤더 `X-LLM-Mode: mock|openai`를 첫 바이트 전에 보낸다.

이벤트 (`event: <이름>` + `data: <JSON>` + 빈 줄)

| 이벤트  | data                                  | 비고                      |
| ------- | ------------------------------------- | ------------------------- |
| `delta` | `{"text"}`                            | 빈 문자열 금지, 공백 보존 |
| `done`  | `{"mock":bool,"truncated":bool}`      | 마지막 이벤트             |
| `error` | `{"code","message","retryable":bool}` | 마지막 이벤트             |

- `error.code` 후보: `upstream_error`, `rate_limited`, `auth`, `timeout`, `incomplete`, `rates_unavailable`, `internal`. `message`는 앱이 정한 한국어 문장.
- 스트림 시작 전 오류: HTTP 상태 + `{"error":{"code","message","retryable"}}`. 400(본문·허용 목록), 405, 422(창 없음·빈 환율), 502(환율 실패).
- `done`이나 `error`를 보낸 뒤 서버가 스트림을 닫는다. 최종 이벤트 없이 끝나면 클라이언트가 불완전 종료 오류로 본다.
- 업스트림 `response.incomplete`: 텍스트가 있으면 `done{truncated:true}`, 0자면 `error{code:"incomplete",retryable:true}` (A4).
- 타임아웃 제안: 첫 이벤트 20초, 전체 45초.

상태 매핑: 요청 시작 → `loading`, 첫 `delta` → `streaming`, `done` → `completed`, 오류 → `error`, 사용자 중단 → `cancelled`, 조건 변경 → `idle`.

클라이언트 파서

- `fetch` + `response.body.getReader()` + `TextDecoder.decode(chunk, {stream: true})`. 끝에서 `decode()`를 한 번 더 불러 남은 바이트를 비운다.
- 줄바꿈 `\n`, `\r\n`, 단독 `\r`을 모두 인정한다. 조각이 `\r`와 `\n` 사이에서 갈리는 경우도 처리한다.
- `data:` 여러 줄은 `\n`으로 잇는다. `:` 주석 줄과 모르는 이벤트는 무시한다. 빈 줄 없이 끝난 마지막 이벤트는 디스패치하지 않는다.
- `EventSource`는 GET만 지원해 본문과 `AbortController`를 쓸 수 없으므로 쓰지 않는다.
- 경계 테스트: 이벤트 분할, 여러 이벤트 병합, 한글 멀티바이트 절단, `done` 누락, `\r\n`, `\r`/`\n` 경계, 손상 JSON.

ADR (LLM 연동·Mock·배포 정책) 요지

1. SDK 없이 서버 `fetch`로 호출한다.
2. 모드는 `mock`(기본)과 `openai`. 실제 호출 조건은 2장(A1). 쿼리로 바꿀 수 없다.
3. Mock 시나리오 쿼리는 운영 빌드에서 무시한다.
4. 실제 호출 실패를 Mock으로 대체하지 않는다.
5. 모델·상한 기본값은 env로 바꿀 수 있고, ADR에는 기본값과 근거만 적는다.
6. 업스트림 오류 문구 비전달, 키 로깅 금지.
7. 타임아웃: 첫 이벤트 20초, 전체 45초.

## 8. PRD·plan 빈틈과 처리

| 빈틈                                             | 처리                                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| 세 줄 합이 원값 기준인지 표시값 기준인지         | A2                                                                             |
| P2 임계값 대상(r 대 r + s×r)                     | A3                                                                             |
| `response.incomplete`(상한 도달)                 | A4                                                                             |
| 타임아웃 값, 재생성 때 이전 텍스트를 지우는 시점 | 타임아웃은 7장 제안. 지우는 시점은 시안                                        |
| "비정상 종료" Mock 범위                          | `truncated` 시나리오 = 최종 이벤트 없이 종료. 손상 JSON은 파서 단위 테스트에서 |
| "다시 그리지 않는다"의 측정 기준                 | 구조 분리 + 상위 컴포넌트 렌더 횟수 불변 테스트. 수치 최적화는 후속            |
| 다크 모드                                        | F1 토큰(`globals.css`)을 그대로 쓴다. 시안에서 확인                            |

## 9. 작업 크기 추정 (테스트 제외)

| PR           | 추정   | 내용                                                                       |
| ------------ | ------ | -------------------------------------------------------------------------- |
| ① F2-a       | 약 200 | 400줄 이하                                                                 |
| ② 서버       | 약 540 | 프롬프트 90, SSE 인코더 60, Mock 110, OpenAI 어댑터 170, Route Handler 110 |
| ③ 클라이언트 | 약 530 | 파서 110, 훅 160, 패널 220, 검사 스크립트 40                               |

②·③은 400줄(GIT-4)을 넘을 가능성이 커서 나누는 지점을 설계가 정한다. `main` 승격은 F2 전체 뒤라(P5) 중간 상태 공개 문제는 없다.

## 10. 결정 기록 (2026-12-08, 개발자 승인)

| #   | 질문                       | 결정                                                                                                                      |
| --- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A1  | 실제 호출 가드             | `LLM_MODE=openai` + 키 + (`NODE_ENV !== "production"` 또는 `ALLOW_REAL_LLM=1`)일 때만 실제 호출                           |
| A2  | 세 줄 합 반올림 불일치     | 각 줄을 정직하게 반올림해 표시하고 "반올림으로 합이 0.01%p 다를 수 있음" 주석. 원값 합 = 원화 수익률은 단위 테스트로 검증 |
| A3  | P2 "영향 작음" 기준의 대상 | 환율 영향(r + s×r)에 0.5%. F1 라벨은 그대로 두고, 판단이 갈리는 구간은 숫자만 보이는 중립 문구                            |
| A4  | `response.incomplete` 처리 | 텍스트가 있으면 완료의 한 종류(`done.truncated: true`, "길이 제한으로 잘렸을 수 있음" 표시). 0자면 `error`(재시도 가능)   |
| A5  | `server-only` 패키지       | 추가하지 않는다. `NEXT_PUBLIC_` 없이 서버에서만 읽고, 빌드 산출물 키 검사로 보장                                          |

## 11. 개발자가 로컬(키 필요)에서 확인할 항목

1. `reasoning: {effort: "none"}` 본문이 수락되는지, `usage.output_tokens`(상한 1200 적정성).
2. `max_output_tokens: 16`으로 1회 호출해 `incomplete_details.reason` 문자열.
3. SSE 원문에 `event:` 줄, `sequence_number`, `obfuscation`이 오는지.
4. 브라우저에서 중단했을 때 서버와 OpenAI 사용량에서 취소가 전파되는지.
5. `pnpm build`에서 `○ /`가 유지되고 새 `ƒ` 줄이 생기는지.

## 12. 필요한 문서 변경

- 설계 단계: ADR 2개(LLM 연동·Mock·배포 정책 / 앱 SSE 계약), `docs/adr/README.md` 표 갱신.
- A1~A5를 plan.md 결정 기록에도 남긴다.
