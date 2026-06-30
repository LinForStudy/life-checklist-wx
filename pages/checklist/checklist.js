const { shareAppMessage, shareTimeline } = require('../../utils/share');
const { getAnyScenarioById } = require('../../data/scenarios');
const storage = require('../../utils/storage');
const getScenarioProgress = storage.getScenarioProgress;
const isFavorite = storage.isFavorite;
const markRecent = storage.markRecent;
const resetScenario = storage.resetScenario;
const saveManagedItems = storage.saveManagedItems;
const toggleFavorite = storage.toggleFavorite;
const toggleItem = storage.toggleItem;

function makeTempId() {
  return `custom-item-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function isHidden(progress, item) {
  const ids = progress.hiddenItemIds || [];
  return ids.indexOf(item.id) >= 0 || ids.indexOf(item.name) >= 0;
}

function buildGroups(scenario, progress) {
  if (!scenario) return [];
  const customItems = progress.customItems || [];
  return scenario.groups.map((group) => {
    const allItems = [];
    group.items.forEach((item) => {
      if (isHidden(progress, item)) return;
      allItems.push({
        _t: 's',
        id: item.id,
        name: item.name,
        checked: Boolean(progress.checked[item.id] || progress.checked[item.name])
      });
    });
    customItems.forEach((item) => {
      if (item.categoryTitle === group.title) {
        allItems.push({
          _t: 'c',
          id: item.id,
          name: item.name,
          checked: Boolean(progress.checked[item.id])
        });
      }
    });
    return {
      id: group.id || group.title,
      title: group.title,
      items: allItems,
      done: allItems.filter((item) => item.checked).length
    };
  });
}

function flattenItems(groups) {
  return groups.reduce((list, group) => list.concat(group.items), []);
}

function buildManageGroups(scenario, progress) {
  if (!scenario) return [];
  const customItems = progress.customItems || [];
  return scenario.groups.map((group) => ({
    id: group.id || group.title,
    title: group.title,
    defaultItems: group.items.map((item) => ({
      id: item.id,
      name: item.name,
      selected: !isHidden(progress, item)
    })),
    customItems: customItems
      .filter((item) => item.categoryTitle === group.title)
      .map((item) => ({
        id: item.id,
        name: item.name,
        categoryTitle: item.categoryTitle,
        custom: true
      }))
  }));
}

function flattenManagedCustomItems(groups) {
  return groups.reduce((list, group) => {
    return list.concat(group.customItems.map((item) => ({
      id: item.id,
      name: item.name,
      categoryTitle: group.title,
      custom: true
    })));
  }, []);
}

Page({
  onShareAppMessage() {
    return shareAppMessage();
  },

  onShareTimeline() {
    return shareTimeline();
  },

  data: {
    scenarioId: '',
    scenario: null,
    groups: [],
    favorite: false,
    doneCount: 0,
    totalCount: 0,
    remainingCount: 0,
    percent: 0,
    categoryTitles: [],
    selectedCategoryIndex: 0,
    managingItems: false,
    manageGroups: [],
    manageNewItemName: '',
    manageSelectedCategoryIndex: 0,
    isCustomScenario: false,
    progress: null
  },

  onLoad(query) {
    const scenarioId = query.id || '';
    this.setData({ scenarioId });
    if (scenarioId) markRecent(scenarioId);
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const scenario = getAnyScenarioById(this.data.scenarioId);
    if (!scenario) {
      this.setData({ scenario: null, groups: [] });
      return;
    }
    const progress = getScenarioProgress(scenario.id);
    const groups = buildGroups(scenario, progress);
    const allItems = flattenItems(groups);
    const doneCount = allItems.filter((item) => item.checked).length;
    const totalCount = allItems.length;
    this.setData({
      scenario,
      groups,
      favorite: isFavorite(scenario.id),
      doneCount,
      totalCount,
      remainingCount: totalCount - doneCount,
      percent: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
      categoryTitles: scenario.groups.map((group) => group.title),
      isCustomScenario: Boolean(scenario.customScenario),
      progress
    });
    if (this.data.managingItems) {
      this.setData({ manageGroups: buildManageGroups(scenario, progress) });
    }
  },

  onToggleItem(event) {
    if (this.data.managingItems) return;
    toggleItem(this.data.scenarioId, event.currentTarget.dataset.id);
    this.refresh();
  },

  onToggleFavorite() {
    const fav = toggleFavorite(this.data.scenarioId);
    this.setData({ favorite: fav });
  },

  onOpenManageItems() {
    const scenario = getAnyScenarioById(this.data.scenarioId);
    const progress = getScenarioProgress(this.data.scenarioId);
    this.setData({
      managingItems: true,
      manageGroups: buildManageGroups(scenario, progress),
      manageNewItemName: '',
      manageSelectedCategoryIndex: 0
    });
  },

  onCancelManageItems() {
    this.setData({ managingItems: false, manageGroups: [], manageNewItemName: '' });
  },

  onToggleManagedDefault(event) {
    const itemId = event.currentTarget.dataset.id;
    const manageGroups = this.data.manageGroups.map((group) => ({
      ...group,
      defaultItems: group.defaultItems.map((item) => item.id === itemId ? { ...item, selected: !item.selected } : item)
    }));
    this.setData({ manageGroups });
  },

  onManageNewItemInput(event) {
    this.setData({ manageNewItemName: event.detail.value });
  },

  onPickManageCategory(event) {
    this.setData({ manageSelectedCategoryIndex: Number(event.detail.value) || 0 });
  },

  onAddManagedCustomItem() {
    const name = String(this.data.manageNewItemName || '').trim();
    if (!name) {
      wx.showToast({ title: '先写一个事项', icon: 'none' });
      return;
    }
    const title = this.data.categoryTitles[this.data.manageSelectedCategoryIndex] || this.data.categoryTitles[0];
    const manageGroups = this.data.manageGroups.map((group) => {
      if (group.title !== title) return group;
      return {
        ...group,
        customItems: group.customItems.concat({
          id: makeTempId(),
          name,
          categoryTitle: group.title,
          custom: true
        })
      };
    });
    this.setData({ manageGroups, manageNewItemName: '' });
  },

  onManagedCustomAction(event) {
    const groupIndex = Number(event.currentTarget.dataset.group);
    const itemId = event.currentTarget.dataset.id;
    const itemName = event.currentTarget.dataset.name;
    wx.showActionSheet({
      itemList: ['改名', '删除'],
      success: (res) => {
        if (res.tapIndex === 0) this.renameManagedCustomItem(groupIndex, itemId, itemName);
        if (res.tapIndex === 1) this.deleteManagedCustomItem(groupIndex, itemId);
      }
    });
  },

  renameManagedCustomItem(groupIndex, itemId, itemName) {
    wx.showModal({
      title: '修改事项',
      editable: true,
      placeholderText: '事项名称',
      content: itemName || '',
      success: (res) => {
        if (!res.confirm) return;
        const nextName = String(res.content || '').trim();
        if (!nextName) {
          wx.showToast({ title: '事项名称不能为空', icon: 'none' });
          return;
        }
        const manageGroups = this.data.manageGroups.map((group, index) => {
          if (index !== groupIndex) return group;
          return {
            ...group,
            customItems: group.customItems.map((item) => item.id === itemId ? { ...item, name: nextName } : item)
          };
        });
        this.setData({ manageGroups });
      }
    });
  },

  deleteManagedCustomItem(groupIndex, itemId) {
    const manageGroups = this.data.manageGroups.map((group, index) => {
      if (index !== groupIndex) return group;
      return { ...group, customItems: group.customItems.filter((item) => item.id !== itemId) };
    });
    this.setData({ manageGroups });
  },

  onRestoreManagedDefaults() {
    const manageGroups = this.data.manageGroups.map((group) => ({
      ...group,
      defaultItems: group.defaultItems.map((item) => ({ ...item, selected: true }))
    }));
    this.setData({ manageGroups });
  },

  onSaveManageItems() {
    const hiddenIds = [];
    this.data.manageGroups.forEach((group) => {
      group.defaultItems.forEach((item) => {
        if (!item.selected) hiddenIds.push(item.id);
      });
    });
    saveManagedItems(this.data.scenarioId, hiddenIds, flattenManagedCustomItems(this.data.manageGroups));
    this.setData({ managingItems: false, manageGroups: [], manageNewItemName: '' });
    this.refresh();
  },

  onToggleEdit() {
    if (this.data.isCustomScenario) {
      wx.navigateTo({ url: '/pages/scenario-editor/scenario-editor?id=' + this.data.scenarioId });
    }
  },

  onResetScenario() {
    wx.showModal({
      title: '重置当前清单',
      content: '会清空勾选状态、自定义项目和编辑记录，不影响其他场景。',
      confirmText: '重置',
      success: (res) => {
        if (!res.confirm) return;
        resetScenario(this.data.scenarioId);
        this.setData({ managingItems: false, manageGroups: [] });
        this.refresh();
      }
    });
  },

  onOpenShare() {
    wx.navigateTo({ url: '/pages/share/share?id=' + this.data.scenarioId });
  },

  onBackHome() {
    wx.navigateBack();
  }
});
