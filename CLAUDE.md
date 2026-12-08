@AGENTS.md

# Claude Code 전용 지침

공통 규칙(스택, 명령어, 폴더 구조, 핵심 문서, 하지 말 것, 구현 지침)은 `AGENTS.md`에 있다. 이 파일은 Claude Code가 단계별 에이전트를 부리는 방법만 적는다.

## 개발 프로세스

기능은 `docs/process.md`의 단계로 개발하고, 단계마다 전담 서브에이전트를 쓴다.

| 단계 | 에이전트                                               | 결과물                                       |
| ---- | ------------------------------------------------------ | -------------------------------------------- |
| 계획 | `fx-planner`                                           | `docs/features/<기능>/plan.md`, GitHub Issue |
| 분석 | `fx-analyst` (외부 API·데이터 흐름 변경 시)            | `analysis.md` (영향·위험, 요구사항 검증)     |
| 시안 | `fx-ui-designer` (화면이 있는 기능)                    | `mockup.html`, `screen-decisions.md`         |
| 설계 | `fx-designer`                                          | `design.md` (구조·상태·계약·테스트)          |
| 실행 | Codex (`AGENTS.md` 구현 지침). 대체: `fx-frontend-dev` | 브랜치, 커밋, PR                             |
| 점검 | `fx-reviewer` → 반영은 Codex                           | `reviews/pr<번호>.md`, PR 코멘트, 반영 커밋  |
| 개선 | `fx-retro`                                             | `retro.md`, 규칙·프로세스 개선 제안          |

- 계획, 분석, 시안, 설계가 끝나면 개발자 승인을 받기 전에 다음 단계로 넘어가지 않는다. 시안은 승인된 `plan.md`를, 설계는 승인된 시안을 입력으로 한다. 시안과 설계가 모두 승인되기 전에는 구현(`lib/`·`api/` 포함)을 시작하지 않는다.
- 브랜치: 작업 → `dev`(squash) → `main`(merge commit). 자세한 흐름은 `docs/process.md` "브랜치와 배포 흐름".
- VoiceOver 확인은 머지 관문이 아니다. 개발자가 직접 확인할 항목은 별도 이슈에 모은다(#12). jest-axe는 필수다 (PRD Q10).
- 하루 작업 기록(`/wrap-up`)은 로컬 전용 에이전트가 레포 밖 개인 폴더에 남긴다. 레포에 커밋하지 않는다.
- 토큰 절약 규칙은 `docs/process.md` "토큰 절약 규칙"을 따른다. 단계가 끝나 문서로 인수인계했으면 메인 대화는 `/clear`로 새로 시작한다.
