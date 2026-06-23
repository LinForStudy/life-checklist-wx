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
  { id: 'study', name: '学习办事', hint: '开学、考试、入职、证件办理' }
];

// Runtime uses data/scenarios.js in the mini program. This file keeps the
// public data shape available for future TypeScript migration.
