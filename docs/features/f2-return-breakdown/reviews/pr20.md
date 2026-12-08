# 리뷰: F2 PR ⑤ 스트리밍 AI 해설 패널 (PR #20)

## 1회차 (2026-12-08, PR #20, 커밋 46c7320)

### 요약

- 판정: 수정 후 재리뷰 (제품 동작 결함은 못 찾았다. 🟡 2건 모두 테스트 보강과 시안 일치)
- 🔴 0건 / 🟡 2건 / 🟢 3건 / ❓ 0건 / 👍 3건
- CI(verify) 통과. 로컬(`LLM_MODE=mock`, 키 비움) `pnpm test:coverage` 50 스위트·618개 통과, `pnpm build` 통과(`○ /`, `ƒ /api/explanation`). lib·api 커버리지 99% 이상. `explanation-body.tsx`는 줄 55~57(맨 아래로 onClick) 미실행.
- F2의 마지막 PR이다(`Closes #14`). 이슈 #14 완료 조건은 아래 표대로 충족한다(🟡 반영 뒤 확정).

### 완료 조건 확인

| 완료 조건                                                         | 결과       | 근거                                                                                                          |
| ----------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------- |
| 버튼으로만 호출, 스트리밍·중단·오류 때 부분 유지·재생성 때 초기화 | 충족       | `explanation-panel.test.tsx` 1·2번째 테스트(요청 0회 확인, 같은 버튼 노드, 중단·오류 뒤 새 요청 때 본문 삭제) |
| 상태 6개와 실패(응답 없음) 화면                                   | 충족       | `explanation-view.ts` CONTROLS, 패널 테스트 3번째(실패 칸·포커스)                                             |
| 종목·기간 변경 시 폐기·이전 요청 중단                             | 충족       | `return-comparison-render.test.tsx`(종목·기간 각각 aborted·idle). 환율 재시도(`attempt`) 경로는 🟡1           |
| Mock 표시, 환율 준비 전 비활성 사유                               | 충족       | 패널 테스트 `it.each` 4종(로딩·실패·빈·날짜 없음), `aria-describedby`                                         |
| 카드·차트·종목 카드 렌더 격리                                     | 충족       | `return-comparison-render.test.tsx` 렌더 횟수 불변                                                            |
| 상태 문장만 라이브, 본문 `aria-live="off"`                        | 충족       | 패널 테스트 MutationObserver로 status 변경 1회 확인                                                           |
| jest-axe                                                          | 충족       | 패널 테스트 마지막(idle·streaming·실패)                                                                       |
| `○ /` 유지, 번들 키 검사                                          | 충족       | 리뷰어 로컬 빌드 확인, CI Bundle key check                                                                    |
| lint·typecheck·test·build, lib/api 90%                            | 충족       | CI, 로컬 커버리지                                                                                             |
| LCP 2.5초 이내                                                    | 확인 못 함 | PR 본문의 Lighthouse 0.92초를 재측정하지 않았다                                                               |
| VoiceOver 항목 #12 기록                                           | 충족       | #12 "F2 AI 해설 VoiceOver 확인" 절에 3항목 있음                                                               |

### 코멘트

🟡 [TEST-10·설계 5-5] src/features/return-chart/components/explanation-body.tsx:22, 28~30, 51~58 / return-comparison.tsx:93
문제: 다음 줄을 한 줄씩 지워도 전체 컴포넌트·훅 테스트(113개)가 모두 통과한다. (a) "맨 아래로" 노출 조건 `streaming && !isPinned` (51줄), (b) 버튼의 `bodyRef.current?.focus(...)` (55줄), (c) 버튼의 `scrollToBottom()` 호출, (d) `onScroll={handleScroll}` (28줄 부근), (e) 본문 `tabIndex={0}` (22줄), (f) `key`의 `${attempt}` (return-comparison.tsx:93, 환율 재시도 때 패널 재마운트).
이유: PR 리뷰 포인트가 바로 (a)(b)(c)(d)다. 훅 단위 테스트는 `handleScroll`·`scrollToBottom`만 호출할 뿐 컴포넌트에 연결됐는지 보지 못한다. (d)가 빠지면 사용자가 위로 올려도 자동 스크롤이 계속돼 읽던 위치를 잃고, (e)가 빠지면 키보드로 본문을 스크롤할 수 없다(screen-decisions 5·6장). (f)가 빠지면 환율 재시도 뒤에도 이전 해설 상태가 남아 설계 R7이 깨진다. 커버리지도 explanation-body.tsx 55~57줄 미실행으로 같은 틈을 보여 준다.
제안: 컴포넌트 테스트에 (1) 스트리밍 중 스크롤을 끝에서 띄우면 "맨 아래로"가 나타나고 누르면 본문에 포커스가 가며 버튼이 사라지는지, (2) 본문이 `tabindex=0`인지, (3) 환율 재시도로 `attempt`가 바뀌면 해설이 폐기되는지를 더한다. 스크롤 치수는 `layout-stubs` 방식으로 정의한다.

🟡 [설계 4장·screen-decisions §2] src/features/return-chart/components/explanation-controls.tsx:10~11
문제: 시안과 다른 버튼 스타일이 PR에 이유 없이 들어갔다. 보조 버튼(중단·다시 생성·다시 시도)은 시안 1.5px `--foreground` 테두리인데 구현은 1px `border-muted`(11줄). 비활성 주 버튼은 시안이 `--skeleton` 채움 + `--muted` 글자 + 테두리 없음인데 구현은 주 버튼에 `disabled:opacity-60`(10줄)을 입힌다.
이유: 시안이 정한 토큰·대비 표(muted/skeleton 6.2)를 쓰지 않아 대비가 검증된 값과 달라진다. 특히 opacity 60%는 글자·배경이 함께 옅어져 환율 미준비 상태(비활성 사유가 가장 중요한 때)의 버튼이 시안보다 눈에 덜 띄는 방향으로 어긋날 수 있다. PR 본문에 "설계 변경 없음"만 있고 이 차이는 없다.
제안: 시안 값으로 맞추거나, 의도한 변경이면 이유를 PR에 쓰고 screen-decisions를 고친다.

🟢 [RC-7] src/features/return-chart/components/explanation-body.tsx:34
문제: 문단 `key`에 배열 인덱스를 쓴다. 문단은 끝에만 늘어나고 중간 삽입이 없어 지금은 문제가 없다. 규칙 문구와 달라 표시한다.
제안: 그대로 두려면 "추가만 되는 목록" 이유를 주석으로 남긴다.

🟢 [TEST-10] src/features/return-chart/components/explanation-body.tsx (로딩 스켈레톤 `loading &&`, 스트리밍 캐럿 `streaming &&`)
문제: 두 조건을 지워도 테스트가 통과한다. 시각 요소이고 `aria-hidden`이라 영향은 작다.
제안: 필요하면 로딩 때 스켈레톤이 있고 완료 때 캐럿이 없는지 확인하는 단언을 더한다.

🟢 [PR 위생] PR 본문 "스크린샷"
문제: 캡처를 확인했다는 문장만 있고 이미지가 없다. 템플릿은 UI 변경에 스크린샷을 요구한다.
제안: 375 라이트 완료와 1280 다크 한 장씩 첨부한다.

### 체크리스트에서 걸린 항목

- 4-6 테스트: 위 🟡1, 🟢2. 한 줄씩 지워 확인한 것 중 실패로 잡힌 분기: 패널 key 심볼·기간, 취소 액션 분기, 버튼 `disabled`·`aria-describedby`, 두 `useFocusRescue` 호출, 활성 요소 검사, `isEnabled`, 고정 판정 `<=` 8px, 고정 해제 중 스크롤 유지, `scrollToBottom`의 `setIsPinned`, 본문 `aria-live`·`aria-busy`, 환율 실패 칸 전환(`getExplanationControl`).
- 같은 방식으로 지워도 통과했지만 도달 불가·동치라 지적하지 않은 것: `canExplain`의 `decomposeReturn !== null`(성공 뷰에서는 항상 non-null), `idle &&`(비활성은 idle에서만 의미 있음), `showMock`의 `!idle`(idle의 mode는 null), `scrollToBottom`의 `scrollTop` 대입(고정 복귀 뒤 레이아웃 효과가 같은 일을 함).
- 4-10: 아래 🟢(스크린샷). 변경 줄 수 약 355줄(GIT-4 이하). 커밋 1개.

### 화면 대조 (screen-decisions 3~6장)와 web-design-guidelines

- 일치: 패널 상자·제목·Mock 표시(loading부터)·상태 줄·본문 15/26·문단 간격·안쪽 여백·포커스 링(본문 안쪽)·고지 문구·"맨 아래로" 44px 둥근 버튼·캐럿 비점멸·idle 설명(PC만)·모바일 380px/PC absolute inset-0·DOM 순서=시각 순서·`touch-manipulation`·`overscroll-contain`·`motion-safe`. 문구(상태 5종, 실패 칸, 비활성 사유 2종)가 시안과 같다. DOM 요구(`role=status` 항상 존재, `region` + `tabindex` + `aria-live=off` + `aria-busy`)도 맞다.
- 차이: 위 🟡2.
- web-design-guidelines: 장식 아이콘 `aria-hidden`, `<button>` 사용, `:focus-visible`, 로딩 문구 `…`, `min-w-0`·`wrap-anywhere`, 움직임 줄이기 모두 통과. 아이콘 전용 버튼 없음. 지적할 항목 없음(Title Case 등 영어 규칙은 무시).

### 설계·ADR 대조

- 설계 3·5·8장(패널 소유 훅, key, 같은 버튼 유지, `useFocusRescue`는 두 경우만, "맨 아래로"는 본문 포커스)을 따른다. 설계 변경 없음이 PR과 맞다. ADR-0005(`X-LLM-Mode` 표시, 실패를 Mock으로 바꾸지 않음), ADR-0006(이벤트 세 개, 클라이언트 오류 코드) 위반 없음. `?mock=` 쿼리는 개발 환경 전용 규칙을 서버가 지킨다(이전 PR 검증).
- 보안·위생: `dangerouslySetInnerHTML` 없음, 해설은 일반 텍스트, `console.log`·TODO 없음, 키는 클라이언트에 없다(번들 검사).

### 확인하지 못한 것

- 브라우저 실제 동작(스크롤 클램핑으로 재생성 때 고정이 풀린 채 시작하지 않는지, 맨 아래로 버튼 포커스, 모바일 380px 높이)과 Lighthouse LCP는 재현하지 않았다.
- 실제 OpenAI 호출·중단 시 사용량·배포 미리보기 버퍼링은 PR 본문의 개발자 확인 항목(머지 관문 아님).
- VoiceOver 낭독은 #12 몫.

### 잘한 점

- 렌더 격리를 호출 횟수로 직접 검증했다(`BreakdownCard`·`ChartBoard`·`SymbolCards` 모의 렌더 카운트). PRD의 "스트리밍이 다른 영역을 다시 그리지 않는다"를 구현 세부가 아니라 결과로 지킨다.
- 상태 문장만 라이브 영역에 두고, 조각 3개 동안 status DOM이 한 번만 바뀐다는 것을 `MutationObserver`로 증명했다.
- 버튼이 사라지는 두 경우만 `useFocusRescue`로 처리하고 첫 마운트에서 포커스를 뺏지 않는 것을 테스트(`isEnabled` 지연 활성)로 고정했다. 같은 노드 유지(`toBe`)로 포커스 유지를 확인한다.

### 반영 결과

| 코멘트                                        | 처리 | 커밋 또는 이유                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🟡 TEST-10 · 본문 스크롤·포커스와 환율 재시도 | 반영 | [4c0505c](https://github.com/sjyoung90/fx-stock-chart/commit/4c0505ca47af978108949cedaaf10e2b073a3273)에서 본문 Tab 이동, 스크롤 위치 유지, “맨 아래로” 노출·이동·포커스, 환율 재시도 시 패널 교체를 검증했다. 지적된 여섯 연결을 하나씩 제거하면 관련 테스트가 실패하고 복원하면 통과했다.                             |
| 🟡 시안 · 보조·비활성 버튼                    | 반영 | [a5f41ef](https://github.com/sjyoung90/fx-stock-chart/commit/a5f41ef8387d3ff2aaeeea1c158b62e780fbfe8b)에서 보조 버튼을 `--foreground` 1.5px 테두리로, 비활성 버튼을 `--skeleton` 배경과 `--muted` 글자로 수정했다. Chrome 375px 라이트와 1280px 다크에서 보조 버튼 CSS와 환율 실패 시 비활성 버튼의 실제 색을 확인했다. |
| 🟢 RC-7 · 문단 키                             | 반영 | 문단 순번을 유지한다. 스트리밍은 마지막 문단에 텍스트를 이어 붙이거나 뒤에 새 문단을 추가하므로 기존 문단의 순번이 바뀌지 않는다는 주석을 추가했다.                                                                                                                                                                     |
| 🟢 TEST-10 · 로딩 스켈레톤과 캐럿             | 반영 | [4c0505c](https://github.com/sjyoung90/fx-stock-chart/commit/4c0505ca47af978108949cedaaf10e2b073a3273)에서 로딩 때 스켈레톤, 스트리밍 때 캐럿, 완료 때 캐럿 제거를 확인했다. 각 렌더링 조건을 제거하면 테스트가 실패했다.                                                                                               |
| 🟢 PR 위생 · 스크린샷                         | 반영 | 수정 후 [375px 라이트](./screenshots/pr20-mobile-completed.png)와 [1280px 다크](./screenshots/pr20-desktop-completed.png) 완료 화면을 다시 캡처해 PR 본문에 첨부했다.                                                                                                                                                   |

## 2회차 (2026-12-09, PR #20, 커밋 a5f41ef·4c0505c·19a3617)

### 요약

- 판정: 머지 가능
- 남은 코멘트: 🔴 0 / 🟡 0 / 🟢 0. 새 문제 없음.
- CI(verify) 통과. 로컬(`LLM_MODE=mock`, 키 비움) `pnpm test` 50 스위트·619개, `pnpm lint`·`pnpm typecheck` 통과. 제품 코드 변경은 버튼 클래스 2줄과 주석 1줄뿐이다.

### 지난 회차 코멘트 처리

| 코멘트                                    | 상태   | 근거                                                                                                                                                                                           |
| ----------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🟡 TEST-10 본문 스크롤·포커스·환율 재시도 | 해결됨 | 4c0505c. 리뷰어가 한 줄씩 지워 확인: `key`의 `${attempt}`, `streaming && !isPinned`, 버튼의 `focus(...)`, `scrollToBottom()` 호출, `onScroll`, `tabIndex={0}` 제거 시 각각 1개 실패. 모두 원복 |
| 🟡 시안 보조·비활성 버튼                  | 해결됨 | a5f41ef. 보조 `border-foreground border-[1.5px]`, 비활성 `disabled:bg-skeleton disabled:text-muted`로 screen-decisions §2와 같다. design 변경이 없어 12장 기록은 필요 없다                     |
| 🟢 RC-7 문단 인덱스 key                   | 해결됨 | 순번이 유지되는 이유를 주석으로 남겼다 (19a3617)                                                                                                                                               |
| 🟢 스켈레톤·캐럿 조건                     | 해결됨 | 4c0505c. `loading &&`, `streaming &&` 제거 시 각각 1개 실패                                                                                                                                    |
| 🟢 스크린샷                               | 해결됨 | PR 본문에 375 라이트·1280 다크 이미지 첨부 확인                                                                                                                                                |

### 확인 항목

- 반영 결과 표가 이 파일에 있고 코멘트마다 처리·커밋이 적혀 있다. PR 본문(G7): 테스트 619개, 반영 내역, "리뷰 반영 후" 체크 완료.
- 새 테스트: `scrollElement` 도우미를 TEST-6대로 `dom-events.ts`에 두고 사유 주석이 있다. 테스트는 TEST-3·4 형식이다.
- 남은 것: 개발자 로컬 확인(실제 OpenAI, 배포 미리보기)과 VoiceOver(#12)는 머지 관문이 아니다.
