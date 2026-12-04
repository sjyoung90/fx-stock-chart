## 승격

<!-- dev → main. 머지 방식은 반드시 "Create a merge commit" (ADR-0003). -->

- 방향: `dev` → `main`
- 머지 방식: merge commit (squash 금지)

## 포함된 변경

<!-- 이번 승격에 포함되는 PR을 나열한다. gh pr list --base dev --state merged 로 확인 -->

- #

## 확인 결과

<!-- dev 배포 미리보기에서 확인한 결과를 적는다 (ADR-0003). -->

- [ ] 포함된 기능 중 분할 PR이 남은 기능이 없다 (`Refs #n`만 있고 `Closes #n`이 아직 없는 기능이 없음. 있으면 plan.md의 승격 조건을 확인한다)
- [ ] PRD 완료 조건 브라우저 확인 (배포 미리보기 URL: )
- [ ] 키보드 조작 확인
- [ ] 오류 상태 확인 (네트워크 차단)

## 롤백 방법

<!-- 문제가 생기면 이 승격의 merge commit을 revert 한다: git revert -m 1 <merge commit> -->
