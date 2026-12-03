# Branchline UI/UX 리뷰 · 2026-12-03

실제 Electron 앱을 임시 저장소(브랜치 2개·커밋 6개·미커밋 변경 2개)로 실행해 주요 화면을 캡처하고 확인했다.
캡처: 같은 폴더의 `01-*.png` ~ `27-*.png` (재현 스크립트: `scripts/audit-ux-2026-12-03.mjs`, `audit-ux2-…`, `audit-ux3-…`).

우선순위 기준(AGENTS.md): P0 데이터 손실/권한 침해 · P1 잘못된 결과·핵심 작업 실패 · P2 탐색·복구·접근성 마찰.

## 수정 완료

| # | 우선 | 문제 | 근거 | 수정 |
| --- | --- | --- | --- | --- |
| 1 | P1 | 커밋이 한 화면에 모두 보일 때 그래프 미니맵("누적 N개")이 전체 높이의 회색 박스로 렌더링되어 그래프 왼쪽을 크게 가림 | `03-history.png`, `21-filter-panel.png`. `ScrollOverview` thumb이 fraction≥1에서 100% 높이·테두리·회색 채움 | `system.css`에서 `aria-disabled=true`(전체 표시)일 때 thumb 숨김. 미니맵 축소 그래프와 키보드 이동은 유지 |
| 2 | P2 | 사이드바 STASH 섹션에 "Stash 보관함 열기" 버튼과 "보관한 변경이 없습니다."가 중복 표시(섹션 제목에 이미 `STASH · 0`) | `03-history.png` | `RepositorySidebar`의 빈 상태 문구를 `''`로, `BranchTree`는 `empty === ''`이면 빈 문구 미렌더링. 불러오는 중·오류·검색 불일치 문구는 유지 |
| 3 | P2 | 커밋 상세에서 본문이 없는 커밋도 "본문이 없는 커밋입니다." 카드가 공간을 차지 | `04-commit-detail.png` | `CommitMessage`에서 본문이 있을 때만 본문 카드 렌더링 |
| 4 | P2 | AI Agents 로그인 행 "선택한 CLI에서 로그인"이 무엇을 선택하라는 것인지 모호 | `08-agents.png` | "설치된 CLI에서 직접 로그인"으로 문구 수정 |
| 5 | P2 | 실행 파일이 없는 Agent도 "사용하기"가 활성화되어 실행 시점에야 실패 | `08-agents.png` Codex 카드 "실행 파일 확인 필요" 상태에서 버튼 활성 | `AgentSettings`에서 미설치 Agent의 "사용하기" 비활성화 + 사유(title/aria-description). `check-desktop.mjs`의 토글 검사를 fixture IPC로 바꿔 머신 비의존화, `check-product-quality.mjs`에 미설치 Agent 비활성 단언 추가 |
| 6 | P2 | 브랜치 비교 화면에서 비교 방향과 Merge·Rebase 적용 대상이 화면에 드러나지 않음 | `14-compare.png` | 비교 컨트롤 아래 "A의 변경을 B에 반영하는 방향으로 비교합니다. Merge·Rebase는 현재 체크아웃한 브랜치에 적용됩니다." 안내 추가 (`ComparisonWorkspace`) |
| 7 | P2 | 커밋 상세를 크게 볼 때 파일이 1개여도 목록에서 한 번 더 눌러야 diff가 보임 | `04-commit-detail.png` | `DiffFileBrowser`가 확장(preview) 상태에서 파일 1개 diff를 바로 표시. 목록으로 돌아가기 유지, 인라인 동작은 그대로. `SingleFileExpanded` 스토리 추가 |
| 8 | P2 | "가져올/반영할 브랜치"만으로는 GitHub compare의 base/compare에 익숙한 사용자가 기준 쪽을 바로 알기 어려움 | `14-compare.png`, 사용자 결정(병기) | `SelectField`에 보조 표기 `hint` 추가 후 "가져올 브랜치 (비교)"·"반영할 브랜치 (기준)"으로 병기. `BranchComparison` 그래프 헤더도 같은 표기. Merge 동작과 연결된 기존 용어·그래프 영역 이름은 유지. `SelectField/WithHint` 스토리, E2E combobox 이름 갱신 |

## 확인했으나 유지(근거 있음)

- **Fetch/Pull/Push `—` 배지·Pop 비활성**: 원격 미설정·Stash 0개일 때 이미 비활성화되고 사유가 title/aria-description에 있음 (`RemoteWorkspace.tsx:190-197`).
- **커밋 선택 → 파일 클릭 → diff 탭**: IDE식 탭 열기 패턴으로 의도된 동작. 패널 확장(⛶) 시 diff 미리보기 제공. 기본 펼침 변경은 화면 점유가 커져 보류.
- **AI Agents 배지+버튼 토글**: IMPLEMENTATION.md:489에 명시된 의도된 패턴. 실행 파일 없이 "사용하기"를 누를 수 있던 점은 수정 5로 해소.
- **팀 현황 "계정 관리 · 0개 연결" 펼침**: 계정이 없을 때 연결 행동을 바로 보여주는 온보딩 역할.
- **Stash "미추적 파일도 보관" 기본 체크**: 미체크 시 보관 후에도 파일이 남아 사용자가 오인할 위험이 있어 현행 유지.

## 남은 과제(다음 리뷰 후보)

- 없음. 이전 후보 2건은 다음과 같이 정리했다.
  - 비교 용어: 사용자 결정으로 기준/비교를 병기(수정 8). 전면 교체는 하지 않는다.
  - 커밋 상세 인라인 패널의 diff 자동 표시: 사용자 결정으로 현행 유지. 클릭 1회로 넓은 diff 탭을 여는 IDE식 패턴을 유지하고, 확장(⛶) 시 자동 표시(수정 7)로 충분하다.
