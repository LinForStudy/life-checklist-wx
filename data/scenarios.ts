export interface ChecklistItem {
  id: string;
  name: string;
  custom: boolean;
}

export interface ChecklistGroup {
  id?: string;
  title: string;
  items: ChecklistItem[];
}

export interface Scenario {
  id: string;
  categoryId: string;
  name: string;
  summary: string;
  groups: ChecklistGroup[];
  icon?: string;
  iconPath?: string;
  badge?: string;
  isRecommended?: boolean;
  customScenario?: boolean;
}

export interface ScenarioCategory {
  id: string;
  name: string;
  hint: string;
}

export const categories: ScenarioCategory[] = [
  { id: 'travel', name: '出行', hint: '旅行、露营、出差、带娃出门' },
  { id: 'home', name: '家庭', hint: '搬家、装修、整理、聚会采购' },
  { id: 'health', name: '母婴健康', hint: '待产、住院、体检、常备药箱' },
  { id: 'study', name: '学习办事', hint: '开学、考试、入职、证件办理' },
  { id: 'growth', name: '成长陪伴', hint: '安全、习惯、阅读、亲子沟通' }
];

export const categoryIconMap: Record<string, string> = {
  travel: 'travel-bag',
  home: 'house',
  health: 'medical-kit',
  study: 'exam-paper',
  growth: 'growth'
};

export const scenarioIconMap: Record<string, string> = {
  'short-trip': 'travel-bag',
  'long-trip': 'suitcase',
  'abroad-trip': 'passport',
  camping: 'tent',
  'road-trip': 'car',
  'business-trip': 'briefcase',
  'kid-outing': 'travel-bag',
  'pet-outing': 'pet',
  moving: 'moving-box',
  'renovation-prep': 'house',
  'deep-clean': 'broom',
  'new-year-shopping': 'shopping-bag',
  'family-party': 'party',
  declutter: 'storage-box',
  'maternity-bag': 'baby-bag',
  'baby-hospital': 'medical-kit',
  'adult-hospital': 'hospital',
  'elder-hospital': 'hospital',
  'physical-exam': 'medical-kit',
  'medicine-box': 'medicine-box',
  'school-start': 'school-bag',
  exam: 'exam-paper',
  onboarding: 'briefcase',
  documents: 'id-card',
  'summer-companion': 'growth',
  'summer-safety': 'growth',
  'parent-child-mental-safety': 'growth',
  'reading-expression': 'exam-paper',
  'writing-study-habits': 'exam-paper',
  'screen-time-management': 'growth',
  'school-ready': 'school-bag'
};

// Runtime uses data/scenarios.js in the mini program. This file keeps the
// public data shape available for future TypeScript migration.
