const STORAGE_KEY = 'life-checklist-state-v1';
const CURRENT_VERSION = 2;

function defaultState() {
  return {
    version: CURRENT_VERSION,
    scenarios: {},
    favorites: {},
    recent: [],
    customScenarios: {}
  };
}

function safeObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function normalizeItem(item, fallbackId) {
  if (typeof item === 'string') {
    return { id: fallbackId, name: item, custom: false };
  }
  const source = safeObject(item);
  return {
    id: String(source.id || fallbackId),
    name: String(source.name || '').trim(),
    custom: Boolean(source.custom)
  };
}

function normalizeGroup(group, groupIndex, scenarioId) {
  const source = safeObject(group);
  const groupId = String(source.id || `${scenarioId}-group-${groupIndex}`);
  return {
    id: groupId,
    title: String(source.title || `分组 ${groupIndex + 1}`).trim(),
    items: safeArray(source.items)
      .map((item, itemIndex) => normalizeItem(item, `${scenarioId}-${groupIndex}-${itemIndex}`))
      .filter((item) => item.name)
  };
}

function normalizeScenario(scenario) {
  const source = safeObject(scenario);
  const id = String(source.id || makeId('custom'));
  return {
    id,
    categoryId: String(source.categoryId || 'travel'),
    name: String(source.name || '我的清单').trim(),
    summary: String(source.summary || '').trim(),
    customScenario: true,
    groups: safeArray(source.groups).map((group, index) => normalizeGroup(group, index, id))
  };
}

function normalizeProgress(progress) {
  const source = safeObject(progress);
  const hiddenItemIds = safeArray(source.hiddenItemIds).concat(safeArray(source.disabledItems));
  return {
    checked: safeObject(source.checked),
    customItems: safeArray(source.customItems).filter((item) => item && item.id && item.name),
    hiddenItemIds: Array.from(new Set(hiddenItemIds.map((id) => String(id)))),
    updatedAt: source.updatedAt || ''
  };
}

function normalizeState(raw) {
  const base = defaultState();
  const source = safeObject(raw);
  const scenarios = Object.keys(safeObject(source.scenarios)).reduce((map, scenarioId) => {
    map[scenarioId] = normalizeProgress(source.scenarios[scenarioId]);
    return map;
  }, {});
  const customScenarios = Object.keys(safeObject(source.customScenarios)).reduce((map, scenarioId) => {
    const scenario = normalizeScenario(source.customScenarios[scenarioId]);
    map[scenario.id] = scenario;
    return map;
  }, {});
  return {
    ...base,
    ...source,
    version: CURRENT_VERSION,
    scenarios,
    favorites: safeObject(source.favorites),
    recent: safeArray(source.recent).map((id) => String(id)),
    customScenarios
  };
}

function readState() {
  try {
    return normalizeState(wx.getStorageSync(STORAGE_KEY));
  } catch (error) {
    console.warn('读取本地清单失败', error);
    return defaultState();
  }
}

function writeState(state) {
  try {
    wx.setStorageSync(STORAGE_KEY, normalizeState(state));
  } catch (error) {
    console.warn('保存本地清单失败', error);
  }
}

function getScenarioProgress(scenarioId) {
  const state = readState();
  return normalizeProgress(state.scenarios[scenarioId]);
}

function saveScenarioProgress(scenarioId, progress) {
  const state = readState();
  state.scenarios[scenarioId] = {
    ...normalizeProgress(progress),
    updatedAt: new Date().toISOString()
  };
  writeState(state);
}

function toggleItem(scenarioId, itemId) {
  const progress = getScenarioProgress(scenarioId);
  progress.checked[itemId] = !progress.checked[itemId];
  saveScenarioProgress(scenarioId, progress);
  return progress.checked[itemId];
}

function addCustomItem(scenarioId, name, categoryTitle) {
  const progress = getScenarioProgress(scenarioId);
  const item = {
    id: makeId('custom-item'),
    name: String(name || '').trim(),
    categoryTitle: categoryTitle || '自定义',
    custom: true
  };
  if (!item.name) return null;
  progress.customItems.push(item);
  saveScenarioProgress(scenarioId, progress);
  return item;
}

function updateCustomItem(scenarioId, itemId, name) {
  const progress = getScenarioProgress(scenarioId);
  const nextName = String(name || '').trim();
  if (!nextName) return null;
  const found = progress.customItems.find((item) => item.id === itemId);
  if (!found) return null;
  found.name = nextName;
  saveScenarioProgress(scenarioId, progress);
  return found;
}

function deleteCustomItem(scenarioId, itemId) {
  const progress = getScenarioProgress(scenarioId);
  progress.customItems = progress.customItems.filter((item) => item.id !== itemId);
  delete progress.checked[itemId];
  saveScenarioProgress(scenarioId, progress);
}

function saveHiddenItemIds(scenarioId, ids) {
  const progress = getScenarioProgress(scenarioId);
  progress.hiddenItemIds = Array.from(new Set(safeArray(ids).map((id) => String(id))));
  saveScenarioProgress(scenarioId, progress);
  return progress.hiddenItemIds;
}

function saveManagedItems(scenarioId, hiddenIds, customItems) {
  const progress = getScenarioProgress(scenarioId);
  const nextCustomItems = safeArray(customItems)
    .map((item) => ({
      id: String(item.id || makeId('custom-item')),
      name: String(item.name || '').trim(),
      categoryTitle: String(item.categoryTitle || '\u81ea\u5b9a\u4e49'),
      custom: true
    }))
    .filter((item) => item.name);
  const nextCustomIds = nextCustomItems.reduce((map, item) => {
    map[item.id] = true;
    return map;
  }, {});
  Object.keys(progress.checked).forEach((itemId) => {
    const wasCustom = progress.customItems.some((item) => item.id === itemId);
    if (wasCustom && !nextCustomIds[itemId]) delete progress.checked[itemId];
  });
  progress.hiddenItemIds = Array.from(new Set(safeArray(hiddenIds).map((id) => String(id))));
  progress.customItems = nextCustomItems;
  saveScenarioProgress(scenarioId, progress);
  return progress;
}

function toggleHiddenItem(scenarioId, itemId) {
  const progress = getScenarioProgress(scenarioId);
  const id = String(itemId);
  const idx = progress.hiddenItemIds.indexOf(id);
  if (idx >= 0) progress.hiddenItemIds.splice(idx, 1);
  else progress.hiddenItemIds.push(id);
  delete progress.checked[id];
  saveScenarioProgress(scenarioId, progress);
  return progress.hiddenItemIds;
}

function clearHiddenItems(scenarioId) {
  return saveHiddenItemIds(scenarioId, []);
}

function resetScenario(scenarioId) {
  const state = readState();
  delete state.scenarios[scenarioId];
  writeState(state);
}

function clearScenarioData(scenarioId) {
  const state = readState();
  delete state.scenarios[scenarioId];
  state.recent = state.recent.filter((id) => id !== scenarioId);
  writeState(state);
}

function isFavorite(scenarioId) {
  return Boolean(readState().favorites[scenarioId]);
}

function toggleFavorite(scenarioId) {
  const state = readState();
  state.favorites[scenarioId] = !state.favorites[scenarioId];
  if (!state.favorites[scenarioId]) delete state.favorites[scenarioId];
  writeState(state);
  return Boolean(state.favorites[scenarioId]);
}

function setFavorite(scenarioId, value) {
  const state = readState();
  if (value) state.favorites[scenarioId] = true;
  else delete state.favorites[scenarioId];
  writeState(state);
  return Boolean(state.favorites[scenarioId]);
}

function markRecent(scenarioId) {
  const state = readState();
  state.recent = [scenarioId, ...state.recent.filter((id) => id !== scenarioId)].slice(0, 8);
  writeState(state);
}

function removeRecent(scenarioId) {
  const state = readState();
  state.recent = state.recent.filter((id) => id !== scenarioId);
  writeState(state);
}

function getCustomScenarios() {
  return Object.values(readState().customScenarios).map(normalizeScenario);
}

function getCustomScenarioById(scenarioId) {
  const state = readState();
  return state.customScenarios[scenarioId] ? normalizeScenario(state.customScenarios[scenarioId]) : null;
}

function createCustomScenario(payload) {
  const state = readState();
  const source = safeObject(payload);
  const id = String(source.id || makeId('custom'));
  const scenario = normalizeScenario({
    ...source,
    id,
    customScenario: true
  });
  if (!scenario.groups.length) {
    scenario.groups = [{ id: `${id}-group-0`, title: '默认分组', items: [] }];
  }
  state.customScenarios[id] = scenario;
  writeState(state);
  return scenario;
}

function updateCustomScenario(scenarioId, payload) {
  const state = readState();
  if (!state.customScenarios[scenarioId]) return null;
  const scenario = normalizeScenario({
    ...state.customScenarios[scenarioId],
    ...safeObject(payload),
    id: scenarioId,
    customScenario: true
  });
  state.customScenarios[scenarioId] = scenario;
  writeState(state);
  return scenario;
}

function deleteCustomScenario(scenarioId) {
  const state = readState();
  delete state.customScenarios[scenarioId];
  delete state.scenarios[scenarioId];
  delete state.favorites[scenarioId];
  state.recent = state.recent.filter((id) => id !== scenarioId);
  writeState(state);
}

function copyScenarioToCustom(sourceScenario) {
  const source = normalizeScenario({
    ...safeObject(sourceScenario),
    id: 'copy-source',
    customScenario: true
  });
  const id = makeId('custom');
  const groups = source.groups.map((group, groupIndex) => ({
    id: `${id}-group-${groupIndex}`,
    title: group.title,
    items: group.items.map((item, itemIndex) => ({
      id: `${id}-${groupIndex}-${itemIndex}`,
      name: item.name,
      custom: true
    }))
  }));
  return createCustomScenario({
    id,
    categoryId: source.categoryId,
    name: `${source.name}（我的）`,
    summary: source.summary,
    groups
  });
}

function getEditedScenarioIds() {
  const state = readState();
  return Object.entries(state.scenarios)
    .filter(([, progress]) => {
      const normalized = normalizeProgress(progress);
      const hasChecked = Object.values(normalized.checked).some(Boolean);
      return hasChecked || normalized.customItems.length > 0 || normalized.hiddenItemIds.length > 0 || Boolean(normalized.updatedAt);
    })
    .map(([scenarioId]) => scenarioId);
}

function getMeta() {
  const state = readState();
  return {
    favorites: state.favorites,
    recent: state.recent,
    scenarios: state.scenarios,
    customScenarios: state.customScenarios
  };
}

function clearAllData() {
  try {
    wx.removeStorageSync(STORAGE_KEY);
  } catch (error) {
    console.warn('????????', error);
  }
}

module.exports = {
  addCustomItem,
  clearAllData,
  clearDisabledItems: clearHiddenItems,
  clearHiddenItems,
  clearScenarioData,
  copyScenarioToCustom,
  createCustomScenario,
  deleteCustomItem,
  deleteCustomScenario,
  getCustomScenarioById,
  getCustomScenarios,
  getEditedScenarioIds,
  getMeta,
  getScenarioProgress,
  isFavorite,
  markRecent,
  removeRecent,
  resetScenario,
  saveHiddenItemIds,
  saveManagedItems,
  saveScenarioProgress,
  setFavorite,
  toggleDisabledItem: toggleHiddenItem,
  toggleFavorite,
  toggleHiddenItem,
  toggleItem,
  updateCustomItem,
  updateCustomScenario
};
