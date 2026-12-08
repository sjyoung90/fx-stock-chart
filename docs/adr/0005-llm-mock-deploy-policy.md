# ADR-0005: AI 해설은 OpenAI Responses API를 서버 fetch로 부르고, 기본은 Mock, 실제 호출은 명시 조건에서만 한다

- 상태: 승인 (2026-12-08)
- 날짜: 2026-12-08

## 배경

F2-b는 분해 값을 LLM이 한국어로 풀어 설명한다(PRD 7장 F2-b, 6장 "AI 해설").

- 공개 배포는 로그인이 없다. 실제 LLM을 부르면 누구나 비용을 발생시킬 수 있다(PRD Q8).
- 고수준 AI 라이브러리(Vercel AI SDK, OpenAI SDK)는 쓰지 않는다(PRD Q7). 새 의존성도 없다(F2 analysis A5).
- 실제 호출이 실패했는데 Mock 응답이 성공처럼 보이면 안 된다(PRD 6장).
- OpenAI Responses API 형식·기본값 근거는 F2 analysis 2장(2026-12-08 공식 문서 확인).

## 검토한 선택지

| 선택지                                                      | 비용·남용                        | 개발 확인         | 복잡도 |
| ----------------------------------------------------------- | -------------------------------- | ----------------- | ------ |
| A. 항상 실제 호출 + 속도 제한                               | 속도 제한을 만들어야 막힌다      | 쉬움              | 높음   |
| B. 환경 변수 하나(`LLM_MODE`)로 선택                        | 운영 env를 잘못 넣으면 바로 열림 | 쉬움              | 낮음   |
| **C. 기본 Mock, 실제 호출은 모드 + 키 + 운영 가드 세 조건** | 세 값이 모두 맞아야 열림         | 로컬 개발은 두 값 | 낮음   |
| D. 실제 호출 코드를 배포 빌드에서 제외                      | 가장 안전                        | 빌드 분기가 생김  | 중간   |

## 결정

C를 쓴다.

1. 호출: `POST https://api.openai.com/v1/responses`를 서버 `fetch`로 부른다. 본문 `model`, `instructions`, `input`, `stream: true`, `max_output_tokens`, `store: false`, `reasoning: {effort: "none"}`. SDK 없음.
2. 모드: `mock`(기본) | `openai`. 실제 호출 조건은 `LLM_MODE=openai` 그리고 `OPENAI_API_KEY`가 있음 그리고 (`NODE_ENV !== "production"` 또는 `ALLOW_REAL_LLM=1`). 하나라도 빠지면 Mock이다. 쿼리·본문·헤더는 모드를 바꾸지 못한다.
3. 모드는 요청 시작 때 한 번 정해 응답 헤더 `X-LLM-Mode`로 알리고, 화면은 Mock이면 "예시 응답(Mock)"을 보인다.
4. 실제 호출 실패는 앱 오류 이벤트로 끝낸다. Mock으로 대체하지 않는다.
5. Mock 시나리오(`normal`, `slow-start`, `mid-error`, `truncated`)는 `MOCK_SCENARIO`로 고르고, 개발 환경(`NODE_ENV !== "production"`)에서만 쿼리 `?mock=`도 받는다.
6. 기본값: 모델 `gpt-6-luna`(`OPENAI_MODEL`), 출력 토큰 상한 1200(`OPENAI_MAX_OUTPUT_TOKENS`, 16~4000 밖이면 기본값). 값은 env로 바꾸고 이 ADR에는 기본값만 둔다.
7. 타임아웃: 서버 첫 이벤트 20초, 전체 45초. 클라이언트 안전망 50초.
8. 키는 `NEXT_PUBLIC_` 없이 서버 env에만 둔다. 업스트림 오류 문구·본문·키·프롬프트를 클라이언트에 전달하거나 로그에 남기지 않는다. 빌드 산출물(`.next/static`, `public`)에 센티널 키·`OPENAI_API_KEY`·`api.openai.com`이 없는지 CI에서 검사한다(`server-only` 패키지 대신).
9. 서버는 브라우저가 보낸 `{symbol, period}`만 받고(허용 목록 밖 400) 분해를 다시 계산한다. 브라우저 숫자는 쓰지 않는다.

## 결과

**좋아지는 점**

- 공개 배포는 env를 잘못 넣어도 `ALLOW_REAL_LLM` 없이는 Mock이라 비용이 생기지 않는다.
- 자동 테스트는 env와 `fetch`를 주입받아 실제 LLM을 부르지 않는다.
- Mock 시나리오로 지연·도중 오류·비정상 종료 화면을 키 없이 재현한다.

**감수할 점**

- 공개 배포에서는 실제 해설을 볼 수 없다(Mock 표시로 알린다).
- 모델 이름·이벤트 형식이 바뀌면 어댑터를 고쳐야 한다(SDK가 흡수해 주지 않는다).
- `reasoning` 형식, `incomplete_details.reason` 문자열, SSE `event:` 줄 유무는 키로 로컬 확인한다(F2 analysis 11장).

**다시 검토할 시점**

- 공개 배포에서 실제 호출이 필요해지면(인증·속도 제한 도입) 새 ADR로 가드를 바꾼다.
- 다른 LLM 공급자를 더하면 어댑터 계약(앱 이벤트 생성기)을 유지한 채 어댑터만 더한다.
