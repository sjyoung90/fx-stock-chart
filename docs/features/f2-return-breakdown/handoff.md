# F2 구현 인수인계 (Codex용)

| 항목 | 내용                                                          |
| ---- | ------------------------------------------------------------- |
| 기능 | F2. 원화 수익률 분해와 AI 해설 (#14)                          |
| 단계 | 계획·분석·시안·설계 승인 완료 (2026-12-08). 다음은 4단계 실행 |
| 담당 | 구현과 리뷰 반영은 Codex, 리뷰는 Claude Code `fx-reviewer`    |

이 문서는 이전 대화를 모르는 구현자가 무엇을 어떤 순서로 읽고 만들지 정리한다. 기준 문서와 다르면 기준 문서가 우선이다.

## 1. 기준 문서 (읽는 순서)

1. `AGENTS.md` — 공통 규칙과 "구현 담당 작업 지침". 반드시 지킨다.
2. `docs/conventions.md` — 코드 규칙(규칙 ID).
3. `docs/features/f2-return-breakdown/design.md` — **PR마다 9-2절 "구현 때 읽을 절"만** 읽는다.
4. `docs/features/f2-return-breakdown/screen-decisions.md` — 화면 수치·문구·상태·접근성 기준. `mockup.html`은 눈으로 비교할 때만 연다.
5. `docs/adr/0005-llm-mock-deploy-policy.md`, `docs/adr/0006-explanation-sse-contract.md` — 서버·스트리밍 PR(②~④)에서.
6. 배경이 필요할 때만: `plan.md`(P1~P7), `analysis.md`(A1~A5, 경쟁 상태 R1~R10), `docs/prd.md` 6·7·8장, 9장 Q6~Q11.

## 2. 이미 정해진 것 (다시 판단하지 않는다)

- F2-a 분해 카드가 F1 제목 줄(큰 첫 문장)을 대신한다. 카드 요약 문장이 범례·텍스트 대안·차트 `aria-describedby`·정적 셸 역할을 잇는다 (PRD Q11).
- PC는 카드 옆에 AI 패널(높이 고정, 안에서 스크롤), 모바일은 카드 → AI 패널 → 차트. DOM 순서 = 시각 순서.
- 수익률 계산은 앱이 한다. 브라우저는 `{symbol, period}`만 보내고 서버가 같은 표시 모델(`buildBreakdownDisplay`)로 다시 계산해 LLM에 문자열 그대로 넘긴다.
- OpenAI Responses API를 SDK 없이 서버 `fetch`로 부른다. 앱 SSE 이벤트는 `delta`·`done`·`error`(ADR-0006).
- 기본은 Mock. 실제 호출은 `LLM_MODE=openai` + 키 + (개발 서버 또는 `ALLOW_REAL_LLM=1`)일 때만(ADR-0005, A1). 실제 호출 실패를 Mock으로 대체하지 않는다.
- 상태 6개(idle·loading·streaming·completed·error·cancelled). 중단·오류 때 부분 응답 유지, 종목·기간 변경 때 폐기.
- 새 라이브러리 금지(`server-only`, OpenAI SDK, AI SDK 포함). VoiceOver는 머지 조건이 아니다. jest-axe는 필수다.
- F2 코드는 `src/features/return-chart/` 안에 둔다.

## 3. PR 순서

design 9-2절 표대로 5개를 순서대로 한다. 각 PR은 최신 `dev`에서 브랜치를 만들고, 앞 PR이 `dev`에 머지된 뒤 시작한다.

| 순서 | 브랜치                              | 요지                                            |
| ---- | ----------------------------------- | ----------------------------------------------- |
| ①    | `feat/14-return-breakdown`          | 분해 카드(F2-a), F1 첫 문장 대체                |
| ②    | `feat/14-explanation-server-mock`   | Route Handler, SSE 인코더, Mock, 요청 검증      |
| ③    | `feat/14-explanation-client-stream` | SSE 파서, 리듀서, `useExplanation`              |
| ④    | `feat/14-explanation-openai`        | 프롬프트, OpenAI 어댑터, 산출물 키 검사·CI      |
| ⑤    | `feat/14-ai-panel`                  | AI 패널 화면, 연결, 렌더 경계 테스트(마지막 PR) |

- 기능 문서와 ADR은 이미 `dev`에 있다(문서 PR). design 9-2의 "기능 문서·ADR은 PR ①에 들어간다"는 해당 없음.
- 400줄(테스트·문서 제외)을 넘을 것 같으면 멈추고 보고한다.
- 마지막 PR ⑤만 `Closes #14`, 나머지는 `Refs #14`.

## 4. PR마다 하는 일

1. 9-2절 "구현 때 읽을 절"을 읽는다.
2. 테스트 먼저(lib), 그다음 구현. 스트림·서버 테스트 파일은 맨 위에 `/** @jest-environment node */`(jsdom에는 `ReadableStream`·`TextDecoder`·`fetch`가 없다).
3. 자동 테스트에서 실제 OpenAI API를 부르지 않는다.
4. `pnpm lint && pnpm typecheck && pnpm test && pnpm build` 통과. 빌드 출력에 `○ /`가 유지되는지 본다.
5. 브라우저 확인은 PR당 한 번(design 9-4의 해당 PR 행).
6. PR 본문: `.github/pull_request_template.md`, 첫 줄 "⚠️ 리뷰 완료 전 머지 금지".
7. 설계와 다르게 해야 하면 멈추고 보고한다. 승인되면 `design.md` 12장 "구현 중 변경"과 본문 절을 같은 커밋에서 고친다.
8. 리뷰는 `docs/features/f2-return-breakdown/reviews/pr<PR번호>.md`에 남는다. 최신 회차의 코멘트마다 반영·반영 안 함(근거)·이슈 분리로 답하고 "반영 결과" 표를 더한다.

## 5. 개발자가 직접 할 것

- PR ④·⑤: 로컬 실제 OpenAI 호출 1회(키 필요)와 design 9-4의 확인 항목.
- PR ⑤ 뒤: 배포 미리보기에서 Mock 표시와 스트리밍 버퍼링 확인, 그다음 `dev` → `main` 승격.
- 공개 배포 환경 변수에 `LLM_MODE`·`OPENAI_API_KEY`를 넣지 않는다.
