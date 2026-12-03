# Branchline Git 작업 명세: 비교 · 필터 · PR/MR · CI/CD

> 이 문서는 제품 목표와 수용 기준입니다. 2026-09-12 로컬 알파의 실제 구현·미연결 항목은 [IMPLEMENTATION.md](./IMPLEMENTATION.md)를 기준으로 확인합니다.

> 2026-09-12 · 개발자·PM 동등 지원, 개인 로컬 사용, 프로젝트 탭·worktree·AI·OAuth·MCP 요구사항을 유지하는 추가 명세입니다. 이번 변경은 문서이며 실제 기능 연결·원격 실행 완료를 뜻하지 않습니다.
> 우선순위의 원본은 [PRODUCT.md](./PRODUCT.md), 인증·실행 경계는 [INTEGRATIONS.md](./INTEGRATIONS.md)입니다. P0는 첫 제품 출시 조건, P1은 후속 구현입니다.

## 1. 기존 패키지 점검과 수정할 부분

브랜치 비교 자체를 경쟁 제품에 없는 기능으로 주장하지 않습니다. IntelliJ IDEA도 브랜치 비교를 제공합니다. Branchline은 **비교 방향과 범위를 이해하고, 발견한 변경에서 리뷰·검사·다음 행동까지 이어지는 경험**을 차별화 목표로 삼습니다. [JetBrains 브랜치 관리](https://www.jetbrains.com/help/idea/manage-branches.html)

| 영역 | 확인한 기존 내용 | 반영할 보완 |
| --- | --- | --- |
| 브랜치 비교 | handoff에 도달 가능성·차집합·공통 이력·끝점 diff 정의가 있음 | 정의를 유지하고 실제 Git 조회·불완전 이력·ref 변경 검증을 출시 조건으로 명시 |
| 커밋 필터 | handoff에 브랜치·작성자·날짜·경로 검색이 있음 | 조건 조합·날짜 기준·저장·전체 검색·페이지 경계의 의미 확정 |
| 루트 앱 | `Workspace.tsx`는 예제의 `commit.branch`와 문자열을 필터링 | 브랜치 소속 문자열을 실제 Git 조상 관계로 오인하지 않도록 교체 필요 |
| 참고 Git 코드 | `git-backend.cjs`의 `log` 기본 400개, `branchline.html`의 `reachable`·`compareRefs`는 로드한 커밋만 사용 | 화면의 400개로 전체 차집합·전체 검색 결과를 확정하지 않음 |
| 참고 GitHub 코드 | `github-backend.cjs`에 PR 목록·생성·병합 함수가 있음. 목록은 첫 30개, 병합 요청에 예상 head SHA가 없음 | 페이지네이션·상세·리뷰·최신 SHA 검증·권한·재조회 추가 필요 |
| CI·GitLab | handoff G37은 Actions 범위가 개괄적이며 루트 앱에 CI/GitLab 연결 없음 | GitHub Actions와 GitLab CI/CD를 각각 기능·권한·상태 계약으로 구체화 |

근거 파일: [원본 기능 명세](./branchline-design-system-handoff/git-client-spec.md), [React 예제](./src/design-system/Workspace.tsx), [Git 참고 코드](./branchline-design-system-handoff/git-backend.cjs), [그래프 참고 코드](./branchline-design-system-handoff/branchline.html), [GitHub 참고 코드](./branchline-design-system-handoff/github-backend.cjs).

원본 명세의 일괄 `미구현` 표기는 참고 코드의 현재 존재 여부와 다릅니다. **명세 있음 → 참고 코드 있음 → 루트 앱 연결됨 → 실제 환경 검증됨**을 구분해 완료를 관리합니다. 원본 handoff는 보존합니다.

두 문서가 서로 다른 `Gxx` 번호를 사용하므로 이슈·인수인계에서는 `PRODUCT:G21`, `HANDOFF:G13`처럼 출처를 붙입니다. 이 문서의 상세 ID는 별도 접두사를 사용합니다.

| 제품 기능 | 기존 handoff 대응 | 상세 명세 |
| --- | --- | --- |
| PRODUCT:G21 브랜치 비교 | HANDOFF:G06·G13, 「두 브랜치 비교의 정확한 의미」 | CMP |
| PRODUCT:G22 커밋 필터 | HANDOFF:G04·G05·G06 | FLT |
| PRODUCT:G23 PR/MR | HANDOFF:G30~G33·G35 | REV |
| PRODUCT:G24 CI/CD | HANDOFF:G37, GitLab 범위 추가 | CI |

handoff의 나머지 최종 백로그는 삭제하지 않습니다. Bitbucket·Azure DevOps·Gitflow 등 이번 출시 범위 밖 항목은 도입 요구와 API를 검증한 뒤 별도로 우선순위를 정합니다. 현재 P0는 GitHub.com·GitLab.com이며 일반 로컬 Git은 호스팅과 무관하게 지원합니다.

## 2. 브랜치·커밋 비교

화면은 `가져올 브랜치 (비교): feature/login`과 `반영할 브랜치 (기준): main`의 그래프를 함께 표시합니다. 괄호 안 기준/비교는 GitHub compare의 base/compare 용어를 병기한 것입니다. 아래 구현 명세의 A는 가져올 브랜치, B는 반영할 브랜치의 SHA이며 UI에는 A/B 별칭을 노출하지 않습니다. 범위별 목록은 가져올 브랜치에만 있는 커밋으로 시작합니다. 비교는 checkout을 실행하지 않습니다. 방향 교환 후 제목·목록·diff·개수를 모두 같은 입력으로 다시 계산합니다.

| ID | 우선 | 제공할 기능과 의미 |
| --- | --- | --- |
| CMP-01 | P0 | 로컬·원격 브랜치 또는 커밋 선택, 방향 교환, 두 ref의 전체 SHA·조회 시각 표시 |
| CMP-02 | P0 | A만, B만, 양쪽 차이, 공통, 전체 이력. 각 목록에 어느 쪽 커밋인지 텍스트 표시 |
| CMP-03 | P0 | `두 끝점 파일 차이`와 `A가 도입한 변경`을 선택. 파일·hunk·추가/삭제·바이너리 상태 검토 |
| CMP-04 | P0 | 공통 조상 없음·shallow 이력 부족·ref 삭제·새 커밋 도착을 분리. 결과가 오래되면 새로 비교 |
| CMP-05 | P1 | 패치 동등성 힌트, 두 PR/MR의 도입 변경 비교, rebase 전후 range-diff |
| CMP-06 | P1 | 비교에서 선택 커밋 cherry-pick으로 연결. 순서·mainline·충돌·skip/abort 계약은 handoff 재사용 |

구현 검증용 의미는 다음과 같습니다. 아래 A/B는 검증 후 고정한 커밋 SHA의 별칭이며 사용자 입력을 shell 명령 문자열에 삽입하지 않습니다.

| 질문 | Git 기준 |
| --- | --- |
| A에만 있는 커밋 | `git log B..A` |
| B에만 있는 커밋 | `git log A..B` |
| 양쪽에만 있는 커밋 | `git log --left-right A...B` |
| 전체 이력 | `git log A B` |
| 공통 이력 | 모든 merge-base의 조상 합집합. 하나의 merge-base만 임의 선택하지 않음 |
| B에서 A로 끝점 파일이 어떻게 바뀌었나 | `git diff B A` |
| 공통 조상 이후 A의 변경은 무엇인가 | merge-base가 하나일 때 `git diff B...A` |

커밋 범위의 `...`와 파일 diff의 `...`는 같은 연산이 아닙니다. 복수 merge-base에서는 기준 선택 전 도입 변경 diff를 확정하지 않고 끝점 비교를 제공합니다. 이력이 완전한데 공통 조상이 없는 경우와 로컬 객체가 부족해 알 수 없는 경우도 구분합니다. [Git revision 조회](https://git-scm.com/docs/git-rev-list), [Git diff](https://git-scm.com/docs/git-diff)

커밋은 특정 브랜치 이름을 소유하지 않습니다. first-parent는 첫 부모를 따르는 보기이며 ‘이 브랜치에서 작성한 커밋만’이 아닙니다. SHA가 다른 cherry-pick을 무조건 새로운 코드라고 설명하지 않으며, 패치 동등성 힌트도 실행 결과의 의미적 동일성을 보증하지 않습니다.

## 3. 커밋 검색·필터

| ID | 우선 | 기능 | 기본 규칙 |
| --- | --- | --- | --- |
| FLT-01 | P0 | 브랜치·비교 범위 | 선택 ref의 도달 가능한 이력 또는 CMP의 선택 집합을 검색 범위로 사용 |
| FLT-02 | P0 | 메시지·SHA·작성자·경로 | 통합 검색은 필드 중 하나에 일치하면 포함. 필드 지정 검색도 제공 |
| FLT-03 | P0 | 복수 작성자·기간·파일/폴더 | 서로 다른 필터는 AND, 같은 필터의 복수 값은 OR |
| FLT-04 | P0 | merge 포함/제외, first-parent 보기 | merge 포함이 기본. 이력 탐색 방식과 표시 필터를 구분 |
| FLT-05 | P0 | 필터 칩·개별 제거·전체 초기화·로컬 저장 | 탭별 조건 복원, `내 커밋`, `최근 변경`, 사용자 저장 보기. 필터 저장은 Git 상태를 변경하지 않음 |
| FLT-06 | P0 | 전체 범위 검색·점진 로딩·취소 | 호스트에서 조건을 적용한 결과를 페이지로 반환. 현재 보이는 행만 검색하지 않음 |
| FLT-07 | P1 | 팀 공유 보기·고급 패턴·변경 내용 검색 | 공유 필터가 저장소 접근 권한을 부여하지 않음 |

문자열 검색은 기본 리터럴·대소문자 무시이며 경로는 저장소의 정확한 경로 표기를 사용합니다. 임의 정규식을 기본 활성화하지 않습니다. 작성자는 이름·이메일을 구분하고 `내 커밋`은 사용자가 확인한 Git identity 집합을 사용합니다. OAuth 사용자명만으로 작성자를 추정하지 않습니다. 삭제 파일은 이전 경로도 검색하고, 기본 경로 검색은 rename 이전 이름까지 자동 추적한다고 약속하지 않습니다.

기간 기본은 **커미터 날짜**이며 작성자 날짜로 전환할 수 있게 합니다. 날짜 선택에 표시 시간대를 붙이고 시작일 00:00 이상·종료 다음 날 00:00 미만으로 조회합니다. 그래프는 부모 관계를 우선한 순서로 표시해 날짜 필터를 최신순 정렬과 혼동하지 않게 합니다. 파일/폴더 필터에서 merge 커밋의 변경 경로는 첫 부모 대비를 기본으로 명시하고 상세에서는 부모별 비교를 제공합니다.

필터에 맞지 않는 커밋은 목록에서 제거합니다. 생략된 조상을 잇는 선은 `필터로 생략`으로, 아직 읽지 않은 이력은 `더 불러오기` 경계로 구분합니다. 정확한 전체 개수를 아직 계산하지 않았다면 `검색 중 · 200개 표시`로 나타내고 200개를 총개수로 쓰지 않습니다. 필터 변경으로 범위 밖이 된 선택·적용 대상을 해제하며, 숨겨진 대상을 실행하지 않습니다.

## 4. PR/MR 전체 흐름

| ID | 우선 | 사용자가 완료할 일 | 완료 조건 |
| --- | --- | --- | --- |
| REV-01 | P0 | 여러 저장소 목록·내 요청·내 리뷰·담당자·라벨·Draft·상태 필터 | 서버 페이지네이션, 중복 제거, 실패한 저장소와 조회 시각 표시 |
| REV-02 | P0 | 생성·수정·Draft/Ready·닫기/재열기 | source 저장소/fork·head와 target/base 확인, 제목·본문·템플릿·초안 보존. 기능·권한이 허용하는 동작 제공 |
| REV-03 | P0 | 담당자·검토자·라벨·이슈 연결 | 제공자에 실제 저장하고 재조회. 템플릿의 자동 이슈 종료 문구는 병합 영향으로 표시 |
| REV-04 | P0 | 변경 파일·커밋·split/unified diff 검토 | 현재 서버 diff 버전에 연결, 큰 diff·잘림·바이너리·조회 제한을 빈 변경으로 표시하지 않음 |
| REV-05 | P0 | 일반 댓글·인라인 스레드·답글·리뷰 제출 | 초안과 게시 구분, 승인·변경 요청·스레드 해결은 제공자 지원/권한에 따라 노출 |
| REV-06 | P0 | 병합 조건 판단·허용 전략으로 병합 | 필수 승인·검사·미해결 논의·보호 규칙·권한 확인. 기대 head SHA 전달, 결과 재조회 |
| REV-07 | P0 | 원격 PR/MR를 로컬 worktree에서 검토 | 정확한 fork/head로 명시적으로 열기. PM의 원격 리뷰에 clone을 요구하지 않음 |
| REV-08 | P1 | 코드 제안 적용·재리뷰 변경 비교·queue/train 조작 | 적용 버전·쓰기 권한·새 커밋 영향 확인. 기존 queue/train 상태 읽기는 P0 |

GitHub의 담당자·라벨 수정은 Issues API, 리뷰·인라인 댓글은 해당 리뷰 API를 사용합니다. GitLab의 MR·승인·discussion 모델을 GitHub 리뷰 이벤트에 억지로 맞추지 않습니다. 실제 제공자·권한·플랜을 기준으로 지원 동작을 결정합니다. [GitHub PR API](https://docs.github.com/en/rest/pulls/pulls), [GitLab MR API](https://docs.gitlab.com/api/merge_requests/)

새 커밋·force-push 후에는 diff 버전, 인라인 댓글의 SHA·경로·행/side를 재검증합니다. 오래된 댓글은 이전 버전으로 표시하고 새 줄에 임의로 옮겨 게시하지 않습니다. 리뷰 승인과 병합 가능은 독립 상태입니다. 서버가 계산 중이거나 정책을 확인할 수 없으면 `확인 중/확인 불가`이며, 닫힘·병합됨·자동 병합 대기·queue/train 대기를 구분합니다.

병합 직전 최신 상태와 전략을 확인하고 GitHub/GitLab의 예상 head SHA 조건을 사용합니다. base가 동시에 이동할 수 있으므로 로컬 사전 확인만으로 원격 상태를 잠갔다고 가정하지 않습니다. 서버 정책이 최종 판단합니다. 서버가 queue를 요구하면 단순 merge 호출로 우회하지 않고 원본으로 연결합니다. 병합 성공 후 브랜치·worktree 삭제는 별도 선택이며 자동 삭제하지 않습니다.

## 5. GitHub Actions · GitLab CI/CD

여기서 Git Action은 **GitHub Actions**로 해석합니다. GitLab에는 **CI/CD pipeline·job**으로 대응합니다. Branchline은 기존 실행을 조회·조작하며 자체 CI 실행 엔진을 만들지 않습니다.

| ID | 우선 | 기능 | 처리 기준 |
| --- | --- | --- | --- |
| CI-01 | P0 | 실행 목록·브랜치·커밋·PR/MR 필터 | workflow/pipeline·이벤트·SHA·시도 번호·시작/종료·원본 링크 표시 |
| CI-02 | P0 | job·step·stage 상세, 실패 로그 탐색 | 제공자가 반환하는 구조 유지. 로그 지연·만료·권한 부족·잘림 구분 |
| CI-03 | P0 | 재실행·실패 job 재시도·취소 | 대상 run/job·시도·현재 상태·권한 확인. 요청 수락과 완료를 분리 |
| CI-04 | P0 | 수동 실행 | GitHub `workflow_dispatch`, GitLab pipeline 생성·manual job 실행 중 지원되는 행동. ref·입력·환경·영향 검토 후 실행 |
| CI-05 | P0 | PR/MR 병합 검사 연결 | 현재 리뷰 버전의 필수 검사와 선택 검사를 구분. Actions 외 외부 검사도 병합 판단에 포함 |
| CI-06 | P1 | artifact 탐색·다운로드·환경별 배포 이력·재실행 추세 | 만료·크기·출처 표시. 다운로드한 파일 자동 실행 금지 |

| 제공자 | 연결할 공식 API | 보존할 차이 |
| --- | --- | --- |
| GitHub | [Workflow runs](https://docs.github.com/en/rest/actions/workflow-runs), [Workflows](https://docs.github.com/en/rest/actions/workflows) | run 상태와 conclusion, run attempt, dispatch 가능한 workflow. 모든 workflow를 수동 실행할 수 있다고 가정하지 않음 |
| GitLab | [Pipelines](https://docs.gitlab.com/api/pipelines/), [Jobs](https://docs.gitlab.com/api/jobs/) | pipeline·stage·job, manual·allow_failure, child/downstream 관계. 조회 API·입력 지원은 서버 버전별 확인 |

‘같은 브랜치의 최근 성공’을 현재 PR의 성공으로 표시하지 않습니다. head SHA, provider의 PR/MR 연결, 이벤트 종류, 검사 대상 SHA, 실행 시도를 함께 확인합니다. 테스트용 merge commit·merged-results pipeline·merge queue 검사는 head와 다른 SHA일 수 있으므로 단순 SHA 일치만으로 제외하지도 않습니다. 관계를 검증하지 못하면 `현재 변경의 검사인지 확인 불가`로 표시합니다.

`대기`, `실행 중`, `성공`, `실패`, `취소`, `시간 초과`, `건너뜀`, `중립`, `수동 승인 대기`를 원본 상태와 함께 보관합니다. skipped·neutral·allow_failure를 무조건 실패나 성공으로 합치지 않고 병합 허용 여부는 제공자의 필수 검사 판정을 사용합니다. 실행이 없다는 사실도 통과가 아닙니다.

수동 실행과 재실행은 배포·외부 작업을 다시 일으킬 수 있으므로 사용자가 실행할 ref·입력·대상을 확인할 수 있어야 합니다. 환경 보호·fork 승인·서버 권한을 우회하지 않습니다. 네트워크가 끊기면 먼저 실행 생성 여부를 확인하며 상태가 불명확한 요청을 자동 반복하지 않습니다. 로그는 기본적으로 AI 문맥에 보내지 않고 선택한 범위·제공자·전송 내용을 확인한 뒤 연결합니다. 로그 링크와 토큰을 진단 기록에 그대로 노출하지 않습니다.

## 6. PM·개발자 관점에서 추가할 개선

| 우선 | 개선 | 넣을 위치와 이유 |
| --- | --- | --- |
| P0 | **막힌 이유와 다음 담당자** | 팀 현황에 승인 대기·필수 CI 실패·충돌·정책·확인 불가를 구분하고 근거와 행동 연결 |
| P0 | **리뷰 대기 시간의 기준** | 생성 후/최근 검토 요청 후를 구분. Draft·응답 대기·새 커밋 후 재검토를 같은 지연으로 취급하지 않음 |
| P0 | **개인 작업함** | 작성한 PR/MR, 내가 검토할 요청, 내 브랜치의 실패 검사. 팀 연결 없이도 저장한 로컬 필터 사용 |
| P0 | **명확한 데이터 최신성** | 원격 확인 시각·오프라인·부분 실패·API 한도 표시. 갱신 실패를 빈 목록으로 바꾸지 않음 |
| P0 | **작업 기록과 중복 실행 방지** | 비교 스냅샷·게시·병합·CI 실행의 대상/결과/재확인 행동을 기존 작업 기록에 통합 |
| P0 | **키보드와 맥락 복원** | 저장한 필터, 탭·worktree 복귀, 긴 ref 전체 보기, 목록→diff→뒤로 이동 시 위치 유지 |
| P1 | **조치가 필요한 알림만 모으기** | 내 리뷰 요청·검사 실패·승인 무효화 등을 중복 제거. 프로젝트별 구독·읽음·음소거 지원 |
| P1 | **릴리스 준비 목록** | 이슈·PR/MR·필수 검사·명시적 완료 기준을 묶고 누락 표시. 자동 진행률·출시일 추정 제외 |
| P1 | **병합 후 정리 제안** | 남은 브랜치·worktree·로컬 변경·사용 중 작업을 보여준 뒤 선택 삭제 |

PM 화면에서도 커밋 수·변경 줄 수로 개인 생산성을 평가하지 않습니다. 일정과 업무 책임은 명시적 이슈·담당자 정보에서 가져오며 다른 PC의 미Push 변경을 추정하지 않습니다. 새 관리 시스템을 따로 만들기보다 같은 PR/MR·CI 상세와 저장 필터를 재사용합니다.

## 7. 실제 구현의 완료 기준

| 검증 시나리오 | 통과 조건 |
| --- | --- |
| 비교 집합 | 일반 분기·merge·동일 ref·서로 무관한 이력·복수 merge-base에서 Git의 집합과 결과 일치 |
| 전체 이력 | 400개보다 오래된 일치 커밋도 발견. shallow와 페이지 미로딩을 구분하고 불완전 값을 총개수로 표시하지 않음 |
| 필터 조합 | 한글 IME·리터럴 특수문자·복수 작성자·날짜/시간대 경계·삭제 경로·merge 조건 검증 |
| 비교 중 변경 | 외부 Fetch·force-push·브랜치 삭제 후 기존 스냅샷 표시, 실행 전 재검토. 다른 탭 결과 혼입 없음 |
| 원격 목록 | 30개 초과 PR/MR·여러 저장소·중간 페이지 실패·API 한도에서도 조회 범위·부분 실패 정확 |
| 리뷰 전체 흐름 | 두 제공자에서 실제 생성→담당/검토자→댓글/지원 리뷰→검사→허용 병합 결과를 서버와 대조 |
| 오래된 리뷰 | 새 커밋 후 이전 diff 댓글의 버전 유지, 잘못된 행 게시 방지, head 변경 후 병합 거절 처리 |
| CI 버전 연결 | 이전 SHA의 성공·현재 실패·재실행·merge용 SHA·필수 외부 검사·manual/allow_failure를 구별 |
| CI 쓰기 | 권한 있는 계정의 실행/취소/재시도와 권한 없는 계정의 거부 확인. 응답 유실 후 중복 실행 없음 |
| 개인·PM 동등 사용 | 로컬 계정 없는 비교/필터와 clone 없는 PM 리뷰·CI 조회를 각각 끝까지 수행 |

구현 순서는 **공통 식별·실행 경계 → 로컬 비교/필터와 OAuth 기반 원격 흐름 → 리뷰·병합/CI 조작 → 전체 통합 검증**입니다. 같은 출시 안에서 프로젝트 탭·worktree·AI 충돌 대화·MCP도 [기존 수용 기준](./INTEGRATIONS.md)을 충족해야 합니다. 전용 IDE 플러그인과 P1 확장은 그 뒤입니다.

Git fixture의 실제 CLI 결과, 제공자 API 오류/페이지네이션 검사, 테스트 저장소에서의 실제 승인·리뷰·CI 검증이 필요합니다. Storybook의 성공 상태나 mock API만으로 연결 완료를 판정하지 않습니다. 이번 문서 작성에서는 이 종단 검증을 실행하지 않았습니다.

2026-09-12 로컬 알파에서는 PR/MR 버전을 요청 전후 재확인하는 파일·댓글/논의·리뷰 기록/승인 규칙·SHA별 검사 조회를 구현했습니다. GitHub 테스트 병합 커밋은 Head/Base 부모를 확인하고 GitLab MR의 다른 SHA 실행은 관계 미확인으로 표시합니다. 통제된 API 응답과 Electron 화면 검증 범위, 실제 계정/쓰기 검증의 남은 조건은 [구현 상태](./IMPLEMENTATION.md#버전에-귀속된-prmr-검토)를 따릅니다. 위 전체 출시 기준의 완료를 뜻하지 않습니다.


### 로컬 진행 중 Git 작업 계속 · 2026-09-14

`RepositoryWorkspace` 상단에서 진행 중 merge/rebase/cherry-pick의 미해결 수를 확인하고, 모든 충돌 해결 표시와 tracked 변경 스테이징 후 계속한다. 확인창을 연 token과 operation을 고정하며 실행 직전에 재검사한다. Git 작업 제어 파일의 내용과 식별 정보도 token에 포함한다. [Git merge --continue](https://git-scm.com/docs/git-merge), [Git rebase --continue](https://git-scm.com/docs/git-rebase)의 명령을 사용하고 기본 준비 메시지를 유지한다. 자동 force/reset은 실행하지 않는다. 사용자가 검토 후 중단하면 해당 작업의 `--abort`를 실행하고 확인한 충돌 편집을 정리한다. 후속 충돌/실패 시 상태를 재조회하고 사용자가 다시 검토한다.


## 2026-09-14 원격 쓰기 구현 범위

`hosting-writes.cjs`가 PR/MR 생성·일반 댓글·승인·병합, GitHub 변경 요청, Actions 전체 재실행·GitLab 실패/취소 작업 재시도와 CI 취소의 고정 경로/요청을 소유한다. `Hosting`은 계정별 직렬화, 5분 단회 작업안, 실행 전 재조회와 자동 재전송 금지를 적용한다. UI는 공통 Dialog·ActionSummary로 계정/프로젝트/Head SHA/브랜치/전체 게시 내용을 확인한다.

생성은 같은 원격 프로젝트의 브랜치만 지원한다. 병합은 원본 브랜치를 삭제하지 않고 제공자의 보호 규칙을 따른다. GitHub는 merge/squash/rebase, GitLab은 프로젝트 병합 설정을 사용한다. 필수 검사/승인 최종 집계·merge queue·fork 간 생성·신규 workflow_dispatch/Pipeline 생성·인라인 댓글·GitLab 변경 요청은 남아 있다. [현재 구현과 검증 경계](./IMPLEMENTATION.md).

## 비교에서 Git 작업 시작 · 2026-09-14

A/B 비교 결과의 SHA를 고정하고 적용할 쪽을 선택한다. Merge는 선택 SHA를 현재 브랜치에 합치며 fast-forward를 허용한다. Rebase는 현재 브랜치를 선택 SHA 위로 옮기며 SHA 변경을 확인한다. 변경 파일·진행 중 작업·detached HEAD에서는 시작하지 않는다. 확인 후 상태 token을 다시 검증한다. 자동 Stash와 다른 ref의 자동 갱신을 사용하지 않는다. 충돌로 명령이 실패하면 상태를 다시 읽어 해결 화면으로 연결한다.

Worktree 생성은 새 브랜치, 기존 로컬 브랜치, detached HEAD를 구분한다. 기존 브랜치가 다른 Worktree에 체크아웃되어 있으면 거부하며 강제로 공유하지 않는다. 목적지는 네이티브 폴더 선택 승인과 Git의 경로 검사를 유지한다.

## 구현된 브랜치 컨텍스트 작업 (2026-09-14)

일반 브랜치 클릭은 전체 그래프의 tip 위치로 이동하고, Solo만 선택 ref의 도달 가능한 이력으로 범위를 제한한다. 사이드바 우클릭·⋯·Shift+F10과 그래프의 표시 중인 ref 라벨에서 같은 작업 메뉴를 제공한다.

선택 tip 기준 생성/Worktree, 현재 브랜치와 비교, Merge/Rebase, 로컬/원격 추적 체크아웃, 이름/SHA 복사, 로컬 이름 변경/삭제를 실제 Git에 연결했다. 삭제는 현재 HEAD에 병합된 로컬 브랜치만 허용하고 사용 중 Worktree는 거부한다. 원격 체크아웃은 검토한 원격 ref의 로컬 추적 브랜치를 생성하며 기존 이름을 덮어쓰지 않는다. 모든 쓰기는 기존 저장소 token과 공통 Git 디렉터리 직렬화 경로를 사용한다. PR/MR 메뉴 연결과 공유 이력 재작성은 [현재 범위](./docs/branch-menu-2026-09-14/RESULTS.md)에 구분했다.


## 비교에서 적용 · 2026-09-14

두 그래프는 각각 선택한 SHA에서 도달 가능한 전체 이력을 연속 조회한다. 공통 조상 버튼은 실제 merge-base SHA로 두 그래프를 이동하며 공통 조상이 없거나 shallow이면 그 상태를 표시한다. 복수/미확인 merge-base에서는 도입 변경 diff만 안내로 대체하고 그래프·끝점 비교는 유지한다.

단일 Cherry-pick은 깨끗한 작업 디렉터리·실제 로컬 체크아웃·검토 token과 전체 SHA를 확인하고 `git cherry-pick --no-edit -x`를 실행한다. Merge 커밋은 부모 번호가 필수다. 충돌은 기존 AI/수동 해결, 계속/중단으로 연결하고 빈 결과는 명시적 건너뛰기로 복구한다. 다중 커밋 큐와 자동 순서 추정은 제공하지 않는다. [Git cherry-pick 명세](https://git-scm.com/docs/git-cherry-pick)를 따른다.

PR/MR은 명시적으로 확인한 같은 원격 프로젝트의 출발/대상 브랜치로 생성한다. 비교 SHA와 서버 SHA를 생성 준비 시 확인하고 실행 직전 기존 검토 계획의 SHA를 다시 확인한다. 아직 Push하지 않은 변경이나 다른 원격 버전은 생성 전에 차단한다. fork 간 PR/MR과 자동 Push는 포함하지 않는다.

## 체크아웃의 자동 Stash · 2026-09-14

로컬·원격 추적 체크아웃은 변경을 유지하는 기본 Git 전환을 먼저 시도하며, 덮어쓰기 거부로 전환되지 않은 경우에만 자동 Stash에 보관한다. `stash push --include-untracked --no-keep-index` → 체크아웃 → `stash apply --index` → 성공/충돌 상태 확인 → 자동 Stash 삭제 순서로 처리한다. 스테이징과 미추적 파일을 포함하며 기존 Stash는 건드리지 않는다. 무시된 파일을 강제로 덮어쓰지 않는다. Merge/Rebase의 깨끗한 작업 디렉터리 조건은 별도다. Pull의 자동 Stash 계약은 아래 2026-09-15 절을 따른다.

진행 중 Git 작업·미해결 충돌·첫 커밋 전 자동 보관·다른 Worktree가 사용하는 대상은 차단한다. Stash 후 일반 파일의 잔여 변경이 있으면 체크아웃하지 않는다. 중첩 저장소·서브모듈은 실제 저장소 루트와 내부 HEAD·index·작업 상태가 유지됨을 확인한 경우에만 남은 폴더를 허용한다. 내부 변경을 부모 Stash에 저장했다고 간주하지 않으며 내부 저장소를 재귀적으로 변경하지 않는다. 체크아웃 실패 시 원래 브랜치가 그대로이고 작업 디렉터리가 깨끗하거나 검증한 중첩 저장소만 남아 있는 경우에만 변경 복원을 시도하며, 복구용 Stash는 남긴다. 적용 실패·충돌·목록 변경·삭제 실패 때도 자동 Stash를 보존하고 실제 상태를 다시 읽는다. 충돌은 기존 수동/AI 화면에서 검토하며 해결 뒤 보존본은 사용자가 확인 후 삭제한다. 앱 종료 등 중단 시 저장된 Stash는 Git 목록에서 복구할 수 있다.

모든 단계는 공통 Git 디렉터리의 앱 쓰기 큐 안에서 실행한다. 생성 메시지의 고유 ID로 보관 SHA를 식별하고 적용은 SHA로 수행한다. 삭제 직전에도 최신 Stash SHA를 대조한다. 외부 Git 프로세스는 앱 큐에 참여하지 않으므로 앱과 터미널의 동시 쓰기를 트랜잭션으로 보장하지는 않는다. [Git stash 공식 동작](https://git-scm.com/docs/git-stash)을 따른다.

## HEAD Amend 구현 · 2026-09-14

현재 체크아웃한 로컬 브랜치의 HEAD만 수정한다. 진행 중 Git 작업·충돌·detached HEAD는 허용하지 않는다. 메시지만 수정하는 기본값은 `commit --amend --only --allow-empty --cleanup=verbatim`으로 index와 작업 파일을 유지한다. 스테이징 포함을 선택하면 `--only`를 생략한다. 원래 작성자와 부모 관계는 Git이 유지하며 hooks/서명 설정은 그대로 따른다. 실행 전 상태 토큰을 다시 확인한다.

마지막 Fetch의 원격 추적 refs에 HEAD가 포함되면 사용자에게 SHA 재작성 확인을 받는다. 자동 원격 Push는 수행하지 않으며 이전 커밋은 Git reflog에서 확인할 수 있다. AI는 기존 커밋 diff와 선택적으로 staged diff를 읽어 제목·본문을 제안할 수 있고, 코드 변경이나 Amend 실행을 직접 하지 않는다.

## 자동 Stash Pull · 2026-09-15

일반 변경이 있는 로컬 브랜치의 Pull도 체크아웃과 같은 공통 `withAutoStash`를 사용한다. 공통 저장소 쓰기 큐에서 reviewed token 확인 → 원격 Fetch → 로컬 상태 재검증 → 최신/분기 확인 → fast-forward 직접 시도 → 덮어쓰기 거부 시에만 미추적 파일 포함 Stash 및 재시도 → `stash apply --index` → 브랜치·HEAD·충돌/성공 확인 → 해당 자동 Stash 삭제 순서다. 기존 Stash는 변경하지 않는다. ignored 파일을 덮어쓰지 않으며 서브모듈 내부 변경을 자동 보관했다고 간주하지 않는다.

원격 실패·취소·분기는 Stash 전에 처리한다. Stash 이후 작업이 실패하고 원래 브랜치/HEAD/깨끗한 작업 상태가 유지되면 원래 작업 변경을 복원하고 안전 복사본 Stash는 남긴다. 외부 변경이 있으면 자동 복원을 중단하고 Stash를 보존한다. Pull 성공 후 복원이 충돌하면 받은 HEAD를 유지하고 Stash SHA와 복구 안내를 표시한다. unmerged 파일은 기존 충돌 해결 화면으로 연결한다. 스테이징 복원 실패를 숨기기 위해 `--index` 없는 재적용을 자동 시도하지 않는다. 작업/충돌 중 Pull은 차단한다.

## 체크아웃 없는 로컬 브랜치 Pull · 2026-09-17

로컬 브랜치 우클릭의 Pull은 선택한 브랜치의 upstream에서 해당 로컬 브랜치를 갱신한다. 현재 브랜치면 기존 자동 Stash 흐름을 유지한다. 다른 로컬 브랜치면 공통 저장소 큐에서 검토 token·대상 존재·Worktree 점유를 확인한 뒤 `git fetch --atomic --no-write-fetch-head`와 강제하지 않는 로컬 refspec으로 fast-forward 갱신한다. 현재 HEAD·index·작업 파일·Stash·FETCH_HEAD는 변경하지 않는다. 원격 추적 ref와 로컬 ref는 함께 성공하거나 함께 실패한다. 분기/원격 뒤로 이동·취소·연결 오류 시 재조회 후 안내하며 강제 갱신하지 않는다. 다른 Worktree에서 체크아웃한 브랜치는 그 Worktree를 열어 기존 Pull을 사용한다. 외부 Git은 앱 큐에 참여하지 않으며 Git 자체의 ref lock·fast-forward·체크아웃 보호도 유지한다. [Git fetch 공식 동작](https://git-scm.com/docs/git-fetch)

## 변경을 보존하는 체크아웃 · 2026-09-17

체크아웃은 공통 Git 큐 안에서 최신 상태와 선택한 ref를 다시 조회한다. 오래된 화면 token이나 변경된 브랜치 tip만으로 중단하지 않고 현재 ref의 tip으로 전환한다. 커밋·삭제·이력 재작성 등 다른 작업의 reviewed token 검증은 유지한다.

직접 전환이 덮어쓰기를 거부하고 로컬 상태가 그대로이면 `stash push --include-untracked --no-keep-index` → `git switch --no-overwrite-ignore --no-recurse-submodules` → `stash apply --index` → 브랜치·HEAD·충돌 및 중첩 저장소 상태 확인 → 생성한 자동 Stash 삭제 순서로 처리한다. 먼저 일반 switch를 시도한다. hook·권한 오류나 변경된 상태에서는 자동 Stash 재시도를 하지 않는다. 기존 Stash는 그대로 유지한다.

부모에 gitlink로 등록된 중첩 저장소는 Stash 후에도 디렉터리가 남을 수 있다. 해당 경로만 허용하고 내부 상태를 보관 전·체크아웃 후·복원 후 대조한다. Stash 작업에서도 `submodule.recurse=false`를 명시한다. 내부 파일은 별도 저장소의 변경이므로 부모 Stash에 포함되지 않고 제자리에 보존한다. 새로 staged된 gitlink만 있어 Git이 Stash를 생성하지 않는 경우에는 HEAD와 index를 부모로 하는 표준 Stash 객체를 `commit-tree`·`stash store`로 먼저 저장하고, 해당 index 항목만 비운 뒤 같은 체크아웃·apply --index 흐름을 사용한다. 기존 서브모듈 내부 변경은 부모 Stash로 보관할 수 없으므로 재귀 변경 없이 제자리에 유지한다. hook이나 외부 도구가 새 변경을 만들면 복원/삭제를 중단하고 자동 Stash를 남긴다. 강제 checkout, reset, clean은 사용하지 않는다. 근거: [Git stash 공식 문서](https://git-scm.com/docs/git-stash).

## 중첩 저장소가 남아 있는 Pull · 2026-09-18

자동 Stash의 중첩 저장소 탐지·검증을 공통 함수로 이동하여 로컬/원격 추적 체크아웃과 현재 브랜치 Pull에 동일하게 적용한다. Git이 보관하지 않는 미추적 중첩 저장소 폴더는 내부 HEAD·index·작업 상태를 대조해 보존한다. Fetch와 최신/분기 확인을 먼저 수행한다. 일반 변경은 직접 fast-forward를 시도하고, 덮어쓰기 거부 시에만 Stash → fast-forward → apply --index → 검증 후 해당 Stash 삭제를 따른다. 미추적 중첩 저장소 폴더만 남은 경우 새 Stash를 만들지 않는다. Fetch 직후 내부 상태도 재검증하고 merge에 submodule.recurse=false를 명시한다. 충돌하는 원격 파일·외부 변경 시 중단하며 백업을 유지한다. 이전 실패에서 남은 Stash는 이번 Pull에서 임의로 적용하거나 삭제하지 않는다.

## Worktree 메뉴와 안전한 제거 · 2026-09-18

기존 worktree mutation 큐에 `worktree-remove-branch`를 연결한다. 기본/현재/잠긴/경로 누락 Worktree, 변경·진행 중 작업·무시된 파일을 검사하고, 선택한 HEAD와 브랜치를 다시 확인한다. 함께 제거할 로컬 브랜치는 현재 HEAD의 조상이어야 한다. `git worktree remove` 성공 후 브랜치 SHA를 재검증하고 강제 없이 `git branch -d`로 제거한다. 두 명령은 하나의 원자적 Git 작업이 아니므로 후반 실패 시 Worktree는 제거됐지만 브랜치는 유지됐다고 알린다. 외부 Git은 앱 큐 밖에 있으며 Git 자체의 제거·브랜치 보호를 유지한다. 일반 제거는 브랜치를 유지한다. Linked Worktree는 현재 작업 위치에서도 잠금/해제가 가능하며 기본 Worktree는 제외한다. [Git worktree 공식 동작](https://git-scm.com/docs/git-worktree)

## 불필요한 자동 Stash 방지 · 2026-09-18

체크아웃과 현재 브랜치 Pull은 Git의 기본 변경 보존 동작을 먼저 사용한다. Git의 명시적인 tracked/untracked 덮어쓰기 거부이면서 로컬 token·중첩 저장소 상태가 그대로일 때만 기존 자동 Stash 흐름을 실행한다. hook 실패나 부분 실행을 일반적인 재시도 사유로 삼지 않는다. Pull은 Fetch를 먼저 완료하고 이미 최신·로컬 ahead·분기 상태를 판별하므로 연결 오류·취소·불필요한 병합 때문에 Stash를 생성하지 않는다. 다른 로컬 브랜치 Pull은 기존 ref 갱신 경로로 현재 작업을 그대로 보존한다. 실제 적용 충돌과 복구 실패의 백업은 유지하며 과거 Stash를 임의로 삭제하지 않는다.
