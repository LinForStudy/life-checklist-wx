const { getAnyScenarioById, getScenarios } = require('../../data/scenarios');
const { copyScenarioToCustom } = require('../../utils/storage');

const tabs = [
  { id: 'all', name: '全部' },
  { id: 'travel', name: '出行' },
  { id: 'home', name: '家庭' },
  { id: 'health', name: '母婴' },
  { id: 'study', name: '办事' }
];

const iconClassMap = {
  'short-trip': 'bag',
  'long-trip': 'luggage',
  documents: 'idcard',
  declutter: 'basket',
  'renovation-prep': 'house',
  moving: 'truck',
  'adult-hospital': 'medical',
  exam: 'paper'
};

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
    total: totalItems(scenario),
    iconClass: iconClassMap[scenario.id] || (scenario.categoryId === 'home' ? 'house' : scenario.categoryId === 'study' ? 'paper' : scenario.categoryId === 'health' ? 'medical' : 'bag')
  };
}

Page({
  data: {
    keyword: '',
    activeTab: 'all',
    tabs,
    scenarios: [],
    filteredScenarios: []
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    setTabBarSelected(this, 1);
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
    const copied = copyScenarioToCustom(scenario);
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?id=' + copied.id });
  },

  onCreateCustom() {
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=create' });
  }
});
