<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# FX Stock Chart

환율을 함께 보는 해외주식 원화 수익률 차트. 원화 수익률을 주가 몫과 환율 몫으로 나눠 보여 준다. 요구사항은 `docs/prd.md`, 기술 결정은 `docs/adr/`에 있다. 코드를 쓰기 전에 해당 기능의 PRD 항목과 완료 조건을 먼저 읽는다.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict)
- Tailwind CSS v4
- Jest 30 + React Testing Library + jest-axe (ADR-0002)
- 데이터: 주가는 가상 종목 샘플, 환율은 Frankfurter API (ADR-0001)
- pnpm, Node 22+

## Commands

```
pnpm dev             # 개발 서버
pnpm lint            # ESLint
pnpm typecheck       # next typegen + tsc --noEmit
pnpm test            # Jest
pnpm format          # Prettier
pnpm build           # 프로덕션 빌드
```

작업을 끝냈다고 말하기 전에 `pnpm lint && pnpm typecheck && pnpm test && pnpm build`를 실행해 통과를 확인한다.

## 폴더 구조 (기능 단위)

```
src/
  app/                      # 라우트만. 얇게 유지하고 features/를 조합한다
  features/<domain>/
    api/                    # 외부 API 호출 (fetch 함수, 응답 타입)
    lib/                    # 순수 함수 (계산, 변환, 포맷)
    hooks/                  # 데이터·상태 훅
    components/             # 이 기능 전용 컴포넌트
  shared/
    ui/                     # 두 개 이상의 기능에서 쓰는 UI 부품
    lib/                    # 두 개 이상의 기능에서 쓰는 유틸
    config/                 # 상수 (기간 목록 등)
```

- 기능 전용 코드는 `features/<domain>/`에 둔다. `shared/`로 옮기는 건 두 번째 기능이 실제로 쓸 때다.
- 테스트는 대상 파일 옆 `__tests__/`에 `*.test.ts(x)`로 둔다.
- import 경로는 `@/features/...`, `@/shared/...`를 쓴다.

## 핵심 문서

| 문서                                       | 언제 읽나                                                                           |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| `docs/prd.md`                              | 기능 범위와 완료 조건을 확인할 때                                                   |
| `docs/process.md`                          | 작업을 시작할 때. 계획(+분석) → 시안 → 설계 → 실행 → 점검 → 개선과 관문             |
| `docs/agents.md`                           | 어떤 에이전트를 언제 부르는지, 각 에이전트의 입력·결과물·금지 사항                  |
| `docs/features/<기능>/screen-decisions.md` | 화면 수치·색·문구·상태·접근성 기준. 구현·리뷰는 `mockup.html` 대신 이 파일을 읽는다 |
| `docs/conventions.md`                      | 코드를 쓸 때와 리뷰할 때 항상. 규칙 ID로 인용한다                                   |
| `docs/review-guidelines.md`                | 리뷰할 때 항상. 심각도, 코멘트 형식, 체크리스트                                     |
| `docs/adr/`                                | 기술 결정의 이유를 확인할 때                                                        |

## 하지 말 것

- PRD에 없는 기능을 임의로 추가하지 않는다. 필요해 보이면 제안만 한다.
- 실패하는 테스트를 지우거나 `skip` 처리해서 통과시키지 않는다.
- `any`, `@ts-ignore`, `eslint-disable`로 오류를 덮지 않는다. 불가피하면 이유를 주석으로 남긴다.
- 새 라이브러리를 개발자 확인 없이 추가하지 않는다.
- 화면에 실제 종목의 실제 시세를 넣지 않는다. 주가는 샘플 데이터이고, "샘플 데이터 · 실제 시세 아님" 표시를 항상 둔다 (PRD 6장).
- `main`, `dev`에 직접 커밋하거나 push 하지 않는다. 작업 브랜치는 `dev`에서 만들고 PR은 `dev`로 올린다 (ADR-0003).

## 구현 담당 작업 지침 (Codex)

F2부터 4단계(실행)와 리뷰 반영은 Codex가 맡는다. 계획·분석·시안·설계·점검·개선은 Claude Code 에이전트가 맡는다 (`docs/agents.md`).

1. **시작 조건**: `docs/features/<기능>/design.md`의 상태가 "승인"이고, 화면이 있는 기능이면 `screen-decisions.md`가 있어야 한다. 아니면 시작하지 않고 보고한다.
2. **읽을 것**: 이 파일, `docs/conventions.md`, `design.md`에서 요청에 적힌 절(없으면 2·4·5·6·9-2절), `screen-decisions.md`. `mockup.html`은 화면을 눈으로 비교할 때만 연다. 같은 기능의 앞 PR이 있으면 그 `reviews/pr<번호>.md`에서 🟡 제목만 읽고, 같은 지적이 나오지 않게 시작한다.
3. **브랜치**: 요청에 적힌 브랜치를 쓴다. 없으면 최신 `dev`에서 `feat/<이슈번호>-<짧은-설명>`을 만든다 (GIT-3). `main`·`dev`에 직접 커밋하지 않는다.
4. **순서**: 타입 → `lib/` 순수 함수(테스트 먼저) → `api/` → 컴포넌트와 테스트(jest-axe 포함) → 페이지 조합.
5. **커밋**: Conventional Commits, scope는 기능 ID (`feat(f2): ...`). 한 커밋에 한 가지 일 (GIT-1·2).
6. **설계와 다를 때**: 멈추고 이유를 보고한다. 개발자가 승인하면 `design.md` 12장 "구현 중 변경"과 해당 본문 절을 같은 커밋에서 고친다 (G7).
7. **검사**: design 9절 "지우면 실패해야 할 줄" 표의 줄을 하나씩 지워 테스트가 실패하는지 확인하고, 지워 본 줄을 PR 본문에 적는다 (TEST-10). 화면 PR은 `screen-decisions.md`의 상태별 스타일 표를 코드 클래스와 대조한다. `pnpm lint && pnpm typecheck && pnpm test && pnpm build` 통과. 브라우저 확인은 PR의 첫 구현 때 한 번만 하고, 리뷰 반영 커밋은 테스트로 확인한다(화면이 바뀐 칸만 다시 본다).
8. **PR**: base `dev`, `.github/pull_request_template.md` 사용. 본문 첫 줄에 "⚠️ 리뷰 완료 전 머지 금지". 기능의 마지막 PR이면 `Closes #이슈`, 아니면 `Refs #이슈`. 변경 줄 수(테스트·기능 문서 제외)가 400줄을 넘으면 이유를 적는다 (GIT-4).
9. **리뷰 반영**: `docs/features/<기능>/reviews/pr<PR번호>.md`의 최신 회차를 읽고, 코멘트마다 반영·반영 안 함(근거)·이슈 분리 중 하나로 답한다. 회차 아래에 "반영 결과" 표(코멘트 | 처리 | 커밋 또는 이유)를 더하고, PR 본문을 코드와 맞게 고친다.
