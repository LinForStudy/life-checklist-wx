const { shareAppMessage, shareTimeline } = require('../../utils/share');
const { getAllScenarios, getAnyScenarioById, getCategoryMap, getScenarios } = require('../../data/scenarios');
const { getMeta } = require('../../utils/storage');

const COMMON_IDS = ['short-trip', 'long-trip', 'summer-companion', 'documents', 'renovation-prep', 'moving'];

function countVisibleItems(scenario, progress) {
  const hidden = progress.hiddenItemIds || progress.disabledItems || [];
  const defaults = scenario.groups.reduce((sum, group) => {
    return sum + group.items.filter((item) => hidden.indexOf(item.id) < 0 && hidden.indexOf(item.name) < 0).length;
  }, 0);
  return defaults + ((progress.customItems || []).length);
}

function formatLastUsed(updatedAt) {
  if (!updatedAt) return '最近';
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return '最近';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startThatDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diff = Math.round((startToday - startThatDay) / 86400000);
  if (diff <= 0) return '今天';
  if (diff === 1) return '昨天';
  if (diff < 7) return diff + '天前';
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function enrichScenario(scenario, meta, categoryMap) {
  const progress = meta.scenarios[scenario.id] || { checked: {}, customItems: [], hiddenItemIds: [] };
  const total = countVisibleItems(scenario, progress);
  const done = Object.values(progress.checked || {}).filter(Boolean).length;
  return {
    ...scenario,
    total,
    done,
    lastUsedText: formatLastUsed(progress.updatedAt),
    categoryName: categoryMap[scenario.categoryId] ? categoryMap[scenario.categoryId].name : '我的',
    favorite: Boolean(meta.favorites[scenario.id]),
    isMine: Boolean(scenario.customScenario)
  };
}

function setTabBarSelected(page, selected) {
  if (typeof page.getTabBar === 'function' && page.getTabBar()) {
    page.getTabBar().setData({ selected });
  }
}

Page({
  onShareAppMessage() {
    return shareAppMessage();
  },

  onShareTimeline() {
    return shareTimeline();
  },

  data: {
    keyword: '',
    searchResults: [],
    recentScenarios: [],
    commonScenarios: []
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    setTabBarSelected(this, 0);
    this.refresh();
  },

  refresh() {
    const meta = getMeta();
    const categoryMap = getCategoryMap();
    const allScenarios = getAllScenarios().map((item) => enrichScenario(item, meta, categoryMap));
    const defaults = getScenarios().map((item) => enrichScenario(item, meta, categoryMap));
    const recentScenarios = meta.recent
      .map((id) => allScenarios.find((item) => item.id === id))
      .filter((item) => item && item.done < item.total)
      .slice(0, 2);
    const commonScenarios = COMMON_IDS
      .map((id) => defaults.find((item) => item.id === id))
      .filter(Boolean);
    this.setData({ recentScenarios, commonScenarios });
    if (this.data.keyword) this.updateSearch(this.data.keyword, allScenarios);
  },

  updateSearch(keyword, source) {
    const text = String(keyword || '').trim();
    const meta = getMeta();
    const categoryMap = getCategoryMap();
    const scenarios = source || getAllScenarios().map((item) => enrichScenario(item, meta, categoryMap));
    const searchResults = text
      ? scenarios.filter((item) => `${item.name} ${item.summary} ${item.categoryName}`.includes(text)).slice(0, 8)
      : [];
    this.setData({ searchResults });
  },

  onSearchInput(event) {
    const keyword = event.detail.value;
    this.setData({ keyword });
    this.updateSearch(keyword);
  },

  onClearSearch() {
    this.setData({ keyword: '', searchResults: [] });
  },

  onCreateScenario() {
    wx.showActionSheet({
      itemList: ['从场景开始', '自定义清单'],
      success: (res) => {
        if (res.tapIndex === 0) wx.switchTab({ url: '/pages/scenario-library/scenario-library' });
        if (res.tapIndex === 1) wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=create' });
      }
    });
  },

  onGoLibrary() {
    wx.switchTab({ url: '/pages/scenario-library/scenario-library' });
  },

  onOpenGrowth() {
    const app = getApp();
    app.globalData = app.globalData || {};
    app.globalData.libraryCategory = 'growth';
    wx.switchTab({ url: '/pages/scenario-library/scenario-library' });
  },

  onOpenMine() {
    wx.switchTab({ url: '/pages/mine/mine' });
  },

  onCreateCustom() {
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=create' });
  },

  onOpenScenario(event) {
    wx.navigateTo({ url: `/pages/checklist/checklist?id=${event.currentTarget.dataset.id}` });
  },

  onUseTemplate(event) {
    const scenario = getAnyScenarioById(event.currentTarget.dataset.id);
    if (!scenario) return;
    if (scenario.customScenario) {
      wx.navigateTo({ url: '/pages/checklist/checklist?id=' + scenario.id });
      return;
    }
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=template&id=' + scenario.id });
  }
});
