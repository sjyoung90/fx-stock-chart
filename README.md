# FX Stock Chart

환율을 함께 보는 해외주식 원화 수익률 차트.

미국 주식의 원화 수익률은 주가와 원/달러 환율이 함께 만든다. 이 서비스는 기간을 골라 원화 수익률을 **주가 몫, 환율 몫, 교차항**으로 나눠 보여 준다.

```
원화 수익률 = (1 + 주가 수익률) × (1 + 환율 변동률) − 1
           = 주가 수익률 + 환율 변동률 + 주가 수익률 × 환율 변동률
```

> **샘플 데이터 안내**: 주가는 가상 종목의 합성 데이터이며 실제 시세가 아니다. 무료 주가 API는 약관상 공개 화면에 표시할 수 없어서다 ([ADR-0001](docs/adr/0001-data-sources.md)). 환율은 [Frankfurter](https://frankfurter.dev)(ECB 기준환율)를 쓴다.

## 상태

MVP 개발 중. 요구사항은 [PRD](docs/prd.md)에 있다.

## 개발

```
pnpm install
pnpm dev
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4
- Jest + React Testing Library + jest-axe

## 개발 방식

기능마다 계획 → 시안 → 설계 → 실행 → 점검 → 개선 단계를 거치고, 단계마다 전담 AI 에이전트가 문서를 남기며 개발자가 관문에서 승인한다.

- [개발 프로세스](docs/process.md), [에이전트 안내](docs/agents.md)
- [코딩 컨벤션](docs/conventions.md), [리뷰 규칙](docs/review-guidelines.md)
- [ADR](docs/adr/README.md)
