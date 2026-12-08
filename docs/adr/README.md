# Architecture Decision Records

되돌리기 어렵거나 이유를 나중에 설명해야 하는 기술 결정을 기록한다.

| 번호                                           | 제목                                                                          | 상태 |
| ---------------------------------------------- | ----------------------------------------------------------------------------- | ---- |
| [0001](0001-data-sources.md)                   | 주가는 샘플 데이터, 환율은 Frankfurter를 쓴다                                 | 승인 |
| [0002](0002-testing-with-jest.md)              | 테스트 도구로 Jest + React Testing Library + jest-axe 사용                    | 승인 |
| [0003](0003-branch-strategy.md)                | 브랜치 전략 dev → main                                                        | 승인 |
| [0004](0004-prerender-rates-with-use-cache.md) | 환율은 서버 `use cache`로 정적 셸에 넣고, 재시도만 브라우저에서 받는다        | 승인 |
| [0005](0005-llm-mock-deploy-policy.md)         | AI 해설은 서버 fetch로 OpenAI를 부르고, 기본 Mock·실제 호출은 명시 조건에서만 | 승인 |
| [0006](0006-explanation-sse-contract.md)       | AI 해설 스트림은 앱 SSE 이벤트 delta·done·error로 보낸다                      | 승인 |

fx-dashboard의 ADR(Frankfurter 선택, 브라우저 조회 → 서버 프리렌더 전환 등)은 그 레포에 있다. 이 프로젝트에서 같은 결정이 필요하면 근거를 다시 확인해 새 ADR로 쓴다.

## 작성 방법

파일 이름은 `NNNN-짧은-제목.md`로 짓고 아래 형식을 따른다.

```md
# ADR-NNNN: 제목

- 상태: 제안 | 승인 | 대체됨(ADR-XXXX)
- 날짜: YYYY-MM-DD

## 배경

## 검토한 선택지

## 결정

## 결과
```

한 번 승인한 ADR은 고치지 않는다. 결정이 바뀌면 새 ADR을 쓰고, 이전 ADR의 상태를 "대체됨"으로 바꾼다.
