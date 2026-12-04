@AGENTS.md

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

| 문서                        | 언제 읽나                                                               |
| --------------------------- | ----------------------------------------------------------------------- |
| `docs/prd.md`               | 기능 범위와 완료 조건을 확인할 때                                       |
| `docs/process.md`           | 작업을 시작할 때. 계획(+분석) → 시안 → 설계 → 실행 → 점검 → 개선과 관문 |
| `docs/agents.md`            | 어떤 에이전트를 언제 부르는지, 각 에이전트의 입력·결과물·금지 사항      |
| `docs/conventions.md`       | 코드를 쓸 때와 리뷰할 때 항상. 규칙 ID로 인용한다                       |
| `docs/review-guidelines.md` | 리뷰할 때 항상. 심각도, 코멘트 형식, 체크리스트                         |
| `docs/adr/`                 | 기술 결정의 이유를 확인할 때                                            |

## 개발 프로세스

기능은 `docs/process.md`의 단계로 개발하고, 단계마다 전담 서브에이전트를 쓴다.

| 단계 | 에이전트                                    | 결과물                                       |
| ---- | ------------------------------------------- | -------------------------------------------- |
| 계획 | `fx-planner`                                | `docs/features/<기능>/plan.md`, GitHub Issue |
| 분석 | `fx-analyst` (외부 API·데이터 흐름 변경 시) | `analysis.md` (영향·위험, 요구사항 검증)     |
| 시안 | `fx-ui-designer` (화면이 있는 기능)         | `mockup.html` (화면 결정의 기준)             |
| 설계 | `fx-designer`                               | `design.md` (구조·상태·계약·테스트)          |
| 실행 | `fx-frontend-dev` (10년차 시니어 FE)        | 브랜치, 커밋, PR                             |
| 점검 | `fx-reviewer` → 반영은 `fx-frontend-dev`    | `review.md`, PR 코멘트, 반영 커밋            |
| 개선 | `fx-retro`                                  | `retro.md`, 규칙·프로세스 개선 제안          |

- 계획, 분석, 시안, 설계가 끝나면 개발자 승인을 받기 전에 다음 단계로 넘어가지 않는다. 시안은 승인된 `plan.md`를, 설계는 승인된 시안을 입력으로 한다. 시안과 설계가 모두 승인되기 전에는 구현(`lib/`·`api/` 포함)을 시작하지 않는다.
- 브랜치: 작업 → `dev`(squash) → `main`(merge commit). 자세한 흐름은 `docs/process.md` "브랜치와 배포 흐름".
- 기능의 마지막 PR은 개발자가 VoiceOver로 확인한 뒤 머지한다.
- 하루 작업 기록(`/wrap-up`)은 로컬 전용 에이전트가 레포 밖 개인 폴더에 남긴다. 레포에 커밋하지 않는다.

## 하지 말 것

- PRD에 없는 기능을 임의로 추가하지 않는다. 필요해 보이면 제안만 한다.
- 실패하는 테스트를 지우거나 `skip` 처리해서 통과시키지 않는다.
- `any`, `@ts-ignore`, `eslint-disable`로 오류를 덮지 않는다. 불가피하면 이유를 주석으로 남긴다.
- 새 라이브러리를 개발자 확인 없이 추가하지 않는다.
- 화면에 실제 종목의 실제 시세를 넣지 않는다. 주가는 샘플 데이터이고, "샘플 데이터 · 실제 시세 아님" 표시를 항상 둔다 (PRD 6장).
- `main`, `dev`에 직접 커밋하거나 push 하지 않는다. 작업 브랜치는 `dev`에서 만들고 PR은 `dev`로 올린다 (ADR-0003).
