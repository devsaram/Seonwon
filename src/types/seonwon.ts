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
  name_title: string; // 묘호, 시호, 작호 (예: "세종", "사도세자")
  name_given?: string; // 본명/휘 (예: "이도")
  gender: 'M' | 'F' | 'UNKNOWN';
  birth_year?: number; // 타임라인 필터용 정수 (기원전은 음수)
  death_year?: number;
  date_display?: string; // UI 표시용 문자열 (예: "1397 ~ 1450", "생몰년 미상")
  role_type: RoleType;
  rank_badge?: string; // 후궁 품계, 세자 등 (예: "희빈", "숙빈", "세자")
  bio_memo?: string; // 주요 업적 및 학습 메모
  pos_x: number; // 캔버스 X 좌표
  pos_y: number; // 캔버스 Y 좌표
}

export interface Union {
  union_id: string;
  partner_a_id: string;
  partner_b_id: string;
  union_type: UnionType;
  order_index: number; // 정실/후궁 정렬 순서
  is_collapsed: boolean; // 배우자 및 소생 자녀 접기 상태
}

export interface Parentage {
  parentage_id: string;
  parent_id: string;
  child_id: string;
  union_id?: string; // 다처제에서 특정 배우자 소생 연결용
  relation_type: RelationType;
  legitimacy: LegitimacyType;
}

export interface Reign {
  reign_id: string;
  person_id: string;
  dynasty_order?: number; // 왕조 대수 (추존왕은 undefined)
  is_manual_order?: boolean; // 사용자가 대수를 임의로 지정했는지 여부
  start_year?: number;
  is_manual_start_year?: boolean; // 사용자가 즉위년을 임의로 지정했는지 여부
  end_year?: number;
  is_manual_end_year?: boolean; // 사용자가 퇴위/승하년을 임의로 지정했는지 여부
  status: ReignStatus;
  succession_type: SuccessionType;
}

export interface HistoricalEvent {
  event_id: string;
  event_name: string; // 예: "임진왜란", "예송논쟁"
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

// --- UI & Interaction Types ---

export type AppMode = 'home' | 'editor' | 'quiz';
export type ViewFilter = 'all' | 'monarchs';
export type QuizMaskField = 'name' | 'reign' | 'bio';
export type QuizScope = 'all' | 'monarchs' | 'event';
export type QuizInputMode = 'flashcard' | 'text';

export interface QuizConfig {
  maskedFields: QuizMaskField[];
  scope: QuizScope;
  eventId?: string;
  inputMode: QuizInputMode;
}

export interface QuizSessionState {
  active: boolean;
  config: QuizConfig;
  targetPersonIds: string[];
  revealedByPerson: Record<string, boolean>;
  textAnswers: Record<string, string>;
  textCorrectness: Record<string, boolean | null>;
  grades: Record<string, 'MASTERED' | 'REVIEW_NEEDED'>;
  showSummary: boolean;
}

export type EdgeCategory =
  | 'UNION_PRIMARY'
  | 'UNION_SECONDARY'
  | 'PARENT_LEGITIMATE'
  | 'PARENT_ILLEGITIMATE'
  | 'PARENT_ADOPTIVE'
  | 'SUCCESSION_NON_DIRECT';

export type RelativeKind =
  | 'parent'
  | 'child_legitimate'
  | 'child_illegitimate'
  | 'child_adoptive'
  | 'spouse_primary'
  | 'spouse_secondary'
  | 'sibling';

export interface SeonwonEdgeData extends Record<string, unknown> {
  category: EdgeCategory;
  sourceKind: 'union' | 'parentage' | 'succession';
  sourceRecordId: string;
  unionType?: UnionType;
  successionType?: SuccessionType;
  archIndex?: number;
  busY?: number;
  curveOffset?: number;
  label?: string;
  isDimmed?: boolean;
  isHighlighted?: boolean;
}

export interface SeonwonNodeData extends Record<string, unknown> {
  person: Person;
  reign?: Reign;
  events: HistoricalEvent[];
  spouseCount: number;
  collapsedSpouseCount: number;
  hasAnyCollapsedUnion: boolean;
  isIllegitimateChild: boolean;
  isAdoptiveChild: boolean;
  isDimmed: boolean;
  isSearchMatch: boolean;
  isLineageHighlighted: boolean;
  isReigningInTimeline: boolean;
  isQuizTarget: boolean;
}

export interface SeonwonUnionNodeData extends Record<string, unknown> {
  unionId: string;
  primaryPartnerId: string;
  secondaryPartnerId: string;
  unionType: UnionType;
  archIndex: number;
  label?: string;
  isDimmed: boolean;
}
