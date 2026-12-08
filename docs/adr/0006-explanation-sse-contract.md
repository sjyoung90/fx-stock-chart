# ADR-0006: AI 해설 스트림은 앱 SSE 이벤트 delta·done·error 세 개로 보낸다

- 상태: 승인 (2026-12-08)
- 날짜: 2026-12-08

## 배경

AI 해설 Route Handler(`POST /api/explanation`)는 업스트림(OpenAI 또는 Mock)의 출력을 브라우저로 스트리밍한다(PRD Q7).

- 업스트림 이벤트(`response.output_text.delta` 등 10여 종)를 브라우저까지 그대로 보내면 화면 코드가 공급자 형식에 묶인다.
- 브라우저는 POST 본문과 `AbortController`가 필요해 `EventSource`를 쓸 수 없다. `fetch` + 스트림 리더로 직접 읽는다.
- 한글 멀티바이트·이벤트가 조각 경계에서 잘릴 수 있고, 연결이 최종 이벤트 없이 끝날 수 있다(PRD 8장 파싱 경계).
- 업스트림 오류 문구는 키 조각을 담을 수 있어 전달하지 않는다(F2 analysis 6장).

## 검토한 선택지

| 선택지                                   | 장점                                                | 단점                                                |
| ---------------------------------------- | --------------------------------------------------- | --------------------------------------------------- |
| A. 업스트림 SSE를 그대로 프록시          | 서버 코드가 가장 적다                               | 화면이 공급자 형식에 묶이고 오류 문구가 샌다        |
| B. 줄 단위 JSON(NDJSON)                  | 파서가 단순                                         | 주석·이벤트 이름이 없어 계약을 스스로 정의해야 한다 |
| **C. 표준 SSE 와이어 + 앱 이벤트 세 개** | 도구(curl, DevTools)로 보기 쉽고 형식이 정해져 있다 | 파서를 직접 쓴다(경계 테스트로 보완)                |

## 결정

C를 쓴다.

**요청**: `POST /api/explanation`, `Content-Type: application/json`, 본문은 정확히 `{"symbol": "HLVR"|"BRMF"|"CRVN", "period": "1m"|"3m"|"6m"|"1y"}`. 다른 키가 있으면 400. 본문 1024바이트 초과 400. 개발 환경에서만 쿼리 `?mock=<시나리오>`(ADR-0005).

**스트림 시작 전 오류**: HTTP 상태 + JSON `{"error":{"code","message","isRetryable"}}`. 400 `invalid_request`, 422 `no_data`, 502 `rates_unavailable`, 500 `internal`. Route Handler는 `POST`만 내보낸다. Next 기본 동작에 따라 `OPTIONS`는 `204`와 `Allow: OPTIONS, POST`를 반환하고, 나머지 미지원 메서드는 `405`를 반환한다.

**성공 응답**: 200, 헤더 `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`, `X-LLM-Mode: mock|openai`.

**이벤트** (UTF-8, 각 이벤트는 `event: <이름>\ndata: <한 줄 JSON>\n\n`)

| 이벤트  | data                                                          | 규칙                                          |
| ------- | ------------------------------------------------------------- | --------------------------------------------- |
| `delta` | `{"text": string}`                                            | 1자 이상. 공백·줄바꿈 보존. 0번 이상          |
| `done`  | `{"isMock": boolean, "isTruncated": boolean}`                 | 최종. `isTruncated`는 길이 상한으로 끝났을 때 |
| `error` | `{"code": string, "message": string, "isRetryable": boolean}` | 최종. `message`는 앱이 정한 한국어 문장       |

- 스트림 중 `code`: `upstream_error`, `rate_limited`, `auth`, `timeout`, `incomplete`, `internal`. 클라이언트가 만드는 코드: `network`(응답 전 실패), `stream_interrupted`(최종 이벤트 없이 끝남, 읽기 실패, 계약에 맞지 않는 이벤트).
- 최종 이벤트는 많아야 한 번이고, 보낸 뒤 서버가 연결을 닫는다. 최종 이벤트 없이 닫히면 클라이언트는 `stream_interrupted` 오류로 본다.
- 업스트림 길이 제한 종료는 텍스트가 있으면 `done{isTruncated:true}`, 0자면 `error{incomplete}`다.
- 타임아웃(첫 이벤트 20초, 전체 45초)은 서버가 `error{timeout}`으로 알린다.
- 클라이언트 파서: `TextDecoder` 스트림 모드로 디코딩하고, 줄 끝 `\r\n`·`\n`·`\r`(조각 사이 분리 포함)을 인정한다. `:` 주석, 모르는 필드·이벤트는 무시한다. 빈 줄 없이 끝난 마지막 이벤트는 버린다.
- 업스트림 오류 문구·필드는 어떤 이벤트에도 담지 않는다.

필드 이름은 F2 analysis 초안(`mock`, `truncated`, `retryable`)을 코드 규칙 NAME-5에 맞춰 `is*`로 바꿨다.

## 결과

**좋아지는 점**

- 화면 코드는 세 이벤트만 안다. 공급자를 바꿔도 클라이언트는 그대로다.
- 같은 파서가 업스트림 SSE와 앱 SSE를 모두 읽는다.
- `curl -N`과 DevTools로 원문을 그대로 볼 수 있다.

**감수할 점**

- 파서를 직접 유지한다. 경계 테스트(분할·병합·바이트 절단·줄 끝·손상 JSON·최종 누락)로 보완한다.
- 프록시·CDN·압축 버퍼링은 헤더로 줄일 뿐 막지 못한다. 배포 환경에서 확인한다.

**다시 검토할 시점**

- 이벤트 종류가 늘면(예: 출력 숫자 검증 결과, 사용량) 이 ADR을 대체하는 새 ADR로 계약 버전을 올린다.
