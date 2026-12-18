<div align="center">
  <img src="./public/logo.svg" alt="선원 (璿源 / Seonwon) 로고" width="88" height="88" />
  <h1>선원 (璿源 / Seonwon)</h1>
  <p><strong>역사 학습용 로컬 우선 인터랙티브 왕조 가계도 스튜디오 (Interactive Dynasty Genealogy Studio)</strong></p>
  <p>
    다처제, 양자, 방계 승계 등 복잡한 왕조 계보를 직관적인 관계선으로 시각화하고, 연대기 타임라인과 블라인드 퀴즈로 역사 흐름을 학습할 수 있는 웹 애플리케이션입니다.
  </p>
  <p>
    <a href="https://seonwon.vercel.app/" target="_blank"><strong>https://seonwon.vercel.app/</strong></a>
  </p>
</div>

---

## 주요 기능

### 1. 시작화면 & 프로젝트 관리
* **시작화면 대시보드:** 서비스 안내와 함께 **새 가계도 만들기**, **저장된 내 가계도 목록**, **`*.seonwon.json` 불러오기**, **조선 왕조 27대 템플릿 체험(에디터 · 퀴즈)** 제공
* **로컬 우선 자동 저장 & 스키마 유효성 검증:** 별도 서버 없이 브라우저 `IndexedDB`(`Dexie`)에 1초 디바운스로 자동 저장(`localStorage` 폴백 지원)하며, 백업 파일은 `*.seonwon.json` 형식으로 내보내고 불러올 때 파일 형식·필수 필드·참조 무결성을 엄격히 검증해 오류 사유를 경고 모달로 안내
* **모던 아카이브 테마 (라이트 / 다크):** 웜 페이퍼(`#F9F8F4`) 도트 그리드 캔버스, 로열 네이비(`#1E3A5F`) · 앤틱 골드(`#C59B27`) · 딥 버건디(`#8C2F39`) 컬러 토큰과 명조(`Noto Serif KR`) · 산세리프(`Pretendard`/`Inter`) 타이포그래피 적용

### 2. 왕조 특화 인터랙티브 계보 캔버스
* **역할·상태별 맞춤 인물 카드:** 군주(정상/폐위/추존), 왕비(정실), 후궁(측실), 왕족(남 `♂` / 여 `♀`, 적자/서자)을 색상·테두리 패턴·아이콘·모서리 형태로 복합 구분하고, 태그가 없는 일반 노드는 높이를 내용에 맞게 간결히 정렬
* **복수 정실(계비) · 혼인 결절점(`∞` / `·`) 자손 트리:** 왕과 배우자 사이에 혼인 결절점(`UnionNode`)을 배치해 자손 트리가 부부 사이에서 자연스럽게 분기되며, 기존 인물 노드끼리도 자유롭게 혼인 연결 및 정실/후궁/폐비 유형 전환 가능
* **무게중심 기반 자동 정렬 & 겹침 없는 연결선 라우팅:** `@dagrejs/dagre` + Union-Find 수평 클러스터링으로 동일 세대 노드를 수직 중앙 정렬하고, 배우자를 부모·자녀 위치 무게중심에 따라 좌·우 최적 배치하며, 가족·입양별 고유 수평 버스 레인(`busY`)과 외곽 곡선 계승선(`반정`/`방계`/`형제`)으로 선 겹침을 최소화
* **시맨틱 줌 · 다처제 접기 · 혈통 추적:** `zoom < 0.5` 축소 시 아이콘·이름 중심의 경량 뷰로 전환, `배우자 N명` 배지 클릭으로 배우자·소생 그룹 접기/펼치기, 카드 길게 호버 시 직계 조상·후손 혈통 하이라이트

### 3. 빠른 편집 워크플로우 & 자동 연쇄 계산
* **방향성 `+` 핸들 & 인라인 편집:** 카드 상·하·좌·우 `+` 버튼과 혼인 결절점 `+` 버튼으로 선대·적자·서자·양자·정실·후궁·형제를 즉시 추가하고 생성 직후 이름 인라인 입력 지원 (`Cmd/Ctrl+Z` 최대 50단계 실행 취소/다시 실행)
* **재위 대수 · 즉위년 · 퇴위년 자동 연동:** 왕조 대수(`dynasty_order`)를 즉위 순으로 자동 카운트하고, 즉위년은 선대왕의 퇴위/승하년에, 퇴위/승하년은 해당 인물의 사망년에 자동 동기화(언제든 수동 수정 및 `자동 복원` 가능)
* **기원전(BC) 연도 자동 표기:** 음수 연도(`-57` 등) 입력 시 카드·타임라인·사건 태그·시작화면 전반에 `BC 57` 형식으로 자동 표기

### 4. 연대기 타임라인 & 사건 태그 탐색
* **하단 연대기 슬라이더:** 특정 연도를 선택하거나 자동 재생하면 해당 시점에 생존하거나 재위 중이던 인물만 선명하게 강조(재위 군주 배지 표시)하고 나머지 노드는 흐리게 처리
* **좌측 탐색 패널:** 인물 빠른 검색, 연도순 자동 정렬되는 역사 사건 태그 필터(`#임진왜란`, `#예송논쟁` 등), 왕조 계보 아웃라인 클릭 포커스 이동 지원
* **사건 태그 자동 정리 & 일괄 삭제:** 어떤 인물과도 연결되지 않은 사건 태그는 자동 삭제되며, 좌측 패널에서 `일괄 삭제`(선택 삭제 / 전체 삭제)로 빠르게 관리 가능

### 5. 블라인드 퀴즈 & 오답 재시험
* **맞춤 출제 설정:** 가릴 항목(`이름/묘호`, `재위 기간`, `주요 업적`), 출제 범위(`군주만`, `전체 인물`, `사건 태그별`), 풀이 방식(`플래시카드 클릭 확인` vs `주관식 텍스트 입력`) 선택
* **자가 평가 & 집중 복습:** 정답 확인 후 `[알고 있음]` / `[다시 볼 것]`을 기록하고, 종료 시 정답률 요약 및 **`[다시 볼 것만 재시험]`** 기능 제공

### 6. 고해상도 내보내기 & 내장 템플릿
* **PNG / SVG / PDF 내보내기:** 캔버스 전체 영역을 고해상도(2x) PNG, 벡터 SVG, 인쇄용 PDF 문서로 출력
* **내장 역사 템플릿:** **조선 왕조 전체 계보 (27대)**, **숙종·영정조 집중 계보**, **빈 가계도** 기본 제공 및 사본 복제 생성 지원

---

## 기술 스택

| 영역 | 기술 |
| --- | --- |
| **프레임워크** | Next.js 15 (App Router, Static Export), React 19, TypeScript 5, Tailwind CSS v4 |
| **무한 캔버스 & 레이아웃** | `@xyflow/react` (React Flow v12), `@dagrejs/dagre` |
| **상태 관리 & 히스토리** | Zustand 5, Zundo 2 (Undo/Redo) |
| **로컬 저장소** | Dexie 4 (IndexedDB + `localStorage` 폴백) |
| **아이콘** | Lucide React |
| **내보내기 & 포맷** | `html-to-image` (PNG/SVG), `jsPDF` (PDF), `*.seonwon.json` |
| **호스팅** | Vercel |

---

## 디렉토리 구조

```text
Seonwon/
├── next.config.ts                    # Next.js 정적 배포(output: 'export') 설정
├── public/                           # 파비콘, webmanifest, 브랜드 로고 (logo.svg)
├── 로마_율리우스_클라우디우스_왕조.seonwon.json  # 로마 1~5대 황제 예시 가계도 파일
└── src/
    ├── app/
    │   ├── layout.tsx                # 메타데이터, 아이콘, 폰트(Noto Serif KR · Pretendard · Inter)
    │   ├── page.tsx                  # 메인 진입점
    │   └── globals.css               # 모던 아카이브 라이트/다크 토큰 및 React Flow 스타일
    ├── types/
    │   └── seonwon.ts                # SeonwonTreeData, Person, Union, Parentage, Reign, Event, Quiz 타입
    ├── data/
    │   └── joseonTemplate.ts         # 조선 왕조 27대 · 숙종·영정조 집중 · 빈 가계도 템플릿
    ├── lib/
    │   ├── layout.ts                 # Union-Find 수평 클러스터링 & 무게중심 최적화 Dagre 레이아웃
    │   ├── graphTransform.ts         # 혼인 결절점(UnionNode), 레인 분리(busY), 필터/퀴즈 상태 변환
    │   ├── storage.ts                # Dexie IndexedDB 영속화 및 *.seonwon.json 스키마 유효성 검증
    │   ├── exportCanvas.ts           # 고해상도 PNG · SVG · PDF 내보내기
    │   └── utils.ts                  # BC 연도 포맷터, 재위 대수/연도 자동 연동, 사건 연도순 정렬, 혈통 BFS
    ├── store/
    │   └── useSeonwonStore.ts        # Zustand + Zundo 전역 상태, 자동 저장, 퀴즈 세션 관리
    └── components/
        ├── SeonwonWorkspace.tsx      # 시작화면 ↔ 5분할 워크스페이스 전환 및 단축키 바인딩
        ├── TopBar.tsx                # 상단 글로벌 바 (로고, 모드 전환, 뷰 필터, Undo/Redo, 내보내기)
        ├── LeftSidebar.tsx           # 인물 검색, 연도순 사건 태그 필터·일괄 삭제, 계보 아웃라인
        ├── RightInspector.tsx        # 인물·재위·복수 정실/기존 노드 혼인 연결·사건·관계선 편집
        ├── TimelineBar.tsx           # 하단 연대기 슬라이더 및 자동 재생
        ├── home/
        │   └── HomeScreen.tsx        # 시작화면 대시보드 (빠른 시작, 내 가계도 목록, 가이드)
        ├── canvas/
        │   ├── GenealogyCanvas.tsx   # React Flow 캔버스, 도트 그리드, 미니맵, 범례, 퀴즈 HUD
        │   ├── PersonNode.tsx        # 역할·성별·상태별 인물 카드, 시맨틱 줌, + 핸들, 퀴즈 UI
        │   ├── UnionNode.tsx         # 왕-배우자 사이 혼인 결절점(∞/✕/·) 및 소생 자녀 빠른 추가
        │   └── RelationEdge.tsx      # 레인 분리 직각선, 상단 아치 혼인선, 오프셋 곡선 계승선
        ├── quiz/
        │   ├── QuizSetupModal.tsx    # 블라인드 퀴즈 설정 모달
        │   └── QuizSummaryModal.tsx  # 결과 요약 및 오답 재시험 모달
        └── modals/
            ├── ProjectModal.tsx      # 로컬 보관함 및 내장 템플릿 복제 모달
            └── ImportErrorModal.tsx  # 유효하지 않은 *.seonwon.json 경고 모달
```

---

## 주요 단축키 & 조작

| 단축키 / 조작 | 동작 |
| --- | --- |
| `Tab` | 선택한 인물의 하위 세대 자녀(적자) 추가 |
| `Enter` | 선택한 인물과 동일 세대 형제·자매 추가 |
| `카드 더블 클릭` | 카드 내 이름/묘호 인라인 빠른 편집 |
| `카드 길게 호버` | 직계 조상·직계 후손 혈통 경로 하이라이트 |
| `Cmd/Ctrl + Z` | 실행 취소 (Undo) |
| `Cmd/Ctrl + Shift + Z` | 다시 실행 (Redo) |
| `Delete` / `Backspace` | 선택한 인물 삭제 |

---

### Vercel 배포
* **서비스 URL:** https://seonwon.vercel.app/
* `next.config.ts`에 정적 배포(`output: 'export'`)가 구성되어 있어 Vercel에서 Next.js 정적 빌드로 바로 배포됩니다.
