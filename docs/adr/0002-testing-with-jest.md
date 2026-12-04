# ADR-0002: 테스트 도구로 Jest + React Testing Library + jest-axe 사용

- 상태: 승인
- 날짜: 2026-12-04 (fx-dashboard ADR-0002를 가져오고 jest-axe를 더함)

## 배경

PRD 8장은 수익률 분해 계산을 순수 함수로 두고 경계값 테스트를 붙이도록 요구한다. 컴포넌트 동작(종목·기간 선택, 차트 툴팁)도 사용자 관점에서 테스트해야 한다. 접근성은 fx-dashboard에서 스크린리더 확인을 두 기능 연속으로 미뤘다(F2 회고 G12). 사람 확인 전에 자동 검사가 필요하다.

## 검토한 선택지

| 선택지   | 장점                                                              | 단점                                                          |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| **Jest** | Next.js 공식 지원(`next/jest`), 레퍼런스가 많음, 팀이 이미 익숙함 | ESM 전용 패키지는 추가 설정이 필요할 수 있음, Vitest보다 느림 |
| Vitest   | 별도 설정 없이 ESM·TypeScript 처리, 빠른 watch 모드               | 팀이 써본 경험이 적음                                         |

## 결정

Jest 30 + React Testing Library를 사용한다. 설정은 `next/jest`로 한다. 접근성 자동 검사로 `jest-axe`를 더한다 (2026-12-04 개발자 승인, G12).

결정 이유:

1. **익숙함**: 개발자가 실무에서 Jest를 써왔다. 새 도구를 익히는 비용 없이 테스트 작성에 집중할 수 있다.
2. **공식 지원**: `next/jest`가 SWC 변환, CSS·이미지·`next/font` 모킹, `.env` 로딩을 자동으로 처리한다. 설치된 Next.js 문서(`node_modules/next/dist/docs/01-app/02-guides/testing/jest.md`)에 설정 방법이 있다.
3. **속도 차이가 작다**: 이 프로젝트 규모에서는 Vitest와의 속도 차이를 체감하기 어렵다.
4. **jest-axe**: axe-core 규칙으로 렌더링 결과를 검사한다(`toHaveNoViolations`). jsdom에서 돌기 때문에 색 대비처럼 실제 렌더링이 필요한 규칙은 잡지 못한다. 대비는 시안에서 계산하고, 스크린리더는 기능의 마지막 PR에서 개발자가 확인한다.

## 결과

- 실행: `pnpm test`, `pnpm test:watch`, `pnpm test:coverage`
- `jest.setup.ts`에서 `toHaveNoViolations`를 등록한다. 화면 컴포넌트 테스트마다 검사를 하나 둔다 (TEST-11).
- 변이 테스트(StrykerJS, F2 회고 G1)는 일주일 MVP 일정 때문에 보류했다 (2026-12-04 개발자 결정). TEST-10 수동 확인으로 대신한다.
- 비동기 서버 컴포넌트는 Jest가 지원하지 않는다. 이런 컴포넌트는 로직을 순수 함수로 분리해 단위 테스트하고, 화면 검증은 이후 E2E 테스트(Playwright 예정)에서 한다.
- ESM 전용 라이브러리(예: 일부 차트 라이브러리)를 도입할 때는 `transformIgnorePatterns` 설정이 필요한지 확인하고, 이 ADR에 기록한다.
