# [AGENT SPEC] 선원 (璿源 / Seonwon) — 역사 학습용 왕조 가계도 웹 서비스

> **문서 목적:** 본 문서는 AI 코딩 에이전트 및 개발자가 '선원(Seonwon)' 웹 애플리케이션을 설계·구현하기 위한 단일 진실 공급원(SSOT)이다. 모든 UI, 데이터 스키마, 상태 관리, 상호작용 로직은 본 명세서를 기준으로 구현한다.

---

## 1. 서비스 정체성 및 브랜드 가이드라인

* **서비스명:** **선원 (璿源 / Seonwon)** — 조선 왕실 족보인 '선원록'에서 착안한 이름.
* **핵심 가치:** 다처제, 양자, 방계 승계 등 복잡한 왕조 계보를 직관적으로 시각화하고, 타임라인 및 블라인드 퀴즈를 통해 역사 흐름을 학습하는 **로컬 우선(Local-First) 인터랙티브 캔버스**.
* **디자인 테마 ("모던 아카이브 / Modern Archive"):**
  * **컬러 시스템 (Light Mode 기본):**
    * `Canvas Background`: `#F9F8F4` (웜 페이퍼) + `#E5E2D9` 미세 도트 그리드
    * `Surface / Card`: `#FFFFFF` (퓨어 화이트)
    * `Primary Text`: `#1E242B` (먹색 / Ink Charcoal)
    * `Primary Accent`: `#1E3A5F` (로열 네이비 — 주요 액션, 선택 테두리, 계승선)
    * `Secondary Accent`: `#C59B27` (앤틱 골드 — 군주 강조, 왕관, 퀴즈 정답)
    * `Alert / Special`: `#8C2F39` (딥 버건디 — 폐위, 반정/찬탈, 오답, 제본 포인트)
  * **컬러 시스템 (Dark Mode 옵션):**
    * `Canvas`: `#12161C` / `Surface`: `#1C222B` / `Gold`: `#E0B84C` / `Blue`: `#5887C6`
  * **타이포그래피:**
    * 제목·왕조명·인물 묘호(Title): 명조 계열 (`Noto Serif KR`, `MaruBuri`)
    * UI 컨트롤·연도·업적 본문(Body/Mono): 산세리프 계열 (`Pretendard`, `Inter`)

---

## 2. 기술 스택 및 아키텍처 (Local-First)

별도의 백엔드 서버나 원격 DB 없이 **브라우저 내 완결형(Client-Side Only)**으로 동작하며, 추후 클라우드 확장이 가능하도록 정규화된 JSON 스키마를 유지한다.

| 영역 | 기술 스택 | 구현 지침 |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) + TypeScript | 정적 배포(SSG/SPA) 최적화, 엄격한 타입 정의 |
| **Infinite Canvas** | `@xyflow/react` (React Flow) | 커스텀 노드(인물 카드) 및 커스텀 엣지(특수 관계선) 구현 |
| **Graph Layout** | `dagre` (MVP) → `elkjs` (고도화) | 계층형 자동 정렬 및 직각 꺾임선(Orthogonal) 라우팅 |
| **State & History** | `zustand` + `zundo` | 전역 상태 관리 및 실행 취소/다시 실행(Undo/Redo) 지원 |
| **Local Storage** | `IndexedDB` (`dexie`) 또는 `localStorage` | 자동 저장(Debounce 1000ms) + `.json` 파일 내보내기/불러오기 |
| **UI & Styling** | Tailwind CSS + `shadcn/ui` | 인스펙터 패널, 모달, 필터 UI 구현 |
| **Export** | `html-to-image` + `jsPDF` | 캔버스 영역 고해상도 PNG, SVG, PDF 변환 |

---

## 3. UI 레이아웃 및 핵심 UX 플로우

### 3.1 5분할 컨텍스트 레이아웃 (Desktop 기준)
1. **상단 글로벌 바 (Height: `56px`, 고정):** 브랜드 로고('선원'), 프로젝트명 편집, **모드 전환 스위치(`에디터` ↔ `퀴즈`)**, 뷰 필터(`전체 보기` / `왕위 계승자만 보기`), 실행 취소/다시 실행, JSON 백업·이미지 내보내기.
2. **좌측 탐색 패널 (Width: `240px`, 접기 가능):** 인물 빠른 검색, 사건 태그 필터(예: `임진왜란`), 왕조 계보 트리 아웃라인(클릭 시 해당 노드로 캔버스 포커스 이동).
3. **중앙 무한 캔버스 (Remaining Area):** React Flow 캔버스, 우하단 줌 컨트롤·미니맵·자동 정렬 트리거, 좌하단 접이식 범례(Legend).
4. **우측 속성 인스펙터 (Width: `320px`, 선택 시 슬라이드 인):** 선택한 인물 또는 관계선의 상세 데이터 편집(묘호, 휘, 생몰년, 재위 기간, 업적 메모, 사건 태그).
5. **하단 타임라인 바 (Height: `48px`, 토글 가능):** 연도 슬라이더. 특정 연도 선택 시 해당 연도에 생존(`birth_year <= Y <= death_year`)하거나 재위 중인 인물 노드를 하이라이트하고 나머지는 흐리게(`opacity: 0.25`) 처리.

### 3.2 핵심 UX 플로우
* **인물 추가 및 관계 연결:**
  * 노드 호버/선택 시 상·하·좌·우 방향성 `+` 핸들 노출 (상: 부모, 하: 자녀, 좌·우: 배우자·형제).
  * 하단 `+` 클릭 시 관계 유형 선택 메뉴(`적자`, `서자`, `양자`) 팝업 → 선택 즉시 해당 스타일의 관계선 연결 및 주변 노드 좌표 자동 보정.
  * 생성 직후 카드 내 이름 필드 자동 포커스(인라인 입력). 단축키 지원: `Tab`(하위 세대 자녀 추가), `Enter`(동일 세대 형제 추가).
* **다처제 접기/펼치기 & 혈통 추적:**
  * 배우자가 다수인 군주 노드에 `배우자 N명` 배지 표시. 클릭 시 배우자 노드 및 해당 소생 자녀 그룹을 접거나 펼침(`is_collapsed`).
  * 인물 카드 길게 호버 시 직계 조상·직계 후손 경로만 하이라이트(혈통 추적 모드).
* **블라인드(퀴즈) 모드:**
  * 모드 전환 시 설정 모달 노출: 가릴 항목 복수 선택(`이름/묘호`, `재위 기간`, `주요 업적`), 출제 범위(`전체`, `군주만`, `특정 사건 태그`), 풀이 방식(`플래시카드 클릭 확인` vs `주관식 텍스트 입력`).
  * 좌·우 편집 패널 자동 숨김, 선택 필드는 `?` 블록으로 마스킹.
  * 정답 확인 후 노드 하단에 `[알고 있음]` / `[다시 볼 것]` 평가 버튼 제공. 종료 시 결과 요약 및 **`[다시 볼 것만 재시험]`** 실행 지원.

---

## 4. 캔버스 시각 규칙 (Visual Specification)

모든 노드와 엣지는 흑백 출력 및 색약 접근성을 위해 **색상 + 형태/선 패턴 + 아이콘**을 복합 적용한다.

### 4.1 인물 카드 (Custom Nodes)
| `role_type` / 상태 | 크기 및 형태 | 테두리 (Border) | 배경 및 아이콘/배지 |
| :--- | :--- | :--- | :--- |
| **왕 (군주)** | 대형 (`1.2x`), 직사각형 | `2px solid` (골드/네이비) | 은은한 골드 틴트 배경, 좌상단 **채워진 왕관 아이콘** + 대수 배지(`4대`) |
| **폐위된 왕** | 대형 (`1.2x`), 직사각형 | `2px dashed` (버건디/다크) | 저채도 회색 배경, **금 간/기울어진 왕관 아이콘** + `폐위` 태그 |
| **추존왕** | 대형 (`1.2x`), 직사각형 | `1.5px double` (연골드) | 화이트 배경, **윤곽선 왕관 아이콘** + `추존` 태그 |
| **왕비 (정실)** | 중형 (`1.0x`), 둥근 모서리 | `1.5px solid` (와인/퍼플) | 화이트 배경 + 좌측 컬러 바, **티아라 아이콘** |
| **후궁 (측실)** | 소형 (`0.85x`), 둥근 모서리 | `1px solid` (연회색) | 화이트 배경, 아이콘 생략 + 품계 배지(`빈`, `귀인` 등) |
| **적자 (대군·공주)** | 중형 (`1.0x`), 둥근 모서리 | `1.5px solid` (네이비) | 화이트 배경 (세자 책봉 시 `세자` 배지) |
| **서자 (군·옹주)** | 소형/중형, 둥근 모서리 | `1px dashed` (그레이 블루) | 화이트 배경, `서` 태그 (전체 표시 토글 가능) |

* **시맨틱 줌(Semantic Zoom):** `zoom < 0.5` 이하 축소 시 생몰년·품계·사건 배지 DOM 렌더링을 생략하고 `아이콘 + 이름(묘호)`만 크게 렌더링하여 성능을 확보한다.

### 4.2 관계선 (Custom Edges)
| 관계 유형 | 선 패턴 (Stroke) | 색상 및 두께 | 보조 기호 |
| :--- | :--- | :--- | :--- |
| **정실 혼인 (수평)** | 실선 (`solid`) | `2px`, 다크 그레이/버건디 | 선 중앙에 이중 고리(`∞`) 또는 마름모 기호 |
| **측실 혼인 (수평)** | 짧은 점선 (`dotted`) | `1.5px`, 미디엄 그레이 | 기호 없음 |
| **적자 출생 (수직)** | 실선 (`solid`) | `2px`, 다크 슬레이트 | 직각 꺾임선 (`SmoothStep` / `Orthogonal`) |
| **서자 출생 (수직)** | 긴 점선 (`dashed`) | `1.5px`, 라이트 슬레이트 | 직각 꺾임선 |
| **양자 / 입양** | 1점 쇄선 (`dash-dot`) | `1.5px`, 청록색 (`#0D9488`) | 양자 방향으로 **빈 화살표(`▷`)** |
| **비직계 왕위 계승** | 굵은 실선 (`solid`) | `2.5px`, 앤틱 골드 (`#C59B27`) | 계승 방향으로 **채워진 화살표(`▶`)** (반정은 아이콘 병기) |

---

## 5. 데이터 모델 (TypeScript Schema)

브라우저 스토리지에 저장되는 단일 프로젝트(`SeonwonTreeData`)의 JSON 구조는 다음과 같다.

```typescript
export type RoleType = 'MONARCH' | 'CONSORT' | 'CONCUBINE' | 'ROYAL';
export type UnionType = 'PRIMARY' | 'SECONDARY' | 'DIVORCED';
export type RelationType = 'BIOLOGICAL' | 'ADOPTIVE';
export type LegitimacyType = 'LEGITIMATE' | 'ILLEGITIMATE' | 'NONE';
export type ReignStatus = 'NORMAL' | 'DEPOSED' | 'POSTHUMOUS' | 'ABDICATED';
export type SuccessionType = 'DIRECT' | 'BROTHER' | 'COLLATERAL' | 'COUP';

export interface SeonwonTreeData {
  tree: {
    tree_id: string;
    title: string;
    created_at: string;
    updated_at: string;
  };
  persons: Person[];
  unions: Union[];
  parentages: Parentage[];
  reigns: Reign[];
  events: HistoricalEvent[];
  person_events: PersonEvent[];
  quiz_logs: QuizLog[];
}

export interface Person {
  person_id: string;
  name_title: string;      // 묘호, 시호, 작호 (예: "세종", "사도세자")
  name_given?: string;     // 본명/휘 (예: "이도")
  gender: 'M' | 'F' | 'UNKNOWN';
  birth_year?: number;     // 타임라인 필터용 정수 (기원전은 음수)
  death_year?: number;
  date_display?: string;   // UI 표시용 문자열 (예: "1397 ~ 1450", "생몰년 미상")
  role_type: RoleType;
  rank_badge?: string;     // 후궁 품계 등 (예: "희빈", "숙빈")
  bio_memo?: string;       // 주요 업적 및 학습 메모
  pos_x: number;           // 캔버스 X 좌표
  pos_y: number;           // 캔버스 Y 좌표
}

export interface Union {
  union_id: string;
  partner_a_id: string;
  partner_b_id: string;
  union_type: UnionType;
  order_index: number;     // 정실/후궁 정렬 순서
  is_collapsed: boolean;   // 배우자 및 소생 자녀 접기 상태
}

export interface Parentage {
  parentage_id: string;
  parent_id: string;
  child_id: string;
  union_id?: string;       // 다처제에서 특정 배우자 소생 연결용
  relation_type: RelationType;
  legitimacy: LegitimacyType;
}

export interface Reign {
  reign_id: string;
  person_id: string;
  dynasty_order?: number;  // 왕조 대수 (추존왕은 undefined)
  start_year?: number;
  end_year?: number;
  status: ReignStatus;
  succession_type: SuccessionType;
}

export interface HistoricalEvent {
  event_id: string;
  event_name: string;      // 예: "임진왜란", "예송논쟁"
  event_year?: number;
}

export interface PersonEvent {
  person_id: string;
  event_id: string;
  role_note?: string;
}

export interface QuizLog {
  person_id: string;
  status: 'MASTERED' | 'REVIEW_NEEDED';
  last_tested_at: string;
}
```

---

## 6. 개발 단계별 구현 체크리스트 (Roadmap)

### Phase 1: Core Editor & Storage (MVP)
* [ ] 프로젝트 초기 세팅 (Next.js + TypeScript + Tailwind + shadcn/ui + React Flow + Zustand/Zundo).
* [ ] 모던 아카이브 디자인 토큰(컬러, 명조/산세리프 폰트, 도트 그리드 캔버스) 적용.
* [ ] `Persons`, `Unions`, `Parentage`, `Reigns` 기반 커스텀 노드 및 커스텀 엣지 렌더러 구현.
* [ ] 방향성 `+` 핸들을 통한 인라인 노드 생성 및 `dagre` 기반 자동 레이아웃 정렬.
* [ ] 우측 속성 인스펙터 패널을 통한 상세 정보 및 재위 이력 편집.
* [ ] 브라우저 스토리지(`IndexedDB` 또는 `localStorage`) 자동 저장 + `.json` 파일 Export/Import + PNG/PDF 내보내기.
* [ ] 기본 내장 템플릿(예: 조선 왕조 전체 계보) 정적 JSON 제공 및 복제 생성 기능.

### Phase 2: Learning & Advanced Layout
* [ ] 블라인드(퀴즈) 모드 구현 (항목 마스킹, 플래시카드/주관식 전환, 자가 평가 및 오답 재시험).
* [ ] 하단 타임라인 슬라이더 연동 (연도별 생존·재위 필터링).
* [ ] 좌측 탐색 패널 구현 (인물 검색, 사건 태그 필터링, 계보 트리 아웃라인).
* [ ] 다처제 그룹 접기/펼치기(`is_collapsed`) 및 호버 기반 직계 혈통 추적 하이라이트.
* [ ] 레이아웃 엔진을 `elkjs`로 고도화하여 다처제·양자 교차선 최소화.