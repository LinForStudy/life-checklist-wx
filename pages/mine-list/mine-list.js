const { shareAppMessage, shareTimeline } = require('../../utils/share');
const { getAllScenarios, getCategoryMap } = require('../../data/scenarios');
const { deleteCustomScenario, getEditedScenarioIds, getMeta } = require('../../utils/storage');

const TYPE_CONFIG = {
  mine: {
    title: '我的清单',
    emptyTitle: '还没有保存的清单',
    emptyCopy: '从首页新建一张清单吧。'
  },
  favorite: {
    title: '收藏场景',
    emptyTitle: '还没有收藏场景',
    emptyCopy: '在清单详情页收藏后，会出现在这里。'
  },
  template: {
    title: '自定义模板',
    emptyTitle: '还没有自定义模板',
    emptyCopy: '从场景复制或自定义创建后，会出现在这里。'
  },
  edited: {
    title: '已编辑清单',
    emptyTitle: '还没有已编辑清单',
    emptyCopy: '勾选、管理清单项或保存自定义清单后，会出现在这里。'
  }
};

function countVisibleItems(scenario, progress) {
  const hidden = progress.hiddenItemIds || progress.disabledItems || [];
  const defaults = scenario.groups.reduce((sum, group) => {
    return sum + group.items.filter((item) => hidden.indexOf(item.id) < 0 && hidden.indexOf(item.name) < 0).length;
  }, 0);
  return defaults + ((progress.customItems || []).length);
}

function enrichScenario(scenario, meta, categoryMap) {
  const progress = meta.scenarios[scenario.id] || { checked: {}, customItems: [], hiddenItemIds: [] };
  return {
    ...scenario,
    total: countVisibleItems(scenario, progress),
    done: Object.values(progress.checked || {}).filter(Boolean).length,
    categoryName: categoryMap[scenario.categoryId] ? categoryMap[scenario.categoryId].name : '我的',
    updatedAt: progress.updatedAt || '',
    isMine: Boolean(scenario.customScenario)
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
    type: 'mine',
    title: '我的清单',
    emptyTitle: '还没有保存的清单',
    emptyCopy: '从首页新建一张清单吧。',
    list: []
  },

  onLoad(query) {
    const type = TYPE_CONFIG[query.type] ? query.type : 'mine';
    const config = TYPE_CONFIG[type];
    this.setData({ type, ...config });
    wx.setNavigationBarTitle({ title: config.title });
    this.refresh(type);
  },

  onShow() {
    this.refresh(this.data.type);
  },

  refresh(type) {
    const meta = getMeta();
    const categoryMap = getCategoryMap();
    const scenarios = getAllScenarios().map((item) => enrichScenario(item, meta, categoryMap));
    const scenarioById = scenarios.reduce((map, item) => {
      map[item.id] = item;
      return map;
    }, {});
    let list = [];
    if (type === 'mine' || type === 'template') {
      list = scenarios.filter((item) => item.isMine);
    }
    if (type === 'favorite') {
      list = Object.keys(meta.favorites).map((id) => scenarioById[id]).filter(Boolean);
    }
    if (type === 'edited') {
      list = getEditedScenarioIds()
        .map((id) => scenarioById[id])
        .filter(Boolean)
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    }
    this.setData({ list });
  },

  onBack() {
    wx.navigateBack();
  },

  onOpenScenario(event) {
    wx.navigateTo({ url: '/pages/checklist/checklist?id=' + event.currentTarget.dataset.id });
  },

  onDeleteScenario(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '删除清单',
      content: '删除后会清理这个清单的进度、收藏和最近记录，无法恢复。',
      confirmText: '删除',
      confirmColor: '#D94A3F',
      success: (res) => {
        if (!res.confirm) return;
        deleteCustomScenario(id);
        this.refresh(this.data.type);
        wx.showToast({ title: '已删除' });
      }
    });
  },

  onCreateScenario() {
    wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?mode=create' });
  }
});
