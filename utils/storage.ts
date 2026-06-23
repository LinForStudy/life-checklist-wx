export interface CustomItem {
  id: string;
  name: string;
  categoryTitle: string;
  custom: true;
}

export interface ScenarioProgress {
  checked: Record<string, boolean>;
  customItems: CustomItem[];
  hiddenItemIds: string[];
  updatedAt?: string;
}

export interface CustomScenarioItem {
  id: string;
  name: string;
  custom: boolean;
}

export interface CustomScenarioGroup {
  id?: string;
  title: string;
  items: CustomScenarioItem[];
}

export interface CustomScenario {
  id: string;
  categoryId: string;
  name: string;
  summary: string;
  customScenario: true;
  groups: CustomScenarioGroup[];
}

export interface LocalState {
  version: number;
  scenarios: Record<string, ScenarioProgress>;
  favorites: Record<string, boolean>;
  recent: string[];
  customScenarios: Record<string, CustomScenario>;
}

// Managed item edits are staged in the page and saved together to hiddenItemIds and customItems.
// Runtime uses utils/storage.js. This file documents the persisted state shape.
