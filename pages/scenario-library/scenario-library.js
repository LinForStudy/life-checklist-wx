const { shareAppMessage, shareTimeline } = require('../../utils/share');
const { getAnyScenarioById, getScenarios } = require('../../data/scenarios');

const tabs = [
  { id: 'all', name: '全部' },
  { id: 'travel', name: '出行' },
  { id: 'growth', name: '成长' },
  { id: 'home', name: '家庭' },
  { id: 'health', name: '母婴' },
  { id: 'study', name: '办事' }
];


function setTabBarSelected(page, selected) {
  if (typeof page.getTabBar === 'function' && page.getTabBar()) {
    page.getTabBar().setData({ selected });
  }
}

function totalItems(scenario) {
  return scenario.groups.reduce((sum, group) => sum + group.items.length, 0);
}

function decorate(scenario) {
  return {
    ...scenario,
    total: totalItems(scenario)
  };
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
    activeTab: 'all',
    tabs,
    scenarios: [],
    filteredScenarios: []
  },

  onLoad(query = {}) {
    if (query.category) this.setData({ activeTab: query.category });
    this.refresh();
  },

  onShow() {
    setTabBarSelected(this, 1);
    const app = getApp();
    const pendingCategory = app.globalData && app.globalData.libraryCategory;
    if (pendingCategory) {
      app.globalData.libraryCategory = '';
      this.setData({ activeTab: pendingCategory });
    }
    this.refresh();
  },

  refresh() {
    const scenarios = getScenarios().map(decorate);
    this.setData({ scenarios });
    this.applyFilter();
  },

  applyFilter() {
    const keyword = String(this.data.keyword || '').trim();
    const activeTab = this.data.activeTab;
    const filteredScenarios = this.data.scenarios.filter((item) => {
      const matchedKeyword = !keyword || `${item.name} ${item.summary}`.includes(keyword);
      const matchedTab = activeTab === 'all' || item.categoryId === activeTab;
      return matchedKeyword && matchedTab;
    });
    this.setData({ filteredScenarios });
  },

  onSearchInput(event) {
    this.setData({ keyword: event.detail.value });
    this.applyFilter();
  },

  onClearSearch() {
    this.setData({ keyword: '' });
    this.applyFilter();
  },

  onTabTap(event) {
    this.setData({ activeTab: event.currentTarget.dataset.id });
    this.applyFilter();
  },

  onUseTemplate(event) {
    const scenario = getAnyScenarioById(event.currentTarget.dataset.id);
    if (!scenario) return;
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=template&id=' + scenario.id });
  },

  onCreateCustom() {
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=create' });
  }
});
