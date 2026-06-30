const { shareAppMessage, shareTimeline } = require('../../utils/share');
const { getAllScenarios, getCategoryMap } = require('../../data/scenarios');
const {
  clearAllData,
  clearScenarioData,
  deleteCustomScenario,
  getEditedScenarioIds,
  getMeta
} = require('../../utils/storage');

function countVisibleItems(scenario, progress) {
  const hidden = progress.hiddenItemIds || progress.disabledItems || [];
  const defaults = scenario.groups.reduce((sum, group) => {
    return sum + group.items.filter((item) => hidden.indexOf(item.id) < 0 && hidden.indexOf(item.name) < 0).length;
  }, 0);
  return defaults + ((progress.customItems || []).length);
}

function enrichScenario(scenario, meta, categoryMap) {
  const progress = meta.scenarios[scenario.id] || { checked: {}, customItems: [], hiddenItemIds: [] };
  const customItems = Array.isArray(progress.customItems) ? progress.customItems : [];
  return {
    ...scenario,
    total: countVisibleItems(scenario, progress),
    done: Object.values(progress.checked || {}).filter(Boolean).length,
    customCount: customItems.length,
    categoryName: categoryMap[scenario.categoryId] ? categoryMap[scenario.categoryId].name : '\u6211\u7684',
    updatedAt: progress.updatedAt || '',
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
    favoriteScenarios: [],
    editedScenarios: [],
    customScenarios: [],
    menuItems: []
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    setTabBarSelected(this, 2);
    this.refresh();
  },

  refresh() {
    const meta = getMeta();
    const categoryMap = getCategoryMap();
    const scenarios = getAllScenarios().map((item) => enrichScenario(item, meta, categoryMap));
    const scenarioById = scenarios.reduce((map, item) => {
      map[item.id] = item;
      return map;
    }, {});
    const favoriteScenarios = Object.keys(meta.favorites).map((id) => scenarioById[id]).filter(Boolean);
    const editedScenarios = getEditedScenarioIds()
      .map((id) => scenarioById[id])
      .filter(Boolean)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const customScenarios = scenarios.filter((item) => item.isMine);
    this.setData({
      favoriteScenarios,
      editedScenarios,
      customScenarios,
      menuItems: [
        { key: 'mine', icon: 'list', title: '\u6211\u7684\u6e05\u5355', count: customScenarios.length + '\u4e2a' },
        { key: 'import', icon: 'import', title: '\u5bfc\u5165\u6e05\u5355', count: '\u7c98\u8d34\u6587\u5b57' },
        { key: 'favorite', icon: 'star', title: '\u6536\u85cf\u573a\u666f', count: favoriteScenarios.length + '\u4e2a' },
        { key: 'template', icon: 'template', title: '\u81ea\u5b9a\u4e49\u6a21\u677f', count: customScenarios.length + '\u4e2a' },
        { key: 'edited', icon: 'edited', title: '\u5df2\u7f16\u8f91\u6e05\u5355', count: editedScenarios.length + '\u4e2a' }
      ]
    });
  },

  onMenuTap(event) {
    const key = event.currentTarget.dataset.key;
    if (key === 'import') {
      wx.navigateTo({ url: '/pages/import-list/import-list' });
      return;
    }
    wx.navigateTo({ url: '/pages/mine-list/mine-list?type=' + key });
  },

  onCreateScenario() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  onClearAllData() {
    wx.showModal({
      title: '\u6e05\u7406\u672c\u5730\u6570\u636e',
      content: '\u4f1a\u6e05\u7a7a\u6700\u8fd1\u4f7f\u7528\u3001\u6536\u85cf\u3001\u6211\u7684\u6e05\u5355\u548c\u5df2\u7f16\u8f91\u8bb0\u5f55\u3002\u6570\u636e\u53ea\u5728\u672c\u673a\u5fae\u4fe1\u7f13\u5b58\u4e2d\uff0c\u6e05\u7406\u540e\u65e0\u6cd5\u6062\u590d\u3002',
      confirmText: '\u786e\u8ba4\u6e05\u7406',
      confirmColor: '#D94A3F',
      success: (res) => {
        if (!res.confirm) return;
        clearAllData();
        this.refresh();
        wx.showToast({ title: '\u5df2\u6e05\u7406' });
      }
    });
  },

  onDeleteCustomScenario(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '\u5220\u9664\u6e05\u5355',
      content: '\u5220\u9664\u540e\u4f1a\u6e05\u7406\u8fd9\u4e2a\u6e05\u5355\u7684\u8fdb\u5ea6\u3001\u6536\u85cf\u548c\u6700\u8fd1\u8bb0\u5f55\uff0c\u65e0\u6cd5\u6062\u590d\u3002',
      confirmText: '\u5220\u9664',
      confirmColor: '#D94A3F',
      success: (res) => {
        if (!res.confirm) return;
        deleteCustomScenario(id);
        this.refresh();
      }
    });
  },

  onClearScenario(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '\u6e05\u7a7a\u5df2\u7f16\u8f91\u8bb0\u5f55',
      content: '\u4f1a\u5220\u9664\u8fd9\u4e2a\u6e05\u5355\u7684\u52fe\u9009\u72b6\u6001\u548c\u81ea\u5b9a\u4e49\u9879\uff0c\u5e76\u79fb\u51fa\u6700\u8fd1\u4f7f\u7528\u3002',
      confirmText: '\u6e05\u7a7a',
      confirmColor: '#D94A3F',
      success: (res) => {
        if (!res.confirm) return;
        clearScenarioData(id);
        this.refresh();
      }
    });
  }
});
